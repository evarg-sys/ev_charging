export async function fetchVehicles() {
  const res = await fetch("/api/vehicles/");
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Vehicles API ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}
