function maxKwFromConnections(connections) {
  if (!Array.isArray(connections)) return 0;
  let max = 0;
  for (const c of connections) {
    const kw = Number(c?.PowerKW ?? c?.power_kw ?? 0);
    if (kw > max) max = kw;
  }
  return max;
}

function normalizeCharger(item) {
  // CASE 1: Backend returns RAW OpenChargeMap shape
  if (item?.AddressInfo) {
    const a = item.AddressInfo ?? {};
    const conns = item.Connections ?? [];
    return {
      id: item.ID ?? item.id,
      uuid: item.UUID ?? item.uuid,
      name: a.Title ?? "Unknown charger",
      address: a.AddressLine1 ?? "",
      city: a.Town ?? "",
      state: a.StateOrProvince ?? "",
      postcode: a.Postcode ?? "",
      lat: a.Latitude,
      lng: a.Longitude,
      distanceMiles: a.Distance ?? null,
      maxKw: maxKwFromConnections(conns),
      connectors: conns.map((c) => ({
        connectionTypeId: c.ConnectionTypeID ?? null,
        levelId: c.LevelID ?? null,
        powerKw: Number(c.PowerKW ?? 0),
        quantity: c.Quantity ?? 1,
      })),
    };
  }

  // CASE 2: Backend returns NORMALIZED chargers (lat/lng at top level)
  // (Matches the normalized format we discussed earlier)
  const conns2 = item.connectors ?? item.Connections ?? [];
  return {
    id: item.id ?? item.ID,
    uuid: item.uuid ?? item.UUID,
    name: item.name ?? "Unknown charger",
    address: item.address ?? "",
    city: item.city ?? "",
    state: item.state ?? "",
    postcode: item.postcode ?? "",
    lat: item.lat ?? item.latitude,
    lng: item.lng ?? item.longitude,
    distanceMiles: item.distance_miles ?? item.distanceMiles ?? item.distance ?? null,
    maxKw: Number(item.max_kw ?? item.maxKw ?? maxKwFromConnections(conns2) ?? 0),
    connectors: Array.isArray(conns2) ? conns2 : [],
  };
}

function dedupeByNameAndCoords(list) {
  const seen = new Set();
  const out = [];
  for (const x of list) {
    if (typeof x.lat !== "number" || typeof x.lng !== "number") continue;
    const key = `${x.name}|${x.lat.toFixed(5)}|${x.lng.toFixed(5)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(x);
  }
  return out;
}

export async function fetchChargersNearby({ lat, lng, distanceMiles = 15, max = 75 }) {
  const url = `/api/chargers/nearby/?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(
    lng
  )}&distance_miles=${encodeURIComponent(distanceMiles)}&max=${encodeURIComponent(max)}`;

  const res = await fetch(url);

  // Helpful debug if anything breaks:
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Chargers API ${res.status}: ${text || res.statusText}`);
  }

  const data = await res.json();
  const rawList = Array.isArray(data?.results) ? data.results : [];

  const normalized = rawList.map(normalizeCharger);
  return dedupeByNameAndCoords(normalized);
}
