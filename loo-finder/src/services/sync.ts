import {
  LeaderboardEntry,
  LeaderboardPeriod,
  PointEvent,
  Review,
  StatusReport,
  Toilet,
  UserProfile,
} from '../types';

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function fetchJsonWithTimeout<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`Sync server HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

export async function syncCommunityToilets(
  serverUrl: string
): Promise<Toilet[]> {
  const base = normalizeBaseUrl(serverUrl);
  if (!base) return [];
  const data = await fetchJsonWithTimeout<{ toilets: Toilet[] }>(
    `${base}/api/toilets`
  );
  return data.toilets || [];
}

export async function pushToiletToServer(
  serverUrl: string,
  toilet: Toilet,
  profile: UserProfile
): Promise<void> {
  const base = normalizeBaseUrl(serverUrl);
  if (!base) return;
  await fetchJsonWithTimeout(`${base}/api/toilets`, {
    method: 'POST',
    body: JSON.stringify({ toilet, profile }),
  });
}

export async function pushReviewToServer(
  serverUrl: string,
  review: Review,
  profile: UserProfile,
  events: PointEvent[]
): Promise<void> {
  const base = normalizeBaseUrl(serverUrl);
  if (!base) return;
  await fetchJsonWithTimeout(`${base}/api/reviews`, {
    method: 'POST',
    body: JSON.stringify({ review, profile, events }),
  });
}

export async function pushReportToServer(
  serverUrl: string,
  report: StatusReport,
  profile: UserProfile,
  events: PointEvent[]
): Promise<void> {
  const base = normalizeBaseUrl(serverUrl);
  if (!base) return;
  await fetchJsonWithTimeout(`${base}/api/reports`, {
    method: 'POST',
    body: JSON.stringify({ report, profile, events }),
  });
}

export async function fetchLeaderboardFromServer(
  serverUrl: string,
  period: LeaderboardPeriod
): Promise<LeaderboardEntry[]> {
  const base = normalizeBaseUrl(serverUrl);
  if (!base) return [];
  const data = await fetchJsonWithTimeout<{ entries: LeaderboardEntry[] }>(
    `${base}/api/leaderboard?period=${encodeURIComponent(period)}`
  );
  return data.entries || [];
}
