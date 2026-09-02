const BASE = process.env.BASE || "http://localhost:3001/api";

let failures = 0;
function check(label, ok, extra) {
	console.log(
		(ok ? "PASS  " : "FAIL  ") + label + (extra ? "  -> " + extra : ""),
	);
	if (!ok) failures++;
}

async function call(method, path, body) {
	const options = { method };
	if (body !== undefined) {
		options.headers = { "Content-Type": "application/json" };
		options.body = JSON.stringify(body);
	}
	const res = await fetch(BASE + path, options);
	let json = null;
	try {
		json = await res.json();
	} catch {
		json = null;
	}
	return { status: res.status, json };
}

const MAIZE = {
	crop_name: "Maize",
	location: "South Field",
	target_min: 50,
	target_max: 70,
	normal_water: 600,
};

async function findMaizeId() {
	const list = (await call("GET", "/crops")).json;
	const maize = list.find((c) => c.crop_name === "Maize");
	return maize ? maize.id : null;
}

async function main() {
	// Make sure we start from a clean state (no leftover Maize from a failed run).
	const leftover = await findMaizeId();
	if (leftover) await call("DELETE", "/crops/" + leftover);

	// --- Initial load ---
	let r = await call("GET", "/crops");
	check("GET /api/crops -> 200", r.status === 200);
	check(
		"three seeded cards, Maize not seeded",
		Array.isArray(r.json) &&
			r.json
				.map((c) => c.crop_name)
				.sort()
				.join(",") === "Lettuce,Tomato,Wheat",
		r.json && r.json.map((c) => c.crop_name).join(", "),
	);

	r = await call("GET", "/readings");
	check(
		"GET /api/readings -> 200 with 20 readings",
		r.status === 200 && r.json.length === 20,
	);

	// --- Create Maize ---
	r = await call("POST", "/crops", MAIZE);
	check(
		"POST /api/crops (Maize) -> 201",
		r.status === 201,
		"status " + r.status,
	);
	check(
		"created card has a generated id and empty notes",
		Number.isInteger(r.json.id) && r.json.notes === "",
	);
	const maizeId = r.json.id;

	r = await call("GET", "/crops/" + maizeId);
	check(
		"GET /api/crops/:id -> 200 for the new card",
		r.status === 200 && r.json.crop_name === "Maize",
	);

	// --- Duplicate crop ---
	r = await call("POST", "/crops", MAIZE);
	check(
		'duplicate Maize -> 409 "crop_name already exists"',
		r.status === 409 && r.json.error === "crop_name already exists",
	);

	// --- crop_name not in the sensor feed ---
	r = await call("POST", "/crops", { ...MAIZE, crop_name: "Banana" });
	check(
		'unknown crop_name -> 400 "crop_name does not exist in sensor data"',
		r.status === 400 &&
			r.json.error === "crop_name does not exist in sensor data",
	);

	// --- Missing / wrong-type fields -> 400 ---
	r = await call("POST", "/crops", {
		crop_name: "Tomato",
		target_min: 10,
		target_max: 20,
		normal_water: 5,
	});
	check(
		'missing location -> 400 "location is required"',
		r.status === 400 && r.json.error === "location is required",
	);

	r = await call("POST", "/crops", {
		crop_name: "Tomato",
		location: "X",
		target_min: "10",
		target_max: 20,
		normal_water: 5,
	});
	check(
		'target_min as a string -> 400 "target_min must be a number"',
		r.status === 400 && r.json.error === "target_min must be a number",
	);

	r = await call("POST", "/crops", {
		crop_name: "Tomato",
		location: "X",
		target_min: 70,
		target_max: 70,
		normal_water: 5,
	});
	check(
		"target_min not less than target_max -> 400",
		r.status === 400 &&
			r.json.error === "target_min must be less than target_max",
	);

	// --- Edit allowed fields ---
	r = await call("PUT", "/crops/" + maizeId, {
		...MAIZE,
		location: "West Paddock",
		target_max: 72,
	});
	check(
		"PUT allowed fields -> 200 and returns the updated card",
		r.status === 200 &&
			r.json.location === "West Paddock" &&
			r.json.target_max === 72,
	);

	r = await call("GET", "/crops/" + maizeId);
	check("the edit persisted", r.json.location === "West Paddock");

	// --- crop_name is immutable ---
	r = await call("PUT", "/crops/" + maizeId, { ...MAIZE, crop_name: "Wheat" });
	check(
		'PUT changing crop_name -> 400 "crop_name cannot be changed"',
		r.status === 400 && r.json.error === "crop_name cannot be changed",
	);

	r = await call("PUT", "/crops/" + maizeId, {
		...MAIZE,
		crop_name: "Maize",
		target_max: 71,
	});
	check("PUT repeating the unchanged crop_name -> 200", r.status === 200);

	// --- Not found ---
	r = await call("PUT", "/crops/999999", MAIZE);
	check(
		"PUT unknown id -> 404",
		r.status === 404 && r.json.error === "Crop card not found",
	);

	// --- Delete and re-create ---
	const before = (await call("GET", "/readings")).json.filter(
		(x) => x.crop_name === "Maize",
	).length;
	r = await call("DELETE", "/crops/" + maizeId);
	check(
		"DELETE Maize -> 200 {deleted:true,id}",
		r.status === 200 && r.json.deleted === true && r.json.id === maizeId,
	);
	const after = (await call("GET", "/readings")).json.filter(
		(x) => x.crop_name === "Maize",
	).length;
	check(
		"delete removed the card only; Maize sensor readings unchanged",
		before === 5 && after === 5,
		`${before} -> ${after}`,
	);

	r = await call("DELETE", "/crops/" + maizeId);
	check("DELETE the same id again -> 404", r.status === 404);

	r = await call("GET", "/crops");
	check(
		"Maize is gone; back to three cards",
		r.json
			.map((c) => c.crop_name)
			.sort()
			.join(",") === "Lettuce,Tomato,Wheat",
	);

	r = await call("POST", "/crops", MAIZE);
	check("Maize can be created again after delete -> 201", r.status === 201);
	await call("DELETE", "/crops/" + r.json.id); // clean up

	// --- Sensor data has no write routes (section 5) ---
	r = await call("POST", "/readings", {});
	check("POST /api/readings -> 404 (no write route)", r.status === 404);

	console.log(
		failures === 0
			? "\nAll API checks passed."
			: `\n${failures} API check(s) FAILED.`,
	);
	process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
	console.error(
		"\nCould not run API checks. Is the backend running on " + BASE + " ?",
	);
	console.error(err.message);
	process.exit(1);
});
