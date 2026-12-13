import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SERVER_DB = path.join(
  ROOT,
  'server',
  `test-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.sqlite`
);
const TEST_DIST = path.join(ROOT, '.test-dist');
const require = createRequire(import.meta.url);

test('Geo utilities and organic gamification rules work accurately', () => {
  if (fs.existsSync(TEST_DIST)) {
    fs.rmSync(TEST_DIST, { recursive: true, force: true });
  }

  const tscBin = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(
    process.execPath,
    [
      tscBin,
      '--ignoreConfig',
      '--outDir',
      TEST_DIST,
      '--rootDir',
      path.join(ROOT, 'src'),
      '--module',
      'commonjs',
      '--target',
      'ES2020',
      '--esModuleInterop',
      '--skipLibCheck',
      path.join(ROOT, 'src', 'utils', 'geo.ts'),
      path.join(ROOT, 'src', 'services', 'gamification.ts'),
    ],
    { stdio: 'pipe' }
  );

  try {
    const geo = require(path.join(TEST_DIST, 'utils', 'geo.js'));
    const gam = require(path.join(TEST_DIST, 'services', 'gamification.js'));

    // Distance & formatting
    const d = geo.getDistanceMeters(
      { latitude: 51.5074, longitude: -0.1278 },
      { latitude: 51.5084, longitude: -0.1278 }
    );
    assert.ok(d > 100 && d < 120, `Expected ~111m, got ${d}`);
    assert.equal(geo.formatDistance(450, 'metric'), '450 m');
    assert.equal(geo.formatDistance(1500, 'metric'), '1.5 km');
    assert.match(geo.formatDistance(450, 'imperial'), /mi|ft/);
    assert.equal(geo.getWalkMinutes(160), 2);

    // Zero-start organic stats
    const emptyStats = gam.computeUserStats([]);
    assert.equal(emptyStats.totalPoints, 0);
    assert.equal(emptyStats.added, 0);
    assert.equal(emptyStats.ratings, 0);
    assert.equal(emptyStats.streak, 0);
    assert.equal(emptyStats.tier.current.name, 'Newcomer');

    // Organic growth + anti-abuse 1-rating-per-day check
    const todayIso = new Date().toISOString();
    const events = [
      {
        id: '1',
        userId: 'u1',
        type: 'toilet_added',
        points: 30,
        toiletId: 't1',
        createdAt: todayIso,
      },
      {
        id: '2',
        userId: 'u1',
        type: 'rating_submitted',
        points: 10,
        toiletId: 't1',
        createdAt: todayIso,
      },
    ];
    const grown = gam.computeUserStats(events);
    assert.equal(grown.totalPoints, 40);
    assert.equal(grown.added, 1);
    assert.equal(grown.ratings, 1);
    assert.equal(grown.streak, 1);
    assert.equal(gam.hasRatedToiletToday('t1', events), true);
    assert.equal(gam.hasRatedToiletToday('t2', events), false);
    assert.equal(
      gam.isWithinVerificationRadius(
        { latitude: 51.5074, longitude: -0.1278 },
        { latitude: 51.5075, longitude: -0.1278 }
      ),
      true
    );

    // 50m proximity + 30-minute post-visit window eligibility rules
    const nowMs = Date.now();
    const toiletCoords = { latitude: 28.6315, longitude: 77.2167 };
    const farCoords = { latitude: 28.645, longitude: 77.23 }; // > 1.5 km away
    const nearCoords = { latitude: 28.6316, longitude: 77.2167 }; // ~11m away

    // 1. Far away and never visited -> blocked
    const farCheck = gam.checkRatingEligibility({
      toiletId: 't-remote',
      toiletCoords,
      userCoords: farCoords,
      recentVisits: {},
      pointEvents: [],
      nowMs,
    });
    assert.equal(farCheck.allowed, false);

    // 2. Currently nearby (<=50m) -> allowed
    const nearCheck = gam.checkRatingEligibility({
      toiletId: 't-remote',
      toiletCoords,
      userCoords: nearCoords,
      recentVisits: {},
      pointEvents: [],
      nowMs,
    });
    assert.equal(nearCheck.allowed, true);
    assert.equal(nearCheck.currentlyNearby, true);

    // 3. Far away (>50m) but visited 15 minutes ago -> allowed (15 min left)
    const fifteenMinAgo = new Date(nowMs - 15 * 60 * 1000).toISOString();
    const recentCheck = gam.checkRatingEligibility({
      toiletId: 't-remote',
      toiletCoords,
      userCoords: farCoords,
      recentVisits: { 't-remote': fifteenMinAgo },
      pointEvents: [],
      nowMs,
    });
    assert.equal(recentCheck.allowed, true);
    assert.equal(recentCheck.visitedRecently, true);
    assert.equal(recentCheck.minutesRemaining, 15);

    // 4. Far away (>50m) and visited 31 minutes ago -> expired/blocked
    const thirtyOneMinAgo = new Date(nowMs - 31 * 60 * 1000).toISOString();
    const expiredCheck = gam.checkRatingEligibility({
      toiletId: 't-remote',
      toiletCoords,
      userCoords: farCoords,
      recentVisits: { 't-remote': thirtyOneMinAgo },
      pointEvents: [],
      nowMs,
    });
    assert.equal(expiredCheck.allowed, false);

    // 5. Prune expired visits removes >30m entries and keeps active ones
    const pruned = gam.pruneExpiredVisits(
      { 't-active': fifteenMinAgo, 't-old': thirtyOneMinAgo },
      nowMs
    );
    assert.deepEqual(Object.keys(pruned), ['t-active']);
  } finally {
    fs.rmSync(TEST_DIST, { recursive: true, force: true });
  }
});

test('Community Sync Server starts cleanly with zero dummy data and persists organic contributions', async () => {
  if (fs.existsSync(SERVER_DB)) {
    fs.unlinkSync(SERVER_DB);
  }

  const port = 3499;
  const child = spawn(
    process.execPath,
    ['--no-warnings', path.join(ROOT, 'server', 'index.js')],
    {
      env: { ...process.env, PORT: String(port), DB_PATH: SERVER_DB },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );

  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Server failed to start in time')),
        5000
      );
      let stderrBuf = '';
      child.stdout.on('data', (chunk) => {
        if (chunk.toString().includes('listening')) {
          clearTimeout(timeout);
          resolve();
        }
      });
      child.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString();
      });
      child.on('exit', (code) => {
        if (code !== null && code !== 0) {
          clearTimeout(timeout);
          reject(new Error(`Server exited with ${code}: ${stderrBuf}`));
        }
      });
    });

    const base = `http://127.0.0.1:${port}`;

    // 1. Health check
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);

    // 2. Starts with zero fake/dummy toilets and zero fake leaderboard entries
    const initToilets = await (await fetch(`${base}/api/toilets`)).json();
    assert.deepEqual(initToilets.toilets, []);
    const initLb = await (await fetch(`${base}/api/leaderboard?period=weekly`)).json();
    assert.deepEqual(initLb.entries, []);

    // 3. Organically add a real toilet + review + point events
    const profile = {
      id: 'user-organic-1',
      name: 'Sam',
      handle: '@sam',
      anonymousOnLeaderboard: false,
      joinedAt: new Date().toISOString(),
    };
    const toilet = {
      id: 'community-test-1',
      name: 'Station North Restroom',
      address: '100 Main St',
      latitude: 51.5074,
      longitude: -0.1278,
      status: 'open',
      statusText: 'Open • Free Public',
      rating: 5,
      reviewCount: 1,
      price: 'Free',
      verified: false,
      source: 'community',
      lastUpdatedAt: new Date().toISOString(),
      facilities: ['Wheelchair accessible'],
      cleanlinessBreakdown: { cleanliness: 5, supplies: 5, safety: 5 },
      photos: [],
      reviews: [],
      reports: [],
    };

    const addRes = await fetch(`${base}/api/toilets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toilet, profile }),
    });
    assert.equal(addRes.status, 201);

    const review = {
      id: 'rev-1',
      toiletId: toilet.id,
      authorId: profile.id,
      authorName: profile.name,
      authorLevel: 'Newcomer',
      visitedVerified: true,
      rating: 5,
      createdAt: new Date().toISOString(),
      tags: ['Clean'],
      text: 'Very clean',
      helpfulCount: 0,
      flagged: false,
    };
    const events = [
      {
        id: 'ev-1',
        userId: profile.id,
        type: 'toilet_added',
        points: 30,
        toiletId: toilet.id,
        toiletName: toilet.name,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'ev-2',
        userId: profile.id,
        type: 'rating_submitted',
        points: 10,
        toiletId: toilet.id,
        toiletName: toilet.name,
        createdAt: new Date().toISOString(),
      },
    ];

    const revRes = await fetch(`${base}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review, profile, events }),
    });
    assert.equal(revRes.status, 201);

    // 4. Verify organic data persisted & reflected on leaderboard
    const afterToilets = await (await fetch(`${base}/api/toilets`)).json();
    assert.equal(afterToilets.toilets.length, 1);
    assert.equal(afterToilets.toilets[0].name, 'Station North Restroom');

    const afterLb = await (await fetch(`${base}/api/leaderboard?period=weekly`)).json();
    assert.equal(afterLb.entries.length, 1);
    assert.equal(afterLb.entries[0].name, 'Sam');
    assert.equal(afterLb.entries[0].points, 40);
  } finally {
    child.kill();
    await new Promise((r) => setTimeout(r, 350));
    try {
      if (fs.existsSync(SERVER_DB)) {
        fs.unlinkSync(SERVER_DB);
      }
    } catch {
      // Ignore Windows file lock delay on temp db cleanup
    }
  }
});
