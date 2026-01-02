import requests
from urllib.parse import urlencode

def get_nearby_pois(base_url: str, api_key: str, *, lat: float, lng: float,
                    distance_miles: float = 10, maxresults: int = 25):
    if not api_key:
        raise RuntimeError("Missing OPENCHARGEMAP_API_KEY")

    params = {
        "output": "json",
        "countrycode": "US",
        "latitude": lat,
        "longitude": lng,
        "distance": distance_miles,
        "distanceunit": "miles",
        "maxresults": maxresults,
        "compact": "true",
        "verbose": "false",
        "client": "ev-trip-planner",
    }

    url = f"{base_url.rstrip('/')}/poi/?{urlencode(params)}"
    headers = {"X-API-Key": api_key}

    r = requests.get(url, headers=headers, timeout=15)
    r.raise_for_status()
    return r.json()
