// Plain check script for utils/analysis.js against Assignment 2 sections 9, 10, 12.
// No test framework - just imports the functions and prints PASS / FAIL lines.
// Run from the frontend folder:  node src/utils/analysis.test.js

import {
  getLatestReading,
  getAvailableCropNames,
  analyseCrop,
  calculateFarmStatus,
} from "./analysis.js";

let failures = 0;
function check(label, ok, extra) {
  console.log((ok ? "PASS  " : "FAIL  ") + label + (extra ? "  -> " + extra : ""));
  if (!ok) failures++;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Default Crop Cards from sections 6 / 17.
const TOMATO = { id: 1, crop_name: "Tomato", location: "Greenhouse A", target_min: 55, target_max: 75, normal_water: 500, notes: "" };
const MAIZE = { id: 4, crop_name: "Maize", location: "South Field", target_min: 50, target_max: 70, normal_water: 600, notes: "" };

function reading(over) {
  return {
    crop_name: "Tomato",
    timestamp: "2026-08-05T09:00:00",
    soil_moisture: 65,
    temperature: 25,
    rainfall: 0,
    sensor_status: "Online",
    notes: "",
    ...over,
  };
}

// ----- section 9: getLatestReading ------------------------------------------
const mixed = [
  reading({ crop_name: "Tomato", timestamp: "2026-08-02T09:00:00", soil_moisture: 60 }),
  reading({ crop_name: "Tomato", timestamp: "2026-08-05T09:00:00", soil_moisture: 42 }),
  reading({ crop_name: "Tomato", timestamp: "2026-08-01T09:00:00", soil_moisture: 70 }),
  reading({ crop_name: "tomato", timestamp: "2026-08-09T09:00:00", soil_moisture: 1 }), // wrong case
];
check(
  "getLatestReading picks the greatest timestamp regardless of array order",
  getLatestReading("Tomato", mixed).timestamp === "2026-08-05T09:00:00",
);
check(
  "getLatestReading matching is exact and case-sensitive",
  getLatestReading("Tomato", mixed).soil_moisture === 42, // not the lowercase 'tomato' row
);
check("getLatestReading returns null when no reading matches", getLatestReading("Wheat", mixed) === null);

// ----- section 6 / 12: getAvailableCropNames -------------------------------
const feed = [
  { crop_name: "Tomato" }, { crop_name: "Lettuce" }, { crop_name: "Wheat" },
  { crop_name: "Maize" }, { crop_name: "Tomato" },
];
check(
  "getAvailableCropNames = feed names minus used names",
  eq(getAvailableCropNames(feed, [{ crop_name: "Tomato" }, { crop_name: "Lettuce" }, { crop_name: "Wheat" }]), ["Maize"]),
);
check(
  "getAvailableCropNames is empty when every crop already has a card",
  eq(getAvailableCropNames(feed, [
    { crop_name: "Tomato" }, { crop_name: "Lettuce" }, { crop_name: "Wheat" }, { crop_name: "Maize" },
  ]), []),
);

// ----- section 10: analyseCrop main conditions ---------------------------
let a;

a = analyseCrop(TOMATO, reading({ soil_moisture: 42 }));
check("Dry: moisture below target_min", a.condition === "Dry" && a.recommended_water === 500 && a.action === "Water crop");

a = analyseCrop(TOMATO, reading({ soil_moisture: 55 }));
check("Healthy: moisture exactly target_min is Healthy (boundary)", a.condition === "Healthy" && a.recommended_water === 0 && a.action === "Monitor");

a = analyseCrop(TOMATO, reading({ soil_moisture: 75 }));
check("Healthy: moisture exactly target_max is Healthy (boundary)", a.condition === "Healthy");

a = analyseCrop(TOMATO, reading({ soil_moisture: 90 }));
check("Too Wet: moisture above target_max", a.condition === "Too Wet" && a.recommended_water === 0 && a.action === "Stop watering");

a = analyseCrop(MAIZE, reading({ crop_name: "Maize", sensor_status: "Faulty", soil_moisture: 58 }));
check("Sensor Problem: Faulty status", a.condition === "Sensor Problem" && a.recommended_water === "N/A" && a.action === "Check sensor");

a = analyseCrop(TOMATO, reading({ sensor_status: "Offline" }));
check("Sensor Problem: Offline status", a.condition === "Sensor Problem");

a = analyseCrop(MAIZE, reading({ crop_name: "Maize", sensor_status: "Faulty", soil_moisture: 120 }));
check("Priority: Faulty + moisture 120 is Sensor Problem, not Invalid Data", a.condition === "Sensor Problem");

a = analyseCrop(TOMATO, reading({ soil_moisture: 120 }));
check("Invalid Data: Online moisture out of 0-100", a.condition === "Invalid Data" && a.recommended_water === "N/A" && a.action === "Check reading" && eq(a.invalid_fields, ["soil_moisture"]));

a = analyseCrop(TOMATO, reading({ temperature: 60 }));
check("Invalid Data: Online temperature out of 0-50", a.condition === "Invalid Data" && eq(a.invalid_fields, ["temperature"]));

a = analyseCrop(TOMATO, reading({ rainfall: 80 }));
check("Invalid Data: Online rainfall out of 0-50", a.condition === "Invalid Data" && eq(a.invalid_fields, ["rainfall"]));

// ----- section 10: additional alerts + boundaries --------------------
a = analyseCrop(TOMATO, reading({ soil_moisture: 65, temperature: 38 }));
check("Alert: temperature > 35 adds High temperature", a.alerts.includes("High temperature"));

a = analyseCrop(TOMATO, reading({ soil_moisture: 65, temperature: 35 }));
check("Boundary: temperature exactly 35 is NOT high", !a.alerts.includes("High temperature"));

a = analyseCrop(TOMATO, reading({ soil_moisture: 65, rainfall: 8 }));
check("Alert: rainfall >= 5 adds Rain detected", a.alerts.includes("Rain detected"));

a = analyseCrop(TOMATO, reading({ soil_moisture: 65, rainfall: 5 }));
check("Boundary: rainfall exactly 5 adds Rain detected", a.alerts.includes("Rain detected"));

a = analyseCrop(TOMATO, reading({ sensor_status: "Faulty", temperature: 40, rainfall: 9 }));
check("Alerts only for a valid Online reading (none on Sensor Problem)", a.alerts.length === 1 && a.alerts[0] === "Check sensor");

// ----- section 12: output shape ------------------------------------------
a = analyseCrop(TOMATO, reading({ soil_moisture: 65 }));
check(
  "analyseCrop returns the section 12 shape",
  eq(Object.keys(a).sort(), ["action", "alerts", "condition", "crop", "invalid_fields", "latest_reading", "recommended_water"]) &&
    eq(Object.keys(a.crop).sort(), ["crop_name", "id", "location", "normal_water", "notes", "target_max", "target_min"]) &&
    eq(Object.keys(a.latest_reading).sort(), ["notes", "rainfall", "sensor_status", "soil_moisture", "temperature", "timestamp"]),
);

// ----- section 15: worked examples -------------------------------------
a = analyseCrop(TOMATO, {
  crop_name: "Tomato", timestamp: "2026-08-05T09:00:00",
  soil_moisture: 42, temperature: 38, rainfall: 0, sensor_status: "Online", notes: "Dry and hot",
});
check(
  "Worked Example 1: Dry Tomato + High temperature",
  a.condition === "Dry" && a.recommended_water === 500 && a.action === "Water crop" && a.alerts.includes("High temperature"),
);

a = analyseCrop(MAIZE, {
  crop_name: "Maize", timestamp: "2026-08-06T09:00:00",
  soil_moisture: 58, temperature: 27, rainfall: 0, sensor_status: "Faulty", notes: "Sensor requires inspection",
});
check(
  "Worked Example 2: Faulty Maize -> Sensor Problem, N/A",
  a.condition === "Sensor Problem" && a.recommended_water === "N/A",
);

// ----- section 10: calculateFarmStatus --------------------------------
const R = (condition, alerts = []) => ({ condition, alerts });
check("Farm status: no cards -> No Crops", calculateFarmStatus([]) === "No Crops");
check("Farm status: cards but sensor unavailable -> Sensor Feed Unavailable", calculateFarmStatus([R("Healthy")], false) === "Sensor Feed Unavailable");
check("Farm status: any Sensor Problem -> Critical", calculateFarmStatus([R("Healthy"), R("Sensor Problem", ["Check sensor"])]) === "Critical");
check("Farm status: any Invalid Data -> Critical", calculateFarmStatus([R("Invalid Data")]) === "Critical");
check("Farm status: any Dry -> Watch", calculateFarmStatus([R("Healthy"), R("Dry")]) === "Watch");
check("Farm status: any Too Wet -> Watch", calculateFarmStatus([R("Too Wet")]) === "Watch");
check("Farm status: High temperature alert -> Watch", calculateFarmStatus([R("Healthy", ["High temperature"])]) === "Watch");
check("Farm status: Rain detected alone -> Normal", calculateFarmStatus([R("Healthy", ["Rain detected"])]) === "Normal");
check("Farm status: all Healthy -> Normal", calculateFarmStatus([R("Healthy"), R("Healthy")]) === "Normal");

console.log(failures === 0 ? "\nAll analysis checks passed." : `\n${failures} analysis check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
