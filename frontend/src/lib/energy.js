export function haversineMiles(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 3958.7613; // miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function parseKeyTemp(key) {
  return Number(String(key).replace("F", ""));
}

export function coldPenaltyForTemp(vehicle, tempF) {
  const map = vehicle?.cold_weather_penalty;
  if (!map) return 1.0;

  const pts = Object.entries(map)
    .map(([k, v]) => [parseKeyTemp(k), Number(v)])
    .filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v))
    .sort((a, b) => a[0] - b[0]);

  if (pts.length === 0) return 1.0;
  if (tempF <= pts[0][0]) return pts[0][1];
  if (tempF >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];

  for (let i = 0; i < pts.length - 1; i++) {
    const [t1, p1] = pts[i];
    const [t2, p2] = pts[i + 1];
    if (tempF >= t1 && tempF <= t2) {
      const frac = (tempF - t1) / (t2 - t1);
      return p1 + frac * (p2 - p1);
    }
  }
  return 1.0;
}

export function whPerMile(vehicle, roadType, tempF) {
  const base = Number(vehicle?.efficiency?.epa_wh_per_mile ?? 300);
  const cityFactor = Number(vehicle?.efficiency?.city_factor ?? 1.0);
  const highwayFactor = Number(vehicle?.efficiency?.highway_factor ?? 1.0);

  const roadFactor = roadType === "city" ? cityFactor : highwayFactor;
  const cold = coldPenaltyForTemp(vehicle, tempF);
  return base * roadFactor * cold;
}

export function reachableMiles(vehicle, socPercent, roadType, tempF, reserveSoc = 10) {
  const usableKwh = Number(vehicle?.battery?.usable_kwh ?? 0);

  const soc = Math.max(0, Math.min(100, Number(socPercent)));
  const reserve = Math.max(0, Math.min(100, Number(reserveSoc)));
  const availableSoc = Math.max(0, soc - reserve);

  const availableKwh = usableKwh * (availableSoc / 100.0);
  const whpm = whPerMile(vehicle, roadType, tempF);

  if (whpm <= 0) return 0;
  return (availableKwh * 1000.0) / whpm;
}
