
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_FOOTBALL_KEY;

app.use(express.static(path.join(__dirname, "public")));

const cache = new Map();

// Reusable football data request with caching
async function getFootballData(endpoint, cacheKey, duration) {
  const old = cache.get(cacheKey);

  if (old && Date.now() - old.time < duration) {
    return old.data;
  }

  if (!API_KEY) {
    throw new Error("API key not configured in Render");
  }

  const response = await fetch(
    `https://v3.football.api-sports.io/${endpoint}`,
    {
      headers: {
        "x-apisports-key": API_KEY
      }
    }
  );

  if (!response.ok) {
    throw new Error("Football API error: " + response.status);
  }

  const data = await response.json();

  if (data.errors && Object.keys(data.errors).length > 0) {
    throw new Error(JSON.stringify(data.errors));
  }

  cache.set(cacheKey, {
    data,
    time: Date.now()
  });

  return data;
}

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "GoalMetrics is running",
    version: "2.0"
  });
});

// LIVE MATCHES
app.get("/api/live", async (req, res) => {
  try {
    const data = await getFootballData(
      "fixtures?live=all",
      "live",
      2 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// FIXTURES FOR A PARTICULAR DATE
app.get("/api/fixtures", async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const date = req.query.date || today;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        error: "Use date format YYYY-MM-DD"
      });
    }

    const data = await getFootballData(
      `fixtures?date=${date}`,
      "fixtures-" + date,
      30 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPCOMING FIXTURES
app.get("/api/upcoming", async (req, res) => {
  try {
    const days = Math.min(
      Math.max(Number(req.query.days) || 7, 1),
      14
    );

    const from = new Date().toISOString().slice(0, 10);

    const endDate = new Date();
    endDate.setUTCDate(endDate.getUTCDate() + days);

    const to = endDate.toISOString().slice(0, 10);

    const data = await getFootballData(
      `fixtures?from=${from}&to=${to}&status=NS`,
      `upcoming-${from}-${to}`,
      3 * 60 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// MATCH GOALS, SCORERS AND EVENTS
app.get("/api/fixture/:id/events", async (req, res) => {
  const id = req.params.id;

  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: "Invalid fixture ID"
    });
  }

  try {
    const data = await getFootballData(
      `fixtures/events?fixture=${id}`,
      "events-" + id,
      10 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// MATCH STATISTICS
app.get("/api/fixture/:id/statistics", async (req, res) => {
  const id = req.params.id;

  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: "Invalid fixture ID"
    });
  }

  try {
    const data = await getFootballData(
      `fixtures/statistics?fixture=${id}`,
      "stats-" + id,
      10 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// TEAM LINEUPS
app.get("/api/fixture/:id/lineups", async (req, res) => {
  const id = req.params.id;

  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: "Invalid fixture ID"
    });
  }

  try {
    const data = await getFootballData(
      `fixtures/lineups?fixture=${id}`,
      "lineups-" + id,
      30 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// LEAGUE STANDINGS
app.get("/api/standings", async (req, res) => {
  try {
    const league = req.query.league;
    const season = req.query.season;

    if (!league || !season ||
        !/^\d+$/.test(league) ||
        !/^\d{4}$/.test(season)) {
      return res.status(400).json({
        error: "Provide a valid league ID and season"
      });
    }

    const data = await getFootballData(
      `standings?league=${league}&season=${season}`,
      `standings-${league}-${season}`,
      6 * 60 * 60 * 1000
    );

    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// SERVER START
app.listen(PORT, "0.0.0.0", () => {
  console.log("GoalMetrics 2.0 started on port " + PORT);
});
