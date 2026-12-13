import {
  CONTRIBUTOR_TIERS,
  GPS_VERIFY_RADIUS_METERS,
  VISIT_WINDOW_MINUTES,
  VISIT_WINDOW_MS,
  WEEKLY_CHALLENGE_TARGET,
} from '../theme/tokens';
import {
  Coordinates,
  LeaderboardEntry,
  LeaderboardPeriod,
  PointActionType,
  PointEvent,
  RecentVisitsMap,
  UserProfile,
} from '../types';
import { getDistanceMeters } from '../utils/geo';

export interface ContributorTier {
  name: string;
  minPoints: number;
  icon: string;
}

export function getTierForPoints(points: number) {
  let current: ContributorTier = CONTRIBUTOR_TIERS[0];
  let next: ContributorTier | null = CONTRIBUTOR_TIERS[1];

  for (let i = 0; i < CONTRIBUTOR_TIERS.length; i++) {
    if (points >= CONTRIBUTOR_TIERS[i].minPoints) {
      current = CONTRIBUTOR_TIERS[i];
      next = CONTRIBUTOR_TIERS[i + 1] ?? null;
    }
  }

  const progress = next
    ? Math.min(
        1,
        Math.max(
          0,
          (points - current.minPoints) / (next.minPoints - current.minPoints)
        )
      )
    : 1;

  return { current, next, progress };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function filterEventsByPeriod(
  events: PointEvent[],
  period: LeaderboardPeriod
): PointEvent[] {
  if (period === 'alltime') return events;
  const now = Date.now();
  const windowMs =
    period === 'weekly' ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  return events.filter((ev) => now - new Date(ev.createdAt).getTime() <= windowMs);
}

/**
 * Computes consecutive active days streak ending today or yesterday.
 */
export function computeActivityStreak(events: PointEvent[]): number {
  if (events.length === 0) return 0;
  const dayKeys = new Set(
    events.map((e) => new Date(e.createdAt).toISOString().slice(0, 10))
  );

  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const yesterday = new Date(today.getTime() - 86400000);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);

  let cursor: Date;
  if (dayKeys.has(todayKey)) {
    cursor = today;
  } else if (dayKeys.has(yesterdayKey)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (!dayKeys.has(key)) break;
    streak += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

export function computeUserStats(events: PointEvent[]) {
  const totalPoints = events.reduce((sum, e) => sum + e.points, 0);
  const countByType = (type: PointActionType) =>
    events.filter((e) => e.type === type).length;

  const added = countByType('toilet_added');
  const ratings = countByType('rating_submitted');
  const photos = countByType('photo_uploaded');
  const helpful = countByType('review_helpful');
  const reports = countByType('issue_reported');
  const streak = computeActivityStreak(events);

  const weeklyEvents = filterEventsByPeriod(events, 'weekly');
  const weeklyRatingsCount = weeklyEvents.filter(
    (e) => e.type === 'rating_submitted'
  ).length;
  const weeklyChallengeDone = Math.min(
    WEEKLY_CHALLENGE_TARGET,
    weeklyRatingsCount
  );

  const unlockedBadges: {
    id: string;
    name: string;
    icon: string;
    unlocked: boolean;
    requirement: string;
  }[] = [
    {
      id: 'newcomer',
      name: 'Newcomer',
      icon: '🌱',
      unlocked: true,
      requirement: 'Joined Loo Finder',
    },
    {
      id: 'first_spot',
      name: 'First Spot',
      icon: '📍',
      unlocked: added >= 1,
      requirement: 'Add 1 toilet',
    },
    {
      id: 'clean_scout',
      name: 'Clean Scout',
      icon: '✨',
      unlocked: weeklyRatingsCount >= WEEKLY_CHALLENGE_TARGET,
      requirement: '3 ratings in a week',
    },
    {
      id: 'scout',
      name: 'Scout',
      icon: '🧭',
      unlocked: totalPoints >= 250,
      requirement: '250 pts',
    },
    {
      id: 'guide',
      name: 'Guide',
      icon: '🗺️',
      unlocked: totalPoints >= 500,
      requirement: '500 pts',
    },
    {
      id: 'shutterbug',
      name: 'Shutterbug',
      icon: '📸',
      unlocked: photos >= 3,
      requirement: 'Upload 3 photos',
    },
    {
      id: 'local_hero',
      name: 'Local Hero',
      icon: '🦸',
      unlocked: totalPoints >= 1500,
      requirement: '1,500 pts',
    },
    {
      id: 'legend',
      name: 'Legend',
      icon: '👑',
      unlocked: totalPoints >= 5000,
      requirement: '5,000 pts',
    },
  ];

  return {
    totalPoints,
    added,
    ratings,
    photos,
    helpful,
    reports,
    streak,
    weeklyRatingsCount,
    weeklyChallengeDone,
    unlockedBadges,
    tier: getTierForPoints(totalPoints),
  };
}

/**
 * Anti-abuse rule: limits ratings to 1 per toilet per calendar day per user.
 */
export function hasRatedToiletToday(
  toiletId: string,
  events: PointEvent[]
): boolean {
  const todayKey = new Date().toISOString().slice(0, 10);
  return events.some(
    (e) =>
      e.type === 'rating_submitted' &&
      e.toiletId === toiletId &&
      e.createdAt.slice(0, 10) === todayKey
  );
}

/**
 * Checks whether user's GPS is within 50m verification radius of a toilet.
 */
export function isWithinVerificationRadius(
  userCoords: Coordinates | null,
  toiletCoords: Coordinates
): boolean {
  if (!userCoords) return false;
  return getDistanceMeters(userCoords, toiletCoords) <= GPS_VERIFY_RADIUS_METERS;
}

export interface RatingEligibility {
  allowed: boolean;
  reason?: string;
  currentlyNearby: boolean;
  visitedRecently: boolean;
  minutesRemaining?: number;
  distanceMeters: number | null;
}

/**
 * Removes proximity visit records older than the 30-minute visit window.
 */
export function pruneExpiredVisits(
  visits: RecentVisitsMap,
  nowMs = Date.now()
): RecentVisitsMap {
  const next: RecentVisitsMap = {};
  for (const [toiletId, iso] of Object.entries(visits)) {
    const visitedMs = Date.parse(iso);
    if (!Number.isNaN(visitedMs) && nowMs - visitedMs <= VISIT_WINDOW_MS) {
      next[toiletId] = iso;
    }
  }
  return next;
}

/**
 * Enforces that a user may rate/review a toilet ONLY if they are currently
 * within 50m of it OR visited/used it within the last 30 minutes (and haven't
 * already rated it today).
 */
export function checkRatingEligibility(params: {
  toiletId: string;
  toiletCoords: Coordinates;
  userCoords: Coordinates | null;
  recentVisits: RecentVisitsMap;
  pointEvents: PointEvent[];
  nowMs?: number;
}): RatingEligibility {
  const {
    toiletId,
    toiletCoords,
    userCoords,
    recentVisits,
    pointEvents,
    nowMs = Date.now(),
  } = params;

  const distanceMeters = userCoords
    ? getDistanceMeters(userCoords, toiletCoords)
    : null;
  const currentlyNearby =
    distanceMeters !== null && distanceMeters <= GPS_VERIFY_RADIUS_METERS;

  const lastVisitIso = recentVisits[toiletId];
  const lastVisitMs = lastVisitIso ? Date.parse(lastVisitIso) : NaN;
  const elapsedMs = Number.isNaN(lastVisitMs) ? Infinity : nowMs - lastVisitMs;
  const visitedRecently = elapsedMs >= 0 && elapsedMs <= VISIT_WINDOW_MS;
  const minutesRemaining = visitedRecently
    ? Math.max(1, Math.ceil((VISIT_WINDOW_MS - elapsedMs) / 60000))
    : undefined;

  if (hasRatedToiletToday(toiletId, pointEvents)) {
    return {
      allowed: false,
      reason:
        'Fair Play limit: you already rated this restroom today. Try again tomorrow!',
      currentlyNearby,
      visitedRecently,
      minutesRemaining,
      distanceMeters,
    };
  }

  if (currentlyNearby || visitedRecently) {
    return {
      allowed: true,
      currentlyNearby,
      visitedRecently,
      minutesRemaining,
      distanceMeters,
    };
  }

  if (!userCoords) {
    return {
      allowed: false,
      reason: `Enable GPS so we can verify you are within ${GPS_VERIFY_RADIUS_METERS}m of this restroom (or visited it in the last ${VISIT_WINDOW_MINUTES} minutes).`,
      currentlyNearby: false,
      visitedRecently: false,
      distanceMeters: null,
    };
  }

  if (lastVisitIso) {
    return {
      allowed: false,
      reason: `Your ${VISIT_WINDOW_MINUTES}-minute post-visit window expired. Move within ${GPS_VERIFY_RADIUS_METERS}m of this restroom to rate or review.`,
      currentlyNearby: false,
      visitedRecently: false,
      distanceMeters,
    };
  }

  return {
    allowed: false,
    reason: `You must be within ${GPS_VERIFY_RADIUS_METERS}m of this restroom (or have used it within the last ${VISIT_WINDOW_MINUTES} minutes) to rate or review.`,
    currentlyNearby: false,
    visitedRecently: false,
    distanceMeters,
  };
}

function actionLabel(ev: PointEvent): string {
  switch (ev.type) {
    case 'toilet_added':
      return `Added ${ev.toiletName || 'a new restroom'}`;
    case 'photo_uploaded':
      return `Uploaded photo for ${ev.toiletName || 'a restroom'}`;
    case 'rating_submitted':
      return `Rated ${ev.toiletName || 'a restroom'}`;
    case 'issue_reported':
      return `Reported status for ${ev.toiletName || 'a restroom'}`;
    case 'review_helpful':
      return 'Helpful community review vote';
  }
}

/**
 * Builds an organic LeaderboardEntry for the current user from their real events.
 */
export function buildCurrentUserLeaderboardEntry(
  profile: UserProfile,
  events: PointEvent[],
  period: LeaderboardPeriod
): LeaderboardEntry {
  const allStats = computeUserStats(events);
  const periodEvents = filterEventsByPeriod(events, period);
  const periodPoints = periodEvents.reduce((sum, e) => sum + e.points, 0);

  return {
    userId: profile.id,
    name: profile.anonymousOnLeaderboard ? 'Anonymous Scout' : profile.name,
    handle: profile.anonymousOnLeaderboard ? '@anonymous' : profile.handle,
    avatarInitials: profile.anonymousOnLeaderboard
      ? 'AS'
      : getInitials(profile.name),
    points: periodPoints,
    level: allStats.tier.current.name,
    streak: allStats.streak,
    toiletsAdded: allStats.added,
    ratings: allStats.ratings,
    photos: allStats.photos,
    helpful: allStats.helpful,
    badges: allStats.unlockedBadges.filter((b) => b.unlocked).map((b) => b.icon),
    isCurrentUser: true,
    recentActions: events.slice(0, 5).map((ev) => ({
      label: actionLabel(ev),
      points: ev.points,
      createdAt: ev.createdAt,
    })),
  };
}
