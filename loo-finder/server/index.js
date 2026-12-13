/**
 * Optional Community Sync Server for Loo Finder
 * Zero external dependencies — uses Node 22 built-in http + node:sqlite.
 * Run: node server/index.js
 */
const http = require('node:http');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3001);
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'loofinder.sqlite');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    handle TEXT NOT NULL,
    anonymous INTEGER DEFAULT 0,
    joined_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS toilets (
    id TEXT PRIMARY KEY,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    toilet_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    toilet_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS point_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    points INTEGER NOT NULL,
    toilet_id TEXT,
    toilet_name TEXT,
    created_at TEXT NOT NULL
  );
`);

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_000_000) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function upsertUser(profile) {
  if (!profile || !profile.id) return;
  db.prepare(
    `INSERT INTO users (id, name, handle, anonymous, joined_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, handle=excluded.handle, anonymous=excluded.anonymous`
  ).run(
    profile.id,
    profile.name || 'Explorer',
    profile.handle || '@explorer',
    profile.anonymousOnLeaderboard ? 1 : 0,
    profile.joinedAt || new Date().toISOString()
  );
}

function recordEvents(events) {
  if (!Array.isArray(events)) return;
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO point_events (id, user_id, type, points, toilet_id, toilet_name, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ev of events) {
    stmt.run(
      ev.id,
      ev.userId,
      ev.type,
      ev.points,
      ev.toiletId || null,
      ev.toiletName || null,
      ev.createdAt
    );
  }
}

function tierForPoints(pts) {
  if (pts >= 5000) return 'Legend';
  if (pts >= 1500) return 'Local Hero';
  if (pts >= 500) return 'Guide';
  if (pts >= 250) return 'Scout';
  return 'Newcomer';
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 204, {});
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/toilets') {
      const toiletRows = db
        .prepare('SELECT data_json FROM toilets ORDER BY updated_at DESC')
        .all();
      const toilets = toiletRows.map((r) => JSON.parse(r.data_json));
      return sendJson(res, 200, { toilets });
    }

    if (req.method === 'POST' && url.pathname === '/api/toilets') {
      const { toilet, profile } = await readBody(req);
      if (!toilet || !toilet.id) {
        return sendJson(res, 400, { error: 'Missing toilet' });
      }
      upsertUser(profile);
      db.prepare(
        `INSERT INTO toilets (id, data_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json, updated_at=excluded.updated_at`
      ).run(toilet.id, JSON.stringify(toilet), new Date().toISOString());

      return sendJson(res, 201, { ok: true });
    }

    if (req.method === 'POST' && url.pathname === '/api/reviews') {
      const { review, profile, events } = await readBody(req);
      if (!review || !review.id) {
        return sendJson(res, 400, { error: 'Missing review' });
      }
      upsertUser(profile);
      db.prepare(
        `INSERT OR IGNORE INTO reviews (id, toilet_id, data_json, created_at) VALUES (?, ?, ?, ?)`
      ).run(review.id, review.toiletId, JSON.stringify(review), review.createdAt);
      recordEvents(events);
      return sendJson(res, 201, { ok: true });
    }

    if (req.method === 'POST' && url.pathname === '/api/reports') {
      const { report, profile, events } = await readBody(req);
      if (!report || !report.id) {
        return sendJson(res, 400, { error: 'Missing report' });
      }
      upsertUser(profile);
      db.prepare(
        `INSERT OR IGNORE INTO reports (id, toilet_id, data_json, created_at) VALUES (?, ?, ?, ?)`
      ).run(report.id, report.toiletId, JSON.stringify(report), report.createdAt);
      recordEvents(events);
      return sendJson(res, 201, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/api/leaderboard') {
      const period = url.searchParams.get('period') || 'weekly';
      const now = Date.now();
      const cutoff =
        period === 'weekly'
          ? new Date(now - 7 * 86400000).toISOString()
          : period === 'monthly'
          ? new Date(now - 30 * 86400000).toISOString()
          : '1970-01-01T00:00:00.000Z';

      const users = db.prepare('SELECT * FROM users').all();
      const entries = users
        .map((u) => {
          const allEvs = db
            .prepare('SELECT * FROM point_events WHERE user_id = ?')
            .all(u.id);
          const periodEvs = allEvs.filter((e) => e.created_at >= cutoff);
          const totalPts = allEvs.reduce((s, e) => s + e.points, 0);
          const periodPts = periodEvs.reduce((s, e) => s + e.points, 0);
          const displayName = u.anonymous ? 'Anonymous Scout' : u.name;
          const initials = displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0].toUpperCase())
            .join('');

          return {
            userId: u.id,
            name: displayName,
            handle: u.anonymous ? '@anonymous' : u.handle,
            avatarInitials: initials || 'EX',
            points: periodPts,
            level: tierForPoints(totalPts),
            streak: 0,
            toiletsAdded: allEvs.filter((e) => e.type === 'toilet_added').length,
            ratings: allEvs.filter((e) => e.type === 'rating_submitted').length,
            photos: allEvs.filter((e) => e.type === 'photo_uploaded').length,
            helpful: allEvs.filter((e) => e.type === 'review_helpful').length,
            badges: ['🌱'],
            isCurrentUser: false,
          };
        })
        .sort((a, b) => b.points - a.points);

      return sendJson(res, 200, { entries });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Loo Finder Community Sync Server listening on http://localhost:${PORT}`);
});
