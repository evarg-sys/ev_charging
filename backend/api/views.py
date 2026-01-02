from django.conf import settings
from django.http import JsonResponse
from .services.openchargemap import get_nearby_pois
import json
from pathlib import Path
from django.http import JsonResponse

VEHICLES_PATH = Path(__file__).resolve().parent / "data" / "vehicles.json"

def vehicles(request):
    with open(VEHICLES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    return JsonResponse(data)

def _normalize_poi(p):
    addr = p.get("AddressInfo") or {}
    conns = p.get("Connections") or []

    connectors = []
    max_kw = 0.0

    for c in conns:
        power = float(c.get("PowerKW") or 0.0)
        max_kw = max(max_kw, power)

        connectors.append({
            "connection_type_id": c.get("ConnectionTypeID"),
            "level_id": c.get("LevelID"),
            "power_kw": power,
            "quantity": c.get("Quantity") or 1,
        })

    return {
        "id": p.get("ID"),
        "uuid": p.get("UUID"),
        "name": addr.get("Title"),
        "address": addr.get("AddressLine1"),
        "city": addr.get("Town"),
        "state": addr.get("StateOrProvince"),
        "postcode": addr.get("Postcode"),
        "lat": addr.get("Latitude"),
        "lng": addr.get("Longitude"),
        "distance_miles": addr.get("Distance"),
        "is_recently_verified": p.get("IsRecentlyVerified"),
        "last_verified": p.get("DateLastVerified"),
        "status_type_id": p.get("StatusTypeID"),
        "num_points": p.get("NumberOfPoints"),
        "max_kw": max_kw,
        "connectors": connectors,
    }

def chargers_nearby(request):
    try:
        lat = float(request.GET["lat"])
        lng = float(request.GET["lng"])
    except Exception:
        return JsonResponse({"error": "Provide ?lat=...&lng=..."}, status=400)

    distance = float(request.GET.get("distance_miles", 10))
    maxresults = int(request.GET.get("max", 25))

    pois = get_nearby_pois(
        settings.OPENCHARGEMAP_BASE_URL,
        settings.OPENCHARGEMAP_API_KEY,
        lat=lat, lng=lng,
        distance_miles=distance,
        maxresults=maxresults
    )

    normalized = [_normalize_poi(p) for p in pois]

    # Deduplicate (some stations appear multiple times)
    seen = set()
    deduped = []
    for x in normalized:
        key = (x["name"], round(x["lat"] or 0, 5), round(x["lng"] or 0, 5))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(x)

    return JsonResponse({"results": deduped})
