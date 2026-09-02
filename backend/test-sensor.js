// Plain check script for data/sensor-readings.json against Assignment 2 section 16.
// No test framework - just reads the file and prints PASS / FAIL lines.
// Run:  node test-sensor.js

const fs = require("node:fs");
const path = require("node:path");

const FILE = path.join(__dirname, "data", "sensor-readings.json");
const CROPS = ["Tomato", "Lettuce", "Wheat", "Maize"];

let failures = 0;
function check(label, ok, extra) {
	console.log(
		(ok ? "PASS  " : "FAIL  ") + label + (extra ? "  -> " + extra : ""),
	);
	if (!ok) failures++;
}

const readings = JSON.parse(fs.readFileSync(FILE, "utf8"));

// The same beginner-friendly selection the spec shows in section 9.
function getLatestReading(cropName, list) {
	const matches = list.filter((r) => r.crop_name === cropName);
	return (
		[...matches].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] || null
	);
}

check("top-level value is an array", Array.isArray(readings));
check("exactly 20 readings", readings.length === 20, String(readings.length));

const counts = {};
for (const r of readings) counts[r.crop_name] = (counts[r.crop_name] || 0) + 1;
check(
	"exactly five readings per crop",
	CROPS.every((c) => counts[c] === 5),
	JSON.stringify(counts),
);

const REQ = [
	"crop_name",
	"timestamp",
	"soil_moisture",
	"temperature",
	"rainfall",
	"sensor_status",
	"notes",
];
check(
	"every object has exactly the seven required fields",
	readings.every((r) => {
		const keys = Object.keys(r);
		return keys.length === 7 && REQ.every((f) => keys.includes(f));
	}),
);

check(
	"soil_moisture / temperature / rainfall are numbers",
	readings.every(
		(r) =>
			typeof r.soil_moisture === "number" &&
			typeof r.temperature === "number" &&
			typeof r.rainfall === "number",
	),
);

check(
	"sensor_status is only Online / Offline / Faulty",
	readings.every((r) =>
		["Online", "Offline", "Faulty"].includes(r.sensor_status),
	),
);

check(
	"timestamps use YYYY-MM-DDTHH:mm:ss format",
	readings.every((r) =>
		/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(r.timestamp),
	),
);

for (const crop of CROPS) {
	const stamps = readings
		.filter((r) => r.crop_name === crop)
		.map((r) => r.timestamp);
	check(
		crop + ": timestamps distinct within the crop",
		new Set(stamps).size === stamps.length,
	);
}

const outOfRange = readings.filter(
	(r) =>
		r.soil_moisture < 0 ||
		r.soil_moisture > 100 ||
		r.temperature < 0 ||
		r.temperature > 50 ||
		r.rainfall < 0 ||
		r.rainfall > 50,
);
check(
	"exactly one structurally valid out-of-range reading",
	outOfRange.length === 1,
	outOfRange
		.map((r) => `${r.crop_name} ${r.timestamp} moisture=${r.soil_moisture}`)
		.join("; "),
);

for (const crop of CROPS) {
	const latest = getLatestReading(crop, readings);
	const lastInArray = [...readings].reverse().find((r) => r.crop_name === crop);
	check(
		crop + ": latest timestamp is NOT simply the last array entry",
		latest.timestamp !== lastInArray.timestamp,
	);
}

// Default Crop Card settings from section 6 / 17.
const t = getLatestReading("Tomato", readings);
check(
	"latest Tomato: Online, Dry (moisture < 55), temperature > 35",
	t.sensor_status === "Online" && t.soil_moisture < 55 && t.temperature > 35,
	`status=${t.sensor_status} moisture=${t.soil_moisture} temp=${t.temperature}`,
);

const l = getLatestReading("Lettuce", readings);
check(
	"latest Lettuce: Online and Healthy (60 <= moisture <= 80)",
	l.sensor_status === "Online" && l.soil_moisture >= 60 && l.soil_moisture <= 80,
	`status=${l.sensor_status} moisture=${l.soil_moisture}`,
);

const w = getLatestReading("Wheat", readings);
check(
	"latest Wheat: Online, Too Wet (moisture > 55), rainfall >= 5",
	w.sensor_status === "Online" && w.soil_moisture > 55 && w.rainfall >= 5,
	`status=${w.sensor_status} moisture=${w.soil_moisture} rainfall=${w.rainfall}`,
);

const m = getLatestReading("Maize", readings);
check(
	"latest Maize: sensor_status Faulty",
	m.sensor_status === "Faulty",
	m.sensor_status,
);

check(
	"the out-of-range reading is not the latest for its crop",
	outOfRange.length === 1 &&
		getLatestReading(outOfRange[0].crop_name, readings).timestamp !==
			outOfRange[0].timestamp,
);

console.log(
	failures === 0
		? "\nAll sensor checks passed."
		: `\n${failures} sensor check(s) FAILED.`,
);
process.exit(failures === 0 ? 0 : 1);
