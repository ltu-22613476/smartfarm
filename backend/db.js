const path = require("node:path");
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");

// ponytail: node:sqlite is a Node 22.5+ built-in, no native module to compile.
// Requires Node 22.5 or later.
const dbPath = process.env.DB_PATH || path.join(__dirname, "smartfarm.db");
const db = new DatabaseSync(dbPath);

const initSql = fs.readFileSync(path.join(__dirname, "init.sql"), "utf8");
db.exec(initSql);

// Seed the three starter cards only when the table is empty (section 17).
// Maize is deliberately NOT seeded so the marker can test Create through the UI.
const SEED_CARDS = [
  { crop_name: "Tomato", location: "Greenhouse A", target_min: 55, target_max: 75, normal_water: 500 },
  { crop_name: "Lettuce", location: "Greenhouse B", target_min: 60, target_max: 80, normal_water: 400 },
  { crop_name: "Wheat", location: "North Field", target_min: 35, target_max: 55, normal_water: 300 },
];

const count = db.prepare("SELECT COUNT(*) AS n FROM crops").get().n;
if (count === 0) {
  const insert = db.prepare(
    `INSERT INTO crops (crop_name, location, target_min, target_max, normal_water, notes)
     VALUES (?, ?, ?, ?, ?, '')`,
  );
  for (const c of SEED_CARDS) {
    insert.run(c.crop_name, c.location, c.target_min, c.target_max, c.normal_water);
  }
  console.log(`Seeded ${SEED_CARDS.length} crop cards.`);
}

module.exports = db;
