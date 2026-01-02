import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { fetchChargersNearby } from "../api/chargers";
import { fetchVehicles } from "../api/vehicles";
import { haversineMiles, reachableMiles } from "../lib/energy";

function Recenter({ center }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

function formatAddr(c) {
  const parts = [c.address, c.city, c.state, c.postcode].filter(Boolean);
  return parts.join(", ");
}

export default function ChargerMap() {
  const [center, setCenter] = useState([41.8781, -87.6298]);

  const [distanceMiles, setDistanceMiles] = useState(15);
  const [maxResults, setMaxResults] = useState(75);

  const [vehicles, setVehicles] = useState(null);
  const [vehicleId, setVehicleId] = useState("");
  const [soc, setSoc] = useState(80);
  const [reserveSoc, setReserveSoc] = useState(10);
  const [roadType, setRoadType] = useState("highway");
  const [tempF, setTempF] = useState(32);

  const [loading, setLoading] = useState(false);
  const [chargers, setChargers] = useState([]);
  const [error, setError] = useState("");

  const selectedVehicle = vehicles ? vehicles[vehicleId] : null;

  useEffect(() => {
    (async () => {
      try {
        const v = await fetchVehicles();
        setVehicles(v);
        const firstKey = Object.keys(v)[0] || "";
        setVehicleId(firstKey);
      } catch (e) {
        setError(e?.message || "Failed to load vehicles");
      }
    })();
  }, []);

  async function loadChargers(lat, lng) {
    setLoading(true);
    setError("");
    try {
      const list = await fetchChargersNearby({
        lat,
        lng,
        distanceMiles,
        max: maxResults,
      });
      setChargers(list);
    } catch (e) {
      setError(e?.message || "Failed to load chargers");
      setChargers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChargers(center[0], center[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useMyLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Geolocation not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCenter([lat, lng]);
        loadChargers(lat, lng);
      },
      (err) => setError(err.message || "Location permission denied"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const maxMiles = useMemo(() => {
    if (!selectedVehicle) return 0;
    return reachableMiles(selectedVehicle, soc, roadType, tempF, reserveSoc);
  }, [selectedVehicle, soc, roadType, tempF, reserveSoc]);

  const annotated = useMemo(() => {
    const [clat, clng] = center;
    return chargers
      .map((c) => {
        const d = haversineMiles(clat, clng, c.lat, c.lng);
        return { ...c, straightLineMiles: d, reachable: d <= maxMiles };
      })
      .sort((a, b) => a.straightLineMiles - b.straightLineMiles);
  }, [chargers, center, maxMiles]);

  const reachable = useMemo(() => annotated.filter((c) => c.reachable), [annotated]);

  const recommended = useMemo(() => {
    return [...reachable]
      .filter((c) => (c.maxKw || 0) > 0)
      .sort((a, b) => (b.maxKw || 0) - (a.maxKw || 0))
      .slice(0, 10);
  }, [reachable]);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", height: "100vh" }}>
      <div style={{ padding: 16, borderRight: "1px solid #ddd", overflow: "auto" }}>
        <h2 style={{ marginTop: 0 }}>EV Trip Planner (MVP)</h2>

        <div style={{ display: "grid", gap: 10 }}>
          <button onClick={useMyLocation}>Use my location</button>

          <button onClick={() => loadChargers(center[0], center[1])} disabled={loading}>
            {loading ? "Loading..." : "Refresh chargers"}
          </button>

          {error && (
            <div style={{ background: "#ffe7e7", padding: 10, borderRadius: 6 }}>
              <b>Error:</b> {error}
            </div>
          )}

          <hr />

          <label>
            Vehicle:
            <select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              style={{ width: "100%" }}
              disabled={!vehicles}
            >
              {vehicles &&
                Object.entries(vehicles).map(([id, v]) => (
                  <option key={id} value={id}>
                    {v.manufacturer} {v.model} ({v.year})
                  </option>
                ))}
            </select>
          </label>

          <label>
            Current SoC (%):
            <input
              type="number"
              min="0"
              max="100"
              value={soc}
              onChange={(e) => setSoc(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </label>

          <label>
            Reserve SoC (%):
            <input
              type="number"
              min="0"
              max="50"
              value={reserveSoc}
              onChange={(e) => setReserveSoc(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </label>

          <label>
            Temp (°F):
            <input
              type="number"
              min="-20"
              max="110"
              value={tempF}
              onChange={(e) => setTempF(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </label>

          <label>
            Road type:
            <select value={roadType} onChange={(e) => setRoadType(e.target.value)} style={{ width: "100%" }}>
              <option value="highway">Highway</option>
              <option value="city">City</option>
            </select>
          </label>

          <label>
            Search radius (miles): <b>{distanceMiles}</b>
            <input
              type="range"
              min="1"
              max="50"
              value={distanceMiles}
              onChange={(e) => setDistanceMiles(Number(e.target.value))}
            />
          </label>

          <label>
            Max results:
            <input
              type="number"
              min="5"
              max="200"
              value={maxResults}
              onChange={(e) => setMaxResults(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </label>

          <div style={{ padding: 10, border: "1px solid #eee", borderRadius: 8 }}>
            <div><b>Estimated reachable range:</b></div>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{maxMiles.toFixed(1)} mi</div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              EPA Wh/mi × road factor × cold penalty; reserve SoC protected.
            </div>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            <div><b>Reachable chargers:</b> {reachable.length} / {annotated.length}</div>
            <div><b>Recommended (fastest reachable):</b></div>

            {recommended.length === 0 && <div style={{ fontSize: 13 }}>No reachable chargers yet.</div>}

            {recommended.map((c) => (
              <div
                key={c.id}
                style={{ border: "1px solid #eee", borderRadius: 8, padding: 10, cursor: "pointer" }}
                onClick={() => setCenter([c.lat, c.lng])}
                title="Click to center map"
              >
                <div style={{ fontWeight: 800 }}>{c.name}</div>
                <div style={{ fontSize: 13 }}>{formatAddr(c)}</div>
                <div style={{ fontSize: 13 }}>
                  <b>{c.maxKw || 0} kW</b> · {c.straightLineMiles.toFixed(1)} mi away
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ height: "100%" }}>
        <MapContainer center={center} zoom={13} style={{ height: "100%", width: "100%" }}>
          <Recenter center={center} />
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={center}>
            <Popup>
              <b>Center</b>
              <div>{center[0].toFixed(5)}, {center[1].toFixed(5)}</div>
            </Popup>
          </Marker>

          {annotated.map((c) => (
            <Marker key={c.id} position={[c.lat, c.lng]}>
              <Popup>
                <div style={{ minWidth: 220 }}>
                  <div style={{ fontWeight: 800 }}>{c.name}</div>
                  <div style={{ fontSize: 13 }}>{formatAddr(c)}</div>
                  <div style={{ marginTop: 6 }}><b>Max:</b> {c.maxKw || 0} kW</div>
                  <div><b>Straight-line:</b> {c.straightLineMiles.toFixed(2)} mi</div>
                  <div><b>Reachable now:</b> {c.reachable ? "✅ Yes" : "❌ No"}</div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
