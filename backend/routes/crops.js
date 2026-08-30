const express = require("express");
const db = require("../db.js");

const router = express.Router();

// Phase 4 fills in POST/PUT/DELETE and validation. Listing is here so the
// skeleton boots and the frontend can read seeded cards during Phase 1.
router.get("/", (req, res) => {
  const rows = db.prepare("SELECT * FROM crops ORDER BY id").all();
  res.json(rows);
});

router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM crops WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Crop card not found" });
  res.json(row);
});

module.exports = router;
