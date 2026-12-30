"""Shared helpers. Standard library only."""
import json
import os
import re
import urllib.parse
import urllib.request

USER_AGENT = "Crater/2.0 +https://crater-lite.vercel.app"


def env(name, *alternatives):
    """Read a setting from the environment, or from .env at the project root."""
    path = os.path.join(os.path.dirname(__file__), "..", "..", ".env")
    values = {}
    if os.path.exists(path):
        with open(path) as f:
            for line in f:
                if "=" in line and not line.lstrip().startswith("#"):
                    key, value = line.strip().split("=", 1)
                    values[key.strip()] = value.strip().strip("'\"")
    for key in (name, *alternatives):
        if os.environ.get(key) or values.get(key):
            return os.environ.get(key) or values[key]
    raise SystemExit(f"Missing setting: {name}")


def supabase(method, path, body=None, prefer=None):
    key = env("SUPABASE_SECRET_KEY")
    headers = {"apikey": key, "Content-Type": "application/json", "User-Agent": USER_AGENT}
    if prefer:
        headers["Prefer"] = prefer
    request = urllib.request.Request(
        env("SUPABASE_URL", "VITE_SUPABASE_URL") + "/rest/v1/" + path, method=method, headers=headers,
        data=None if body is None else json.dumps(body).encode())
    with urllib.request.urlopen(request, timeout=30) as response:
        text = response.read()
    return json.loads(text) if text else None


def select_all(path):
    """Fetch every row, past the API's 1,000-row page limit. `path` must set an order."""
    rows = []
    while True:
        page = supabase("GET", f"{path}&limit=1000&offset={len(rows)}")
        rows += page
        if len(page) < 1000:
            return rows


# Keep these two in step with supabase/functions/_shared/discogs.ts
def clean_name(name):
    return re.sub(r"\*$", "", re.sub(r"\s\(\d+\)$", "", name)).strip()


def release_type(descriptions):
    found = set(descriptions)
    if "EP" in found:
        return "EP"
    if found & {"Album", "Mini-Album", "LP"}:
        return "Album"
    if found & {"Single", "Maxi-Single"}:
        return "Single"
    return ""
