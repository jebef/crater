"""
One-off: link existing MusicBrainz crate entries to Discogs.

    python3 scripts/discogs/match_releases.py match            writes matches.csv; changes nothing
    (review matches.csv: fix or clear discogs_ref on any row marked "review")
    python3 scripts/discogs/match_releases.py apply            shows what would change
    python3 scripts/discogs/match_releases.py apply --write    updates the database

Every entry also gets CC0 fallback text from ListenBrainz, so unmatched ones still show something.
"""
import csv
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

from common import USER_AGENT, clean_name, env, select_all, supabase

CSV_FILE = "matches.csv"
FIELDS = ["status", "mbid", "title", "artist", "year", "type", "discogs_ref", "discogs_title", "discogs_year", "link"]


def get_json(url, headers=None):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def listenbrainz(mbids):
    found = {}
    for i in range(0, len(mbids), 25):
        query = urllib.parse.urlencode({"inc": "artist release", "release_group_mbids": ",".join(mbids[i:i + 25])})
        found.update(get_json(f"https://api.listenbrainz.org/1/metadata/release_group/?{query}"))
        time.sleep(0.5)
    return found


def discogs_search(**params):
    auth = f"Discogs key={env('DISCOGS_CONSUMER_KEY')}, secret={env('DISCOGS_CONSUMER_SECRET')}"
    query = urllib.parse.urlencode({**params, "per_page": 10})
    for attempt in range(4):
        time.sleep(1.1 + 15 * attempt)  # stay under 60 calls a minute; wait longer if told to slow down
        try:
            return get_json(f"https://api.discogs.com/database/search?{query}", {"Authorization": auth})["results"]
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 3:
                raise


def normalise(value):
    value = unicodedata.normalize("NFKD", value).casefold().replace("&", "and")
    value = "".join(c for c in value if c.isalnum())
    return re.sub(r"^the", "", value)


def score(result, title, artist, year):
    """Points out of 5: title 2, artist 2, year within one 1."""
    found_artist, _, found_title = result["title"].partition(" - ")
    same_title = normalise(found_title) == normalise(title)
    same_artist = normalise(clean_name(found_artist)) == normalise(artist)
    found_year = str(result.get("year") or "")
    close_year = bool(year and found_year) and abs(int(found_year[:4]) - int(year)) <= 1
    return 2 * same_title + 2 * same_artist + close_year


def find(title, artist, year):
    results = []
    for params in ({"artist": artist, "release_title": title, "type": "master"},
                   {"artist": artist, "release_title": title, "type": "release"},
                   {"q": f"{artist} {title}", "type": "master"}):
        # a release that belongs to a master should be linked through the master
        results = [r for r in discogs_search(**params) if r["type"] == "master" or not r.get("master_id")]
        if results:
            break
    if not results:
        return None, 0
    # break ties by exact year, then by how many Discogs users own it
    best = max(results, key=lambda r: (score(r, title, artist, year), str(r.get("year")) == year,
                                       (r.get("community") or {}).get("have", 0)))
    return best, score(best, title, artist, year)


def match():
    mbids = sorted({r["mbid"] for r in select_all(
        "release_groups?select=mbid&mbid=not.is.null&discogs_ref=is.null&order=id")})
    info = listenbrainz(mbids)
    counts = {}
    with open(CSV_FILE, "w", newline="") as f:
        writer = csv.DictWriter(f, FIELDS)
        writer.writeheader()
        for mbid in mbids:
            row = {"mbid": mbid, "status": "none"}
            if mbid in info:
                group = info[mbid]["release_group"]
                row |= {"title": group["name"], "artist": info[mbid]["artist"]["name"],
                        "year": (group.get("date") or "")[:4], "type": group.get("type") or ""}
                best, points = find(row["title"], row["artist"], row["year"])
                if best:
                    ref = f"{best['type']}:{best['id']}"
                    row |= {"status": "auto" if points == 5 else "review", "discogs_ref": ref,
                            "discogs_title": best["title"], "discogs_year": best.get("year", ""),
                            "link": "https://www.discogs.com/" + ref.replace(":", "/")}
            counts[row["status"]] = counts.get(row["status"], 0) + 1
            writer.writerow(row)
            print(f"{row['status']:6} {row.get('artist', '')} - {row.get('title', mbid)}", flush=True)
    print(f"\n{counts}. Now review {CSV_FILE}.")


def apply(write):
    with open(CSV_FILE, newline="") as f:
        rows = list(csv.DictReader(f))
    for row in rows:
        ref = row["discogs_ref"].strip() or None
        if ref and not re.fullmatch(r"(master|release):[1-9]\d{0,11}", ref):
            raise SystemExit(f"Bad discogs_ref for {row['title']}: {ref}")
    for row in rows:
        change = {"discogs_ref": row["discogs_ref"].strip() or None}
        if row["title"]:
            change["fallback"] = {"title": row["title"], "artists": [{"id": 0, "name": row["artist"]}],
                                  "firstReleaseYear": row["year"], "type": row["type"]}
        print(("" if write else "would set ") + f"{row['title'] or row['mbid']} -> {change['discogs_ref']}")
        if write:
            supabase("PATCH", f"release_groups?mbid=eq.{row['mbid']}", change, prefer="return=minimal")
    if not write:
        print("\nNothing changed. Add --write to update the database.")


if __name__ == "__main__":
    if sys.argv[1:] == ["match"]:
        match()
    elif sys.argv[1:] in (["apply"], ["apply", "--write"]):
        apply("--write" in sys.argv)
    else:
        raise SystemExit(__doc__)
