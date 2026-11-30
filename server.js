
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_FOOTBALL_KEY;

app.use(express.static(path.join(__dirname, "public")));

const cache = new Map();

async function getFootballData(url, cacheKey, duration) {
  const old = cache.get(cacheKey);

  if (old && Date.now() - old.time < duration) {
    return old.data;
  }

  const response = await fetch(url, {
    headers: {
      "x-apisports-key": API_KEY
    }
  });

  if (!response.ok) {
    throw new Error("Football API error: " + response.status);
  }

  const data = await response.json();
  cache.set(cacheKey, { data, time: Date.now() });

  return data;
}

app.get("/api/health", (req, res) => {
  res.json({ status: "GoalMetrics is running" });
});

app.get("/api/live", async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({
      error: "API key not configured"
    });
  }

  try {
    const data = await getFootballData(
      "https://v3.football.api-sports.io/fixtures?live=all",
      "live",
      30 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/fixture/:id/statistics", async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({ error: "API key missing" });
  }

  const id = req.params.id;

  if (!/^\\d+$/.test(id)) {
    return res.status(400).json({ error: "Invalid fixture ID" });
  }

  try {
    const data = await getFootballData(
      `https://v3.football.api-sports.io/fixtures/statistics?fixture=${id}`,
      "stats-" + id,
      5 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("GoalMetrics started on port " + PORT);
});
