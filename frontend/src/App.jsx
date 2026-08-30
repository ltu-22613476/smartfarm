import { useEffect, useState } from "react";

// Phase 1 skeleton: proves React -> Vite proxy -> Express -> SQLite/JSON works.
// Phases 5-6 replace this with the real dashboard.
export default function App() {
  const [crops, setCrops] = useState([]);
  const [readings, setReadings] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/crops").then((r) => r.json()),
      fetch("/api/readings").then((r) => r.json()),
    ])
      .then(([c, r]) => {
        setCrops(c);
        setReadings(r);
      })
      .catch(() => setError("Could not reach the backend."));
  }, []);

  return (
    <main>
      <h1>SmartFarm Crop Dashboard</h1>
      {error && <p className="error">{error}</p>}
      <p>Crop cards loaded: {crops.length}</p>
      <p>Sensor readings loaded: {readings.length}</p>
      <ul>
        {crops.map((c) => (
          <li key={c.id}>
            {c.crop_name} — {c.location}
          </li>
        ))}
      </ul>
    </main>
  );
}
