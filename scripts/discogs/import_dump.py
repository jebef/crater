"""
Save permanent text for releases used in crates, from Discogs' monthly CC0 dumps.

    python3 scripts/discogs/import_dump.py masters     title, artists, year   (~600 MB download)
    python3 scripts/discogs/import_dump.py releases    adds tracks and labels (~11 GB download)

The dump is streamed, never stored, and the download stops once everything is found.
Run masters first: releases needs each master's main pressing id.
"""
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from datetime import date, datetime, timezone

from common import USER_AGENT, clean_name, release_type, select_all, supabase

SITE = "https://data.discogs.com/"
CHUNK = 1 << 20
MAX_RETRIES = 8
LISTING_TRIES = 5  # waits 15s, 30s, 60s, 120s


def fetch_page(request):
    """The site sometimes refuses a request that works moments later, so wait and try again."""
    for attempt in range(1, LISTING_TRIES + 1):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read().decode()
        except (urllib.error.URLError, OSError) as error:
            if attempt == LISTING_TRIES:
                raise
            wait = 15 * 2 ** (attempt - 1)
            print(f"Could not list the dumps ({error}); retrying in {wait}s", flush=True)
            time.sleep(wait)


def latest_dump(kind):
    """Return (url, date) of the newest dump of this kind."""
    for year in (date.today().year, date.today().year - 1):
        request = urllib.request.Request(f"{SITE}?prefix=data/{year}/", headers={"User-Agent": USER_AGENT})
        page = fetch_page(request)
        dates = re.findall(rf"discogs_(\d{{8}})_{kind}\.xml\.gz", page)
        if dates:
            d = max(dates)
            return f"{SITE}?download=data%2F{d[:4]}%2Fdiscogs_{d}_{kind}.xml.gz", f"{d[:4]}-{d[4:6]}-{d[6:]}"
    raise SystemExit(f"No {kind} dump found")


def download(url):
    """Yield the file in chunks, resuming where it left off if the connection drops."""
    position, total, failures = 0, None, 0
    while total is None or position < total:
        try:
            request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Range": f"bytes={position}-"})
            with urllib.request.urlopen(request, timeout=60) as response:
                if response.status != 206:
                    raise SystemExit(f"Server ignored the range request (status {response.status})")
                total = int(response.headers["Content-Range"].rsplit("/", 1)[1])
                while chunk := response.read(CHUNK):
                    position += len(chunk)
                    failures = 0
                    yield chunk
        except (urllib.error.URLError, OSError) as error:
            failures += 1
            if failures > MAX_RETRIES:
                raise
            print(f"Connection lost at {position:,} bytes ({error}); retrying", flush=True)
            time.sleep(min(60, 2 ** failures))


def find_records(chunks, tag, wanted):
    """Yield (id, element) for each wanted record in a gzipped dump, without parsing the rest."""
    wanted = set(wanted)
    start = re.compile(rb'<%s id="(\d+)"' % tag.encode())
    end = b"</%s>" % tag.encode()
    keep = 32  # enough to catch an opening tag split across two chunks
    unzip, buffer = zlib.decompressobj(31), b""
    for chunk in chunks:
        buffer += unzip.decompress(chunk)
        position = 0
        while match := start.search(buffer, position):
            if int(match[1]) not in wanted:
                position = match.end()
                continue
            stop = buffer.find(end, match.end())
            if stop < 0:
                break  # record continues in the next chunk
            position = stop + len(end)
            wanted.discard(int(match[1]))
            yield int(match[1]), ET.fromstring(buffer[match.start():position])
            if not wanted:
                return
        buffer = buffer[match.start():] if match else buffer[max(position, len(buffer) - keep):]


def text(element, path):
    return (element.findtext(path) or "").strip()


def parse_artists(record):
    return [{"id": int(text(a, "id") or 0), "name": clean_name(text(a, "anv") or text(a, "name"))}
            for a in record.findall("artists/artist")]


def parse_year(value):
    match = re.match(r"[1-9]\d{3}", value)
    return match[0] if match else ""


def parse_tracks(parent):
    tracks = []
    for track in parent.findall("track"):
        subtracks = track.find("sub_tracks")
        if subtracks is not None and len(subtracks):
            tracks += parse_tracks(subtracks)
            continue
        position, duration = text(track, "position"), text(track, "duration")
        if position or duration:  # neither means it is a heading
            tracks.append({"position": position, "title": text(track, "title"), "duration": duration})
    return tracks


def parse_pressing(record):
    """The fields only the releases dump has."""
    tracklist = record.find("tracklist")
    names = dict.fromkeys(clean_name(label.get("name", "")) for label in record.findall("labels/label"))
    return {
        "type": release_type(d.text for d in record.findall("formats/format/descriptions/description")),
        "tracks": parse_tracks(tracklist) if tracklist is not None else [],
        "labels": [{"name": name} for name in names],
    }


def basics(ref, record, year, dump_date):
    return {"discogs_ref": ref, "title": text(record, "title"), "artists": parse_artists(record),
            "year": parse_year(year), "dump_date": dump_date,
            "updated_at": datetime.now(timezone.utc).isoformat()}


def save(row):
    supabase("POST", "release_facts", [row], prefer="resolution=merge-duplicates,return=minimal")


def main():
    kind = sys.argv[1] if len(sys.argv) == 2 else ""
    if kind not in ("masters", "releases"):
        raise SystemExit(__doc__)

    refs = {r["discogs_ref"] for r in select_all(
        "release_groups?select=discogs_ref&discogs_ref=not.is.null&order=id")}
    facts = {f["discogs_ref"]: f for f in select_all(
        "release_facts?select=discogs_ref,title,artists,year,main_release_id,tracks&order=discogs_ref")}

    # record id in the dump -> crate references it fills in
    wanted = {}
    if kind == "masters":
        for ref in refs - facts.keys():
            if ref.startswith("master:"):
                wanted[int(ref.split(":")[1])] = [ref]
    else:
        for ref in refs:
            known = facts.get(ref)
            if known and known["tracks"] is not None:
                continue
            if ref.startswith("release:"):
                wanted.setdefault(int(ref.split(":")[1]), []).append(ref)
            elif known and known["main_release_id"]:
                wanted.setdefault(known["main_release_id"], []).append(ref)

    print(f"{len(wanted)} {kind} to find")
    if not wanted:
        return

    url, dump_date = latest_dump(kind)
    print(f"Reading the {dump_date} dump", flush=True)
    found = set()
    for record_id, record in find_records(download(url), kind[:-1], wanted):
        found.add(record_id)
        for ref in wanted[record_id]:
            if kind == "masters":
                row = basics(ref, record, text(record, "year"), dump_date)
                row["main_release_id"] = int(text(record, "main_release") or 0) or None
            elif ref.startswith("release:"):
                row = {**basics(ref, record, text(record, "released"), dump_date), **parse_pressing(record)}
            else:
                known = facts[ref]  # keep the master's own title, artists and year
                row = {"discogs_ref": ref, "title": known["title"], "artists": known["artists"],
                       "year": known["year"], "dump_date": dump_date,
                       "updated_at": datetime.now(timezone.utc).isoformat(), **parse_pressing(record)}
            save(row)
            print(f"  saved {ref}: {row['title']}", flush=True)

    missing = sorted(set(wanted) - found)
    print(f"Found {len(found)} of {len(wanted)}." + (f" Not in this dump yet: {missing}" if missing else ""))


if __name__ == "__main__":
    main()
