# SmartFarm Crop IoT Dashboard

Full-stack crop dashboard for GreenFields Farm (CSE3CWA / CSE5006 Assignment 2).

Farm staff manage **Crop Cards** in SQLite. A separate read-only **sensor feed**
(`backend/data/sensor-readings.json`) supplies simulated IoT readings. The React
frontend joins the two by an exact, case-sensitive `crop_name`, picks the latest
reading by timestamp, and shows each crop's current condition.

- **Backend** — Node.js + Express + SQLite, `http://localhost:3001`
- **Frontend** — React + Vite, `http://localhost:5173`

---

## 1. Install and run

Run the two apps in two terminals.

**Terminal 1 — backend**

```
cd backend
npm install
npm start
```

**Terminal 2 — frontend**

```
cd frontend
npm install
npm run dev
```

### Resetting the database (marker setup)

The database seeds only when the `crops` table is empty. To start completely
fresh, stop the backend and delete `backend/smartfarm.db`, then `npm start`
the backend will start fresh with the three seed cards return with ids 1, 2, 3.
(`smartfarm.db` is git-ignored, so a fresh checkout always starts clean.)

---

## 2. Data ownership

Two independent data sources; their ownership never mixes.

| Data | Lives in | Who changes it | Purpose |
|---|---|---|---|
| Crop Cards | SQLite `crops` table | The user, through Create / Read / Update / Delete | Farm crop configuration |
| Sensor readings | `backend/data/sensor-readings.json` | Read-only inside the app | Simulated external IoT feed |
| Dashboard results | React state only | Calculated automatically | A card joined with its latest reading |

- There are **no** POST / PUT / DELETE routes for sensor readings.
- `condition`, `recommended water`, `alerts`, the latest reading and Overall Farm
  Status are **never** stored in SQLite.
- Deleting a Crop Card removes only that row; the sensor file is untouched.

**Backend** validates requests and does SQLite CRUD; it reads and structurally
validates the sensor file and returns the **raw** readings only.
**Frontend** fetches both sources, matches by `crop_name`, selects the latest
timestamp, and calculates every condition, recommendation, alert, action and the
Overall Farm Status.

---

## 3. Database creation and seeding

`backend/init.sql` (applied by `db.js` on every start, `CREATE TABLE IF NOT EXISTS`):

```sql
CREATE TABLE IF NOT EXISTS crops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  crop_name TEXT NOT NULL UNIQUE
    CHECK (crop_name IN ('Tomato','Lettuce','Wheat','Maize')),
  location TEXT NOT NULL,
  target_min REAL NOT NULL CHECK (target_min >= 0 AND target_min <= 100),
  target_max REAL NOT NULL CHECK (target_max >= 0 AND target_max <= 100),
  normal_water REAL NOT NULL CHECK (normal_water > 0 AND normal_water <= 10000),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (target_min < target_max)
);
```

`db.js` counts the rows and, **only when the table is empty**, inserts:

| Crop | Location | Target min | Target max | Normal water |
|---|---|---|---|---|
| Tomato | Greenhouse A | 55 | 75 | 500 |
| Lettuce | Greenhouse B | 60 | 80 | 400 |
| Wheat | North Field | 35 | 55 | 300 |

**Maize is not seeded** so Create can be tested immediately. Restarting the
backend never duplicates rows (the count is 3, so the seed block is skipped).

---

## 4. API routes and error format

| Method & route | Purpose | Success |
|---|---|---|
| `GET /api/crops` | All Crop Cards | `200` + JSON array |
| `GET /api/crops/:id` | One Crop Card | `200` + object |
| `POST /api/crops` | Create one Crop Card | `201` + created object |
| `PUT /api/crops/:id` | Update allowed fields (`crop_name` immutable) | `200` + updated object |
| `DELETE /api/crops/:id` | Delete one Crop Card only | `200` + `{"deleted":true,"id":number}` |
| `GET /api/readings` | Read + structurally validate the sensor file | `200` + raw JSON array |

Every **failed** response is JSON with an `error` key

```json
{ "error": "Clear message describing the problem" }
```

| Failure | Status | Example |
|---|---|---|
| Missing or invalid Crop Card field | `400` | `{"error":"location is required"}` |
| `crop_name` not in the valid sensor feed | `400` | `{"error":"crop_name does not exist in sensor data"}` |
| Attempt to change `crop_name` on PUT | `400` | `{"error":"crop_name cannot be changed"}` |
| Duplicate `crop_name` | `409` | `{"error":"crop_name already exists"}` |
| Crop Card id not found | `404` | `{"error":"Crop card not found"}` |
| Sensor file structural validation fails | `500` | `{"error":"Sensor data file is invalid"}` |
| Unexpected server failure | `500` | `{"error":"Internal server error"}` |

`GET /api/readings` re-reads the file on **every** request, so the Refresh
Sensor Data button picks up a replaced file without restarting the backend.
`target_min`, `target_max` and `normal_water` must be sent as JSON numbers;
numeric strings are rejected with `400`. On `POST`, the backend re-reads the
valid sensor file and confirms the exact `crop_name` exists in it.

### Sensor file: structural error vs Invalid Data

- **Structural error** (file will not parse, not an array, not exactly 20 objects,
  wrong per-crop counts, missing/extra field, wrong type, bad timestamp, duplicate
  timestamp within a crop, unknown `sensor_status`) → `GET /api/readings` returns
  `500 {"error":"Sensor data file is invalid"}`.
- **Invalid Data** (the object is structurally fine, but an `Online` reading has a
  number outside its business range) → the reading is **still returned**; React
  labels that one reading `Invalid Data`. This is a frontend decision, not a
  file error.

---

## 5. `crop_name` matching (exact, case-sensitive)

`crop_name` is the only join key. `Tomato` matches `Tomato`; `Tomato` does **not**
match `tomato`.

- **Uniqueness** is enforced three ways: the `UNIQUE` + `CHECK (... IN (...))`
  constraints in `init.sql`, an explicit `SELECT ... WHERE crop_name = ?` before
  every insert (→ `409`), and the Create dropdown, which only offers names that
  do not already have a card.
- **Exact matching** is a plain `===` comparison in
  `getLatestReading` (`r.crop_name === cropName`) and in `getAvailableCropNames`.
- Verified by `frontend/src/utils/analysis.test.js`: a reading with `crop_name`
  `"tomato"` is not matched for the card `"Tomato"`, and `getAvailableCropNames`
  returns exactly the feed names that have no card.

---

## 6. Latest-timestamp selection

Every timestamp has the same fixed `YYYY-MM-DDTHH:mm:ss` shape, so it sorts
correctly as a string. `utils/analysis.js`:

```js
export function getLatestReading(cropName, readings) {
  const matches = readings.filter((r) => r.crop_name === cropName);
  return [...matches].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] ?? null;
}
```

The array is **never** assumed to be in time order. In
`data/sensor-readings.json` the readings are deliberately shuffled so that, for
every crop, the last object of that crop in the array is an **older** reading.
A "take the last one" shortcut would pick the wrong reading for all four crops.

Verified by `test-sensor.js` (for each crop, `getLatestReading(...)` ≠ the last
array entry for that crop) and by `analysis.test.js` (greatest timestamp picked
from a mixed-order array).

---

## 7. Dashboard decision priority (`analyseCrop`)

All cards **and** the Sensor History view call the same `analyseCrop` in
`utils/analysis.js`. Main conditions are checked top to bottom; the first match
wins and lower rows are not checked.

| # | Check | Condition | Recommended water | Action |
|---|---|---|---|---|
| 1 | `sensor_status` is `Offline` or `Faulty` | **Sensor Problem** | N/A | Check sensor |
| 2 | `Online` reading, a number outside its range (moisture 0–100, temp 0–50, rain 0–50) | **Invalid Data** | N/A | Check reading (the invalid field is shown) |
| 3 | `soil_moisture < target_min` | **Dry** | `normal_water` | Water crop |
| 4 | `target_min <= soil_moisture <= target_max` | **Healthy** | 0 L | Monitor |
| 5 | `soil_moisture > target_max` | **Too Wet** | 0 L | Stop watering |

Additional alerts - only for a valid `Online` reading, and they never change the
recommended water:

- `temperature > 35` → add **High temperature**
- `rainfall >= 5` → add **Rain detected**

Boundary rules: moisture exactly equal to `target_min` or `target_max` is
**Healthy**; temperature exactly `35` is **not** high; rainfall exactly `5` does
add **Rain detected**. Priority example: `Faulty` + `soil_moisture` 120 →
**Sensor Problem** (status is checked before range).

**Overall Farm Status** (`calculateFarmStatus`), in order:

1. No Crop Cards → **No Crops**
2. Cards exist but no successful sensor request yet → **Sensor Feed Unavailable**
3. Any card is Sensor Problem or Invalid Data → **Critical**
4. Any card is Dry, Too Wet, or has a High temperature alert → **Watch**
5. Otherwise → **Normal**

Rain detected on its own does not change the Overall Farm Status.

---

## 8. Loading, refresh and recalculation (section 11)

`lastRefresh` is React state only. It starts as **"Never"**, changes only after a
successful `GET /api/readings`, is left unchanged after a failed refresh, and
resets on page reload.

| Event | Behaviour |
|---|---|
| Initial load | `GET /api/crops` then `GET /api/readings`; a loading line shows while pending |
| Crop request fails | Application error + **Retry**; no cards or forms shown until `/api/crops` succeeds |
| First sensor request succeeds | Store readings, calculate all cards, `lastRefresh` = browser time, enable Create |
| First sensor request fails | Keep cards visible, Overall Status = **Sensor Feed Unavailable**, sensor values **N/A**, `lastRefresh` = **Never**, Create disabled |
| Later refresh succeeds | Replace readings, recalculate, update `lastRefresh` |
| Later refresh fails | Keep the last good readings, results, status and `lastRefresh`; show an error banner |
| Create / Edit / Delete succeeds | Re-fetch `GET /api/crops`, rebuild the dashboard against the current sensor state |
| All cards deleted | Empty-state message, Overall Status = **No Crops** |

---

## 9. AI generation and validation of the 20 sensor readings

**AI tool used:** Claude (Anthropic), via Claude Code.

Claude was used to produce the first version of `backend/data/sensor-readings.json`
and to help scaffold and debug the project. Every rule below was then checked by
hand and with the `test-sensor.js` script; the file was edited until all checks
pass.

### Final prompt

> Generate a valid JSON array containing exactly 20 simulated SmartFarm sensor
> readings.
>
> Use these `crop_name` values exactly and create exactly 5 readings for each:
> Tomato, Lettuce, Wheat, Maize.
>
> Every object must contain exactly these fields: `crop_name`, `timestamp`,
> `soil_moisture`, `temperature`, `rainfall`, `sensor_status`, `notes`.
>
> Use timestamps in `YYYY-MM-DDTHH:mm:ss` format. Timestamps must be distinct
> within each crop. The same timestamp may be used by different crops. Mix the
> array order so the latest reading is not always the last object — for every
> crop, the last object of that crop in the array must be an older reading.
>
> Use `sensor_status` only as `Online`, `Offline` or `Faulty`. Numeric values
> must be realistic: `soil_moisture` 0–100, `temperature` 0–50, `rainfall` 0–50.
> Include exactly one structurally valid older reading with one deliberately
> out-of-range numeric value. That invalid reading must not be the latest reading
> for its crop.
>
> With the default Crop Card settings (Tomato 55–75, Lettuce 60–80, Wheat 35–55,
> Maize 50–70), make the latest reading of each crop produce:
> - latest Tomato: `Online`, Dry (moisture below 55), temperature above 35;
> - latest Lettuce: `Online` and Healthy;
> - latest Wheat: `Online`, Too Wet (moisture above 55), rainfall at least 5;
> - latest Maize: `sensor_status` `Faulty`.
>
> Return only the JSON array. No Markdown, no explanation.

### Problems found and corrected in the AI output

1. **Latest readings were clustered at the end of the array.** The first draft
   put each crop's newest reading near the bottom of the file, so a naive
   "use the last matching object" implementation would still have looked correct.
   The array was re-ordered so that, for every crop, the final occurrence in the
   array is an **older** reading (e.g. the last `Wheat` object is
   `2026-08-04`, not the latest `2026-08-05`). This forces a real
   greatest-timestamp comparison.
2. **More than one out-of-range value.** Early drafts scattered a few
   "realistic outliers" (a `rainfall` of 60, a `temperature` of 55). The spec
   allows **exactly one**. All but one were pulled back into range; the single
   remaining out-of-range value is `Wheat` `2026-08-01`, `soil_moisture` 120,
   which is an older reading, not the latest.
3. **`sensor_status` casing.** Values such as `"online"` / `"faulty"` appeared;
   corrected to the exact `Online` / `Offline` / `Faulty` the validator requires.

### How the checks were verified

`backend/test-sensor.js` reads the committed file and prints PASS/FAIL for every
section 16 rule: array of 20, five per crop, exactly the seven fields, numeric
types, `sensor_status` set, timestamp format, distinct timestamps within a crop,
exactly one out-of-range reading, latest ≠ last-array-entry for every crop, the
four required latest cases (Tomato Dry + hot, Lettuce Healthy, Wheat Too Wet +
rain, Maize Faulty), and that the invalid reading is not a latest reading.

```
cd backend
node test-sensor.js
```

The greatest-timestamp selection and the four latest cases are also exercised by
`frontend/src/utils/analysis.test.js` (mixed-order arrays, boundary values, the
two worked examples from section 15, and every Overall Farm Status outcome).

```
cd frontend
node src/utils/analysis.test.js
```

The API contract (sections 13 and 18) is checked by `backend/test-api.js` while
the backend is running:

```
cd backend
node server.js          # terminal 1
node test-api.js         # terminal 2
```

---

## 10. AI use summary

- **Tool:** Claude (Anthropic) via Claude Code.
- **Used for:** first draft of `sensor-readings.json`, create boilerplate for the Express
  and React projects, writing the test scripts, debugging.
- **Checked by hand:** the sensor file against every section 16 rule; the
  decision table against sections 10 and 15; the API responses against section
  13; all section 11 timing behaviour in the browser; all section 18 acceptance
  tests. The three `test-*.js` scripts encode those checks so they can be re-run.
- The decision rules live in one file (`utils/analysis.js`) and are imported by
  the cards and the Sensor History view they are not copied into components.
