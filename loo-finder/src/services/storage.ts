import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActiveVisit,
  AppSettings,
  PointEvent,
  RecentVisitsMap,
  Review,
  StatusReport,
  Toilet,
  UserProfile,
} from '../types';

const KEYS = {
  PROFILE: 'loofinder.profile.v1',
  SETTINGS: 'loofinder.settings.v1',
  USER_TOILETS: 'loofinder.userToilets.v1',
  OVERLAYS: 'loofinder.toiletOverlays.v1',
  SAVED_IDS: 'loofinder.savedIds.v1',
  CACHED_OSM: 'loofinder.cachedOsm.v1',
  POINT_EVENTS: 'loofinder.pointEvents.v1',
  ACTIVE_VISIT: 'loofinder.activeVisit.v1',
  RECENT_VISITS: 'loofinder.recentVisits.v1',
};

export interface ToiletOverlay {
  reviews: Review[];
  photos: string[];
  reports: StatusReport[];
  overrideStatus?: Toilet['status'];
  overrideStatusText?: string;
  lastUpdatedAt?: string;
  confirmedInfoCount?: number;
}

export type ToiletOverlaysMap = Record<string, ToiletOverlay>;

export interface PersistedState {
  profile: UserProfile;
  settings: AppSettings;
  userToilets: Toilet[];
  overlays: ToiletOverlaysMap;
  savedIds: string[];
  cachedOsmToilets: Toilet[];
  pointEvents: PointEvent[];
  activeVisit: ActiveVisit | null;
  recentVisits: RecentVisitsMap;
}

function generateUserId(): string {
  return `user-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function createDefaultProfile(): UserProfile {
  return {
    id: generateUserId(),
    name: 'Explorer',
    handle: '@explorer',
    anonymousOnLeaderboard: false,
    joinedAt: new Date().toISOString(),
    onboardingCompleted: false,
  };
}

export function createDefaultSettings(): AppSettings {
  return {
    theme: 'light',
    distanceUnit: 'metric',
    syncServerUrl: '',
    offlineSimulated: false,
  };
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export async function loadPersistedState(): Promise<PersistedState> {
  const [
    profile,
    settings,
    userToilets,
    overlays,
    savedIds,
    cachedOsmToilets,
    pointEvents,
    activeVisit,
    recentVisits,
  ] = await Promise.all([
    readJson<UserProfile | null>(KEYS.PROFILE, null),
    readJson<AppSettings | null>(KEYS.SETTINGS, null),
    readJson<Toilet[]>(KEYS.USER_TOILETS, []),
    readJson<ToiletOverlaysMap>(KEYS.OVERLAYS, {}),
    readJson<string[]>(KEYS.SAVED_IDS, []),
    readJson<Toilet[]>(KEYS.CACHED_OSM, []),
    readJson<PointEvent[]>(KEYS.POINT_EVENTS, []),
    readJson<ActiveVisit | null>(KEYS.ACTIVE_VISIT, null),
    readJson<RecentVisitsMap>(KEYS.RECENT_VISITS, {}),
  ]);

  const resolvedProfile = profile ?? createDefaultProfile();
  if (!profile) {
    await writeJson(KEYS.PROFILE, resolvedProfile);
  }

  return {
    profile: resolvedProfile,
    settings: settings ?? createDefaultSettings(),
    userToilets,
    overlays,
    savedIds,
    cachedOsmToilets,
    pointEvents,
    activeVisit,
    recentVisits,
  };
}

export const saveProfile = (profile: UserProfile) =>
  writeJson(KEYS.PROFILE, profile);

export const saveSettings = (settings: AppSettings) =>
  writeJson(KEYS.SETTINGS, settings);

export const saveUserToilets = (toilets: Toilet[]) =>
  writeJson(KEYS.USER_TOILETS, toilets);

export const saveOverlays = (overlays: ToiletOverlaysMap) =>
  writeJson(KEYS.OVERLAYS, overlays);

export const saveSavedIds = (ids: string[]) => writeJson(KEYS.SAVED_IDS, ids);

export const saveCachedOsmToilets = (toilets: Toilet[]) =>
  writeJson(KEYS.CACHED_OSM, toilets);

export const savePointEvents = (events: PointEvent[]) =>
  writeJson(KEYS.POINT_EVENTS, events);

export const saveActiveVisit = (visit: ActiveVisit | null) =>
  writeJson(KEYS.ACTIVE_VISIT, visit);

export const saveRecentVisits = (visits: RecentVisitsMap) =>
  writeJson(KEYS.RECENT_VISITS, visits);

export async function clearAllOrganicData(): Promise<PersistedState> {
  await AsyncStorage.multiRemove(Object.values(KEYS));
  return loadPersistedState();
}
