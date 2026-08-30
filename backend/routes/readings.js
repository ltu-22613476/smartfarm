const express = require("express");
const path = require("node:path");
const fs = require("node:fs");

const router = express.Router();

const SENSOR_FILE = path.join(__dirname, "..", "data", "sensor-readings.json");

// Phase 3 adds structural validation. For now: re-read the file on every request
// (section 7) and return raw readings, or 500 if it cannot be read/parsed.
router.get("/", (req, res) => {
  let readings;
  try {
    readings = JSON.parse(fs.readFileSync(SENSOR_FILE, "utf8"));
  } catch {
    return res.status(500).json({ error: "Sensor data file is invalid" });
  }
  res.json(readings);
});

module.exports = router;
