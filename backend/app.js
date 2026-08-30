const express = require("express");
const cors = require("cors");
const cropsRouter = require("./routes/crops.js");
const readingsRouter = require("./routes/readings.js");

const app = express();
app.use(cors()); // frontend runs on a different origin (Vite :5173)
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/crops", cropsRouter);
app.use("/api/readings", readingsRouter);

app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Malformed JSON bodies from express.json() land here, plus anything thrown in a route.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Request body is not valid JSON" });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
