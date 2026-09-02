const express = require("express");
const cors = require("cors");
const fs = require("node:fs");
const path = require("node:path");
const db = require("./db.js");

const app = express();

app.use(cors());
app.use(express.json());

const SENSOR_FILE = path.join(__dirname, "data", "sensor-readings.json");

const ALLOWED_CROPS = ["Tomato", "Lettuce", "Wheat", "Maize"];
const ALLOWED_STATUS = ["Online", "Offline", "Faulty"];
const SENSOR_FIELDS = [
	"crop_name",
	"timestamp",
	"soil_moisture",
	"temperature",
	"rainfall",
	"sensor_status",
	"notes",
];

function isFiniteNumber(value) {
	return typeof value === "number" && Number.isFinite(value);
}

function isValidTimestamp(value) {
	if (typeof value !== "string") return false;
	const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/.exec(value);
	if (!match) return false;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const hour = Number(match[4]);
	const minute = Number(match[5]);
	const second = Number(match[6]);
	if (month < 1 || month > 12) return false;
	if (day < 1 || day > 31) return false;
	if (hour > 23 || minute > 59 || second > 59) return false;
	const dt = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
	return (
		dt.getUTCFullYear() === year &&
		dt.getUTCMonth() === month - 1 &&
		dt.getUTCDate() === day
	);
}

function findStructuralErrors(data) {
	const errors = [];

	if (!Array.isArray(data)) {
		return ["Top-level value is not an array"];
	}

	if (data.length !== 20) {
		errors.push(`Expected exactly 20 readings, found ${data.length}`);
	}

	const cropCounts = { Tomato: 0, Lettuce: 0, Wheat: 0, Maize: 0 };
	const timestampsByCrop = { Tomato: [], Lettuce: [], Wheat: [], Maize: [] };

	for (let i = 0; i < data.length; i++) {
		const reading = data[i];
		const at = `reading[${i}]`;

		if (
			reading === null ||
			typeof reading !== "object" ||
			Array.isArray(reading)
		) {
			errors.push(`${at} is not an object`);
			continue;
		}

		const keys = Object.keys(reading);
		for (const field of SENSOR_FIELDS) {
			if (!keys.includes(field)) errors.push(`${at} is missing field: ${field}`);
		}
		for (const key of keys) {
			if (!SENSOR_FIELDS.includes(key))
				errors.push(`${at} has unexpected field: ${key}`);
		}

		if (
			typeof reading.crop_name !== "string" ||
			!ALLOWED_CROPS.includes(reading.crop_name)
		) {
			errors.push(`${at}.crop_name is not one of ${ALLOWED_CROPS.join(", ")}`);
		} else {
			cropCounts[reading.crop_name]++;
		}

		if (!isValidTimestamp(reading.timestamp)) {
			errors.push(`${at}.timestamp is not a valid YYYY-MM-DDTHH:mm:ss date-time`);
		} else if (ALLOWED_CROPS.includes(reading.crop_name)) {
			timestampsByCrop[reading.crop_name].push(reading.timestamp);
		}

		if (!isFiniteNumber(reading.soil_moisture))
			errors.push(`${at}.soil_moisture is not a number`);
		if (!isFiniteNumber(reading.temperature))
			errors.push(`${at}.temperature is not a number`);
		if (!isFiniteNumber(reading.rainfall))
			errors.push(`${at}.rainfall is not a number`);

		if (
			typeof reading.sensor_status !== "string" ||
			!ALLOWED_STATUS.includes(reading.sensor_status)
		) {
			errors.push(
				`${at}.sensor_status is not one of ${ALLOWED_STATUS.join(", ")}`,
			);
		}

		if (typeof reading.notes !== "string")
			errors.push(`${at}.notes is not a string`);
	}

	for (const crop of ALLOWED_CROPS) {
		if (cropCounts[crop] !== 5) {
			errors.push(
				`Expected exactly 5 ${crop} readings, found ${cropCounts[crop]}`,
			);
		}
		const stamps = timestampsByCrop[crop];
		if (new Set(stamps).size !== stamps.length) {
			errors.push(`${crop} has duplicate timestamps`);
		}
	}

	return errors;
}

function loadSensorReadings() {
	let raw;
	try {
		raw = fs.readFileSync(SENSOR_FILE, "utf8");
	} catch (err) {
		return { error: "Sensor data file is invalid", detail: err.message };
	}

	let data;
	try {
		data = JSON.parse(raw);
	} catch {
		return { error: "Sensor data file is invalid", detail: "not valid JSON" };
	}

	const problems = findStructuralErrors(data);
	if (problems.length) {
		return { error: "Sensor data file is invalid", detail: problems };
	}

	return { readings: data };
}

const MAX_WATER = 10000;

function validateEditableFields(body) {
	if (body === null || typeof body !== "object" || Array.isArray(body)) {
		return { error: "Request body must be a JSON object" };
	}

	const location = body.location;
	if (typeof location !== "string" || location.trim().length < 1) {
		return { error: "location is required" };
	}
	if (location.trim().length > 100) {
		return { error: "location must be 100 characters or fewer" };
	}

	// target_min, target_max and normal_water must be JSON numbers, not strings.
	for (const name of ["target_min", "target_max", "normal_water"]) {
		if (body[name] === undefined || body[name] === null) {
			return { error: `${name} is required` };
		}
		if (!isFiniteNumber(body[name])) {
			return { error: `${name} must be a number` };
		}
	}

	const target_min = body.target_min;
	const target_max = body.target_max;
	const normal_water = body.normal_water;

	if (target_min < 0 || target_min > 100) {
		return { error: "target_min must be between 0 and 100" };
	}
	if (target_max < 0 || target_max > 100) {
		return { error: "target_max must be between 0 and 100" };
	}
	if (target_min >= target_max) {
		return { error: "target_min must be less than target_max" };
	}
	if (normal_water <= 0 || normal_water > MAX_WATER) {
		return { error: "normal_water must be greater than 0 and at most 10000" };
	}

	let notes = "";
	if (body.notes !== undefined && body.notes !== null) {
		if (typeof body.notes !== "string") {
			return { error: "notes must be a string" };
		}
		if (body.notes.length > 500) {
			return { error: "notes must be 500 characters or fewer" };
		}
		notes = body.notes;
	}

	return {
		value: {
			location: location.trim(),
			target_min,
			target_max,
			normal_water,
			notes,
		},
	};
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const SELECT_ONE = "SELECT * FROM crops WHERE id = ?";

app.get("/api/health", (req, res) => {
	res.json({ status: "ok" });
});

// GET ALL
app.get("/api/crops", (req, res) => {
	res.json(db.prepare("SELECT * FROM crops ORDER BY id").all());
});

// GET ONE
app.get("/api/crops/:id", (req, res) => {
	const row = db.prepare(SELECT_ONE).get(req.params.id);
	if (!row) return res.status(404).json({ error: "Crop card not found" });
	res.json(row);
});

// POST
app.post("/api/crops", (req, res) => {
	const body = req.body || {};
	const cropName = body.crop_name;

	if (typeof cropName !== "string" || cropName.length === 0) {
		return res.status(400).json({ error: "crop_name is required" });
	}

	// crop_name must be an exact name from the valid sensor feed
	const sensor = loadSensorReadings();
	if (sensor.error) {
		console.error("Sensor file rejected during Create:", sensor.detail);
		return res.status(500).json({ error: sensor.error });
	}
	const feedNames = new Set(sensor.readings.map((r) => r.crop_name));
	if (!feedNames.has(cropName)) {
		return res
			.status(400)
			.json({ error: "crop_name does not exist in sensor data" });
	}

	const fields = validateEditableFields(body);
	if (fields.error) return res.status(400).json({ error: fields.error });

	if (db.prepare("SELECT id FROM crops WHERE crop_name = ?").get(cropName)) {
		return res.status(409).json({ error: "crop_name already exists" });
	}

	try {
		const info = db
			.prepare(
				`INSERT INTO crops (crop_name, location, target_min, target_max, normal_water, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
			)
			.run(
				cropName,
				fields.value.location,
				fields.value.target_min,
				fields.value.target_max,
				fields.value.normal_water,
				fields.value.notes,
			);
		res.status(201).json(db.prepare(SELECT_ONE).get(info.lastInsertRowid));
	} catch (err) {
		console.error("Create failed:", err.message);
		res.status(500).json({ error: "Internal server error" });
	}
});

// UPDATE
app.put("/api/crops/:id", (req, res) => {
	const existing = db.prepare(SELECT_ONE).get(req.params.id);
	if (!existing) return res.status(404).json({ error: "Crop card not found" });

	const body = req.body || {};
	if (body.crop_name !== undefined && body.crop_name !== existing.crop_name) {
		return res.status(400).json({ error: "crop_name cannot be changed" });
	}

	const fields = validateEditableFields(body);
	if (fields.error) return res.status(400).json({ error: fields.error });

	try {
		db
			.prepare(
				`UPDATE crops SET location = ?, target_min = ?, target_max = ?, normal_water = ?, notes = ?
       WHERE id = ?`,
			)
			.run(
				fields.value.location,
				fields.value.target_min,
				fields.value.target_max,
				fields.value.normal_water,
				fields.value.notes,
				existing.id,
			);
		res.json(db.prepare(SELECT_ONE).get(existing.id));
	} catch (err) {
		console.error("Update failed:", err.message);
		res.status(500).json({ error: "Internal server error" });
	}
});

// DELETE
app.delete("/api/crops/:id", (req, res) => {
	const info = db.prepare("DELETE FROM crops WHERE id = ?").run(req.params.id);
	if (info.changes === 0)
		return res.status(404).json({ error: "Crop card not found" });
	res.json({ deleted: true, id: Number(req.params.id) });
});

// GET sensor readings
app.get("/api/readings", (req, res) => {
	const result = loadSensorReadings();
	if (result.error) {
		console.error("Sensor file rejected:", result.detail);
		return res.status(500).json({ error: result.error });
	}
	res.json(result.readings);
});

app.use((req, res) => {
	res.status(404).json({ error: "Not found" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
	console.log(`SmartFarm backend listening on http://localhost:${PORT}`);
});
