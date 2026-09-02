export function getLatestReading(cropName, readings) {
	const matches = readings.filter((r) => r.crop_name === cropName);
	return (
		[...matches].sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0] ?? null
	);
}

export function getAvailableCropNames(readings, crops) {
	const used = new Set(crops.map((c) => c.crop_name));
	const unique = [...new Set(readings.map((r) => r.crop_name))];
	return unique.filter((name) => !used.has(name));
}

export function analyseCrop(cropCard, reading) {
	const crop = {
		id: cropCard.id,
		crop_name: cropCard.crop_name,
		location: cropCard.location,
		target_min: cropCard.target_min,
		target_max: cropCard.target_max,
		normal_water: cropCard.normal_water,
		notes: cropCard.notes,
	};

	if (!reading) {
		return {
			crop,
			latest_reading: null,
			condition: "No Data",
			recommended_water: "N/A",
			alerts: [],
			action: "Check sensor feed",
			invalid_fields: [],
		};
	}

	const latest_reading = {
		timestamp: reading.timestamp,
		soil_moisture: reading.soil_moisture,
		temperature: reading.temperature,
		rainfall: reading.rainfall,
		sensor_status: reading.sensor_status,
		notes: reading.notes,
	};

	if (
		reading.sensor_status === "Offline" ||
		reading.sensor_status === "Faulty"
	) {
		return {
			crop,
			latest_reading,
			condition: "Sensor Problem",
			recommended_water: "N/A",
			alerts: ["Check sensor"],
			action: "Check sensor",
			invalid_fields: [],
		};
	}

	const invalid_fields = [];
	if (reading.soil_moisture < 0 || reading.soil_moisture > 100)
		invalid_fields.push("soil_moisture");
	if (reading.temperature < 0 || reading.temperature > 50)
		invalid_fields.push("temperature");
	if (reading.rainfall < 0 || reading.rainfall > 50)
		invalid_fields.push("rainfall");
	if (invalid_fields.length > 0) {
		return {
			crop,
			latest_reading,
			condition: "Invalid Data",
			recommended_water: "N/A",
			alerts: [],
			action: "Check reading",
			invalid_fields,
		};
	}

	let condition;
	let recommended_water;
	let action;
	if (reading.soil_moisture < cropCard.target_min) {
		condition = "Dry";
		recommended_water = cropCard.normal_water;
		action = "Water crop";
	} else if (reading.soil_moisture <= cropCard.target_max) {
		condition = "Healthy";
		recommended_water = 0;
		action = "Monitor";
	} else {
		condition = "Too Wet";
		recommended_water = 0;
		action = "Stop watering";
	}

	const alerts = [];
	if (reading.temperature > 35) alerts.push("High temperature");
	if (reading.rainfall >= 5) alerts.push("Rain detected");

	return {
		crop,
		latest_reading,
		condition,
		recommended_water,
		alerts,
		action,
		invalid_fields,
	};
}

export function calculateFarmStatus(results, sensorAvailable = true) {
	if (results.length === 0) return "No Crops";
	if (!sensorAvailable) return "Sensor Feed Unavailable";

	const conditions = results.map((r) => r.condition);
	if (conditions.some((c) => c === "Sensor Problem" || c === "Invalid Data")) {
		return "Critical";
	}

	const anyWatch = results.some(
		(r) =>
			r.condition === "Dry" ||
			r.condition === "Too Wet" ||
			r.alerts.includes("High temperature"),
	);
	if (anyWatch) return "Watch";

	return "Normal";
}
