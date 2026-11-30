
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_FOOTBALL_KEY;

app.use(express.static(path.join(__dirname, "public"), {
  etag: false,
  maxAge: 0
}));

const cache = new Map();

async function football(endpoint, key, duration) {
  const old = cache.get(key);

  if (old && Date.now() - old.time < duration) {
    return old.data;
  }

  if (!API_KEY) throw new Error("API key missing");

  const response = await fetch(
    "https://v3.football.api-sports.io/" + endpoint,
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

  if (data.errors && Object.keys(data.errors).length) {
    throw new Error(JSON.stringify(data.errors));
  }

  cache.set(key, {
    data,
    time: Date.now()
  });

  return data;
}

// VERSION CHECK
app.get("/api/health", (req, res) => {
  res.set("Cache-Control", "no-store");

  res.json({
    status: "GoalMetrics is running",
    version: "3.1",
    dashboard: "GoalMetrics Football Analytics"
  });
});

// LIVE MATCHES
app.get("/api/live", async (req, res) => {
  try {
    res.json(
      await football("fixtures?live=all", "live", 120000)
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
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
    const end = new Date();

    end.setUTCDate(end.getUTCDate() + days);

    const to = end.toISOString().slice(0, 10);

    res.json(
      await football(
        `fixtures?from=${from}&to=${to}&status=NS`,
        `upcoming-${from}-${to}`,
        1800000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// MATCHES BY DATE
app.get("/api/fixtures", async (req, res) => {
  try {
    const date =
      req.query.date || new Date().toISOString().slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: "Invalid date" });
    }

    res.json(
      await football(
        `fixtures?date=${date}`,
        `date-${date}`,
        1800000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// VALIDATE FIXTURE ID
function validId(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({
      error: "Invalid fixture ID"
    });
  }

  next();
}

// MATCH EVENTS AND GOAL SCORERS
app.get("/api/fixture/:id/events", validId, async (req, res) => {
  try {
    res.json(
      await football(
        `fixtures/events?fixture=${req.params.id}`,
        `events-${req.params.id}`,
        300000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// MATCH STATISTICS
app.get("/api/fixture/:id/statistics", validId, async (req, res) => {
  try {
    res.json(
      await football(
        `fixtures/statistics?fixture=${req.params.id}`,
        `stats-${req.params.id}`,
        300000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// LINEUPS
app.get("/api/fixture/:id/lineups", validId, async (req, res) => {
  try {
    res.json(
      await football(
        `fixtures/lineups?fixture=${req.params.id}`,
        `lineups-${req.params.id}`,
        1800000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// LEAGUE STANDINGS
app.get("/api/standings", async (req, res) => {
  try {
    const league = req.query.league;
    const season = req.query.season;

    if (
      !league ||
      !season ||
      !/^\d+$/.test(league) ||
      !/^\d{4}$/.test(season)
    ) {
      return res.status(400).json({
        error: "Valid league and season are required"
      });
    }

    res.json(
      await football(
        `standings?league=${league}&season=${season}`,
        `standings-${league}-${season}`,
        21600000
      )
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
  console.log("GoalMetrics version 3.1 running");
});
