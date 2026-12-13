import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import {
  buildCurrentUserLeaderboardEntry,
  checkRatingEligibility,
  computeUserStats,
  isWithinVerificationRadius,
  pruneExpiredVisits,
  RatingEligibility,
} from '../services/gamification';
import { fetchNearbyOsmToilets, PlaceSearchResult, searchPlacesNominatim } from '../services/osm';
import {
  clearAllOrganicData,
  createDefaultProfile,
  createDefaultSettings,
  loadPersistedState,
  saveActiveVisit,
  saveCachedOsmToilets,
  saveOverlays,
  savePointEvents,
  saveProfile,
  saveRecentVisits,
  saveSavedIds,
  saveSettings,
  saveUserToilets,
  ToiletOverlaysMap,
} from '../services/storage';
import {
  fetchLeaderboardFromServer,
  pushReportToServer,
  pushReviewToServer,
  pushToiletToServer,
  syncCommunityToilets,
} from '../services/sync';
import { DARK_THEME, LIGHT_THEME, POINTS_RULES, AppTheme } from '../theme/tokens';
import {
  ActiveVisit,
  AppSettings,
  CleanlinessBreakdown,
  Coordinates,
  FilterId,
  LeaderboardEntry,
  LeaderboardPeriod,
  PointActionType,
  PointEvent,
  PriceType,
  RecentVisitsMap,
  Review,
  StatusReport,
  Toilet,
  ToiletStatus,
  ToiletWithDistance,
  UserProfile,
} from '../types';
import { getDistanceMeters, getWalkMinutes } from '../utils/geo';

export interface ToastState {
  message: string;
  icon: string;
}

export interface NewToiletInput {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  price: PriceType;
  facilities: string[];
  initialRating: number;
  photoUris: string[];
}

export interface SubmitRatingInput {
  toiletId: string;
  stars: number;
  cleanlinessRating: number;
  suppliesRating: number;
  safetyRating: number;
  tags: string[];
  text: string;
  photoUris: string[];
  infoConfirmed: boolean;
}

export interface SubmitReportInput {
  toiletId: string;
  status: ToiletStatus;
  reason: string;
  photoUri?: string;
}

interface AppContextValue {
  ready: boolean;
  theme: AppTheme;
  profile: UserProfile;
  settings: AppSettings;
  userLocation: Coordinates | null;
  mapCenter: Coordinates | null;
  locationStatus: 'idle' | 'requesting' | 'granted' | 'denied';
  isFetchingToilets: boolean;
  fetchError: string | null;
  isOffline: boolean;
  toilets: ToiletWithDistance[];
  filteredToilets: ToiletWithDistance[];
  savedToilets: ToiletWithDistance[];
  activeFilters: FilterId[];
  searchQuery: string;
  placeResults: PlaceSearchResult[];
  isSearchingPlaces: boolean;
  selectedToiletId: string | null;
  activeVisit: ActiveVisit | null;
  recentVisits: RecentVisitsMap;
  pointEvents: PointEvent[];
  userStats: ReturnType<typeof computeUserStats>;
  toast: ToastState | null;
  showOnboarding: boolean;
  setShowOnboarding: (show: boolean) => void;
  showToast: (message: string, icon?: string) => void;
  requestGpsLocation: (silent?: boolean) => Promise<Coordinates | null>;
  updateLiveLocation: (coords: Coordinates) => void;
  getRatingEligibility: (toiletId: string) => RatingEligibility;
  refreshNearbyToilets: (coords?: Coordinates) => Promise<void>;
  jumpToPlace: (place: PlaceSearchResult) => Promise<void>;
  setSelectedToiletId: (id: string | null) => void;
  toggleFilter: (filter: FilterId) => void;
  resetFilters: () => void;
  setSearchQuery: (q: string) => void;
  toggleSaveToilet: (toiletId: string) => void;
  addNewToilet: (input: NewToiletInput) => Promise<{ pointsEarned: number; toilet: Toilet }>;
  submitToiletRating: (
    input: SubmitRatingInput
  ) => Promise<{ ok: boolean; pointsEarned: number; reason?: string }>;
  submitStatusReport: (input: SubmitReportInput) => Promise<number>;
  upvoteReview: (toiletId: string, reviewId: string) => void;
  flagReview: (toiletId: string, reviewId: string) => void;
  startVisitNavigation: (toilet: ToiletWithDistance) => void;
  dismissActiveVisit: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleTheme: () => void;
  getLeaderboard: (period: LeaderboardPeriod) => LeaderboardEntry[];
  refreshLeaderboardFromServer: (period: LeaderboardPeriod) => Promise<void>;
  resetAllLocalData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function safeHaptic(style: 'light' | 'medium' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (style === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (style === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics optional
  }
}

function computeRatingsFromReviews(reviews: Review[]): {
  rating: number | null;
  reviewCount: number;
  breakdown: CleanlinessBreakdown | null;
} {
  const visible = reviews.filter((r) => !r.flagged);
  if (visible.length === 0) {
    return { rating: null, reviewCount: 0, breakdown: null };
  }
  const avg = (vals: number[]) =>
    Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));

  const overall = avg(visible.map((r) => r.rating));
  const cleanliness = avg(visible.map((r) => r.cleanlinessRating ?? r.rating));
  const supplies = avg(visible.map((r) => r.suppliesRating ?? r.rating));
  const safety = avg(visible.map((r) => r.safetyRating ?? r.rating));

  return {
    rating: overall,
    reviewCount: visible.length,
    breakdown: { cleanliness, supplies, safety },
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(createDefaultProfile);
  const [settings, setSettings] = useState<AppSettings>(createDefaultSettings);
  const [userToilets, setUserToilets] = useState<Toilet[]>([]);
  const [syncedToilets, setSyncedToilets] = useState<Toilet[]>([]);
  const [osmToilets, setOsmToilets] = useState<Toilet[]>([]);
  const [cachedOsmToilets, setCachedOsmToilets] = useState<Toilet[]>([]);
  const [overlays, setOverlays] = useState<ToiletOverlaysMap>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [pointEvents, setPointEvents] = useState<PointEvent[]>([]);
  const [activeVisit, setActiveVisit] = useState<ActiveVisit | null>(null);
  const [recentVisits, setRecentVisits] = useState<RecentVisitsMap>({});
  const [remoteLeaderboard, setRemoteLeaderboard] = useState<
    Record<LeaderboardPeriod, LeaderboardEntry[]>
  >({
    weekly: [],
    monthly: [],
    alltime: [],
  });

  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [mapCenter, setMapCenter] = useState<Coordinates | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    'idle' | 'requesting' | 'granted' | 'denied'
  >('idle');

  const [isFetchingToilets, setIsFetchingToilets] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [networkOffline, setNetworkOffline] = useState(false);

  const [activeFilters, setActiveFilters] = useState<FilterId[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [selectedToiletId, setSelectedToiletId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const showToast = useCallback((message: string, icon = '✅') => {
    setToast({ message, icon });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const isOffline = settings.offlineSimulated || networkOffline;

  const refreshNearbyToilets = useCallback(
    async (targetCoords?: Coordinates) => {
      const coords = targetCoords ?? mapCenter ?? userLocation;
      if (!coords) return;

      if (settings.offlineSimulated) {
        setFetchError(null);
        return;
      }

      setIsFetchingToilets(true);
      setFetchError(null);
      try {
        const fetched = await fetchNearbyOsmToilets(coords, 5000);
        setOsmToilets(fetched);
        setNetworkOffline(false);

        // Merge into offline cache (keep most recent 120 unique toilets)
        setCachedOsmToilets((prev) => {
          const map = new Map<string, Toilet>();
          fetched.forEach((t) => map.set(t.id, t));
          prev.forEach((t) => {
            if (!map.has(t.id)) map.set(t.id, t);
          });
          const merged = Array.from(map.values()).slice(0, 120);
          saveCachedOsmToilets(merged);
          return merged;
        });

        if (settings.syncServerUrl.trim()) {
          try {
            const remote = await syncCommunityToilets(settings.syncServerUrl);
            setSyncedToilets(remote);
          } catch {
            // Optional sync server unreachable; keep local-first
          }
        }
      } catch (err) {
        setNetworkOffline(true);
        setFetchError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch OpenStreetMap toilets'
        );
      } finally {
        setIsFetchingToilets(false);
      }
    },
    [mapCenter, userLocation, settings.offlineSimulated, settings.syncServerUrl]
  );

  const requestGpsLocation = useCallback(
    async (silent = false): Promise<Coordinates | null> => {
      setLocationStatus('requesting');
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          setLocationStatus('denied');
          if (!silent) {
            showToast(
              'Location denied — search a city or address to explore',
              '📍'
            );
          }
          return null;
        }
        setLocationStatus('granted');
        let coords: Coordinates | null = null;
        try {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
        } catch {
          const last = await Location.getLastKnownPositionAsync();
          if (last) {
            coords = {
              latitude: last.coords.latitude,
              longitude: last.coords.longitude,
            };
          }
        }
        if (!coords) {
          throw new Error('GPS unavailable');
        }
        setUserLocation(coords);
        setMapCenter(coords);
        await refreshNearbyToilets(coords);
        return coords;
      } catch {
        setLocationStatus('denied');
        if (!silent) {
          showToast('Could not acquire GPS fix — try searching a place', '📍');
        }
        return null;
      }
    },
    [refreshNearbyToilets, showToast]
  );

  // Hydrate persisted organic state on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      const persisted = await loadPersistedState();
      if (!mounted) return;
      setProfile(persisted.profile);
      setSettings(persisted.settings);
      setUserToilets(persisted.userToilets);
      setOverlays(persisted.overlays);
      setSavedIds(persisted.savedIds);
      setCachedOsmToilets(persisted.cachedOsmToilets);
      setPointEvents(persisted.pointEvents);
      setActiveVisit(persisted.activeVisit);
      const prunedVisits = pruneExpiredVisits(persisted.recentVisits);
      setRecentVisits(prunedVisits);
      saveRecentVisits(prunedVisits);
      setShowOnboarding(!persisted.profile.onboardingCompleted);
      setReady(true);

      // If user already granted location permission previously, acquire GPS immediately
      try {
        const existingPerm = await Location.getForegroundPermissionsAsync();
        if (existingPerm.status === 'granted') {
          await requestGpsLocation(true);
        } else if (persisted.userToilets.length > 0) {
          const first = persisted.userToilets[0];
          setMapCenter({ latitude: first.latitude, longitude: first.longitude });
        } else if (persisted.cachedOsmToilets.length > 0) {
          const first = persisted.cachedOsmToilets[0];
          setMapCenter({ latitude: first.latitude, longitude: first.longitude });
        }
      } catch {
        // Ignore on web or restricted environments
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced Nominatim place search when searchQuery changes
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3 || isOffline) {
      setPlaceResults([]);
      setIsSearchingPlaces(false);
      return;
    }
    setIsSearchingPlaces(true);
    const timer = setTimeout(async () => {
      const results = await searchPlacesNominatim(q);
      setPlaceResults(results);
      setIsSearchingPlaces(false);
    }, 450);
    return () => clearTimeout(timer);
  }, [searchQuery, isOffline]);

  const jumpToPlace = useCallback(
    async (place: PlaceSearchResult) => {
      const coords = { latitude: place.latitude, longitude: place.longitude };
      setMapCenter(coords);
      setSearchQuery('');
      setPlaceResults([]);
      showToast(`Exploring ${place.shortName}`, '🗺️');
      await refreshNearbyToilets(coords);
    },
    [refreshNearbyToilets, showToast]
  );

  // Combine OSM/Cached + Synced + User-added toilets + Organic Overlays
  const toilets: ToiletWithDistance[] = useMemo(() => {
    const basePool = isOffline
      ? cachedOsmToilets
      : osmToilets.length > 0
      ? osmToilets
      : cachedOsmToilets;

    const byId = new Map<string, Toilet>();
    basePool.forEach((t) => byId.set(t.id, t));
    syncedToilets.forEach((t) => byId.set(t.id, t));
    userToilets.forEach((t) => byId.set(t.id, t));

    const sortRefCoords = mapCenter ?? userLocation;
    const savedSet = new Set(savedIds);

    const list: ToiletWithDistance[] = Array.from(byId.values()).map((base) => {
      const overlay = overlays[base.id];
      const mergedReviews = overlay?.reviews
        ? [...overlay.reviews, ...base.reviews]
        : base.reviews;
      const mergedPhotos = overlay?.photos
        ? Array.from(new Set([...overlay.photos, ...base.photos]))
        : base.photos;
      const mergedReports = overlay?.reports
        ? [...overlay.reports, ...base.reports]
        : base.reports;

      const computed = computeRatingsFromReviews(mergedReviews);
      const distanceMeters = userLocation
        ? getDistanceMeters(userLocation, {
            latitude: base.latitude,
            longitude: base.longitude,
          })
        : null;

      return {
        ...base,
        status: overlay?.overrideStatus ?? base.status,
        statusText: overlay?.overrideStatusText ?? base.statusText,
        lastUpdatedAt: overlay?.lastUpdatedAt ?? base.lastUpdatedAt,
        reviews: mergedReviews,
        photos: mergedPhotos,
        reports: mergedReports,
        rating: computed.rating ?? base.rating,
        reviewCount: computed.reviewCount || base.reviewCount,
        cleanlinessBreakdown:
          computed.breakdown ?? base.cleanlinessBreakdown,
        verified:
          base.verified ||
          (overlay?.confirmedInfoCount ?? 0) > 0 ||
          mergedReviews.some((r) => r.visitedVerified),
        distanceMeters,
        walkMins: distanceMeters !== null ? getWalkMinutes(distanceMeters) : null,
        saved: savedSet.has(base.id),
      };
    });

    return list.sort((a, b) => {
      if (!sortRefCoords) return 0;
      const distA = getDistanceMeters(sortRefCoords, {
        latitude: a.latitude,
        longitude: a.longitude,
      });
      const distB = getDistanceMeters(sortRefCoords, {
        latitude: b.latitude,
        longitude: b.longitude,
      });
      return distA - distB;
    });
  }, [
    isOffline,
    cachedOsmToilets,
    osmToilets,
    syncedToilets,
    userToilets,
    overlays,
    userLocation,
    mapCenter,
    savedIds,
  ]);

  // Automatically record proximity visits whenever userLocation is within 50m of any toilet
  useEffect(() => {
    if (!ready || !userLocation || toilets.length === 0) return;
    const nearbyIds = toilets
      .filter((t) =>
        isWithinVerificationRadius(userLocation, {
          latitude: t.latitude,
          longitude: t.longitude,
        })
      )
      .map((t) => t.id);

    if (nearbyIds.length === 0) return;

    const nowIso = new Date().toISOString();
    setRecentVisits((prev) => {
      const pruned = pruneExpiredVisits(prev);
      const next = { ...pruned };
      nearbyIds.forEach((id) => {
        next[id] = nowIso;
      });
      saveRecentVisits(next);
      return next;
    });

    if (activeVisit && !activeVisit.arrived && nearbyIds.includes(activeVisit.toiletId)) {
      const updatedVisit = { ...activeVisit, arrived: true };
      setActiveVisit(updatedVisit);
      saveActiveVisit(updatedVisit);
    }
  }, [ready, userLocation, toilets, activeVisit]);

  const updateLiveLocation = useCallback((coords: Coordinates) => {
    setUserLocation(coords);
  }, []);

  const getRatingEligibility = useCallback(
    (toiletId: string): RatingEligibility => {
      const target = toilets.find((t) => t.id === toiletId);
      if (!target) {
        return {
          allowed: false,
          reason: 'Restroom not found',
          currentlyNearby: false,
          visitedRecently: false,
          distanceMeters: null,
        };
      }
      return checkRatingEligibility({
        toiletId,
        toiletCoords: { latitude: target.latitude, longitude: target.longitude },
        userCoords: userLocation,
        recentVisits,
        pointEvents,
      });
    },
    [toilets, userLocation, recentVisits, pointEvents]
  );

  const filteredToilets = useMemo(() => {
    let list = toilets;
    if (isOffline) {
      // Offline mode shows cached/saved toilets within reasonable distance or saved ones
      list = list.filter(
        (t) => t.saved || t.source === 'community' || cachedOsmToilets.some((c) => c.id === t.id)
      );
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const localMatches = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q) ||
          t.facilities.some((f) => f.toLowerCase().includes(q))
      );
      // If user is typing a city/place name (e.g. "Bandra") that yields Nominatim place suggestions,
      // keep nearby map pins visible until they select a place or if local toilets match.
      if (localMatches.length > 0 || placeResults.length === 0) {
        list = localMatches;
      }
    }

    activeFilters.forEach((f) => {
      if (f === 'open') list = list.filter((t) => t.status === 'open');
      if (f === 'clean')
        list = list.filter((t) => t.rating !== null && t.rating >= 4.0);
      if (f === 'free') list = list.filter((t) => t.price === 'Free');
      if (f === 'paid') list = list.filter((t) => t.price === 'Paid');
      if (f === 'indian')
        list = list.filter((t) =>
          t.facilities.some((x) => x.toLowerCase().includes('indian'))
        );
      if (f === 'western')
        list = list.filter((t) =>
          t.facilities.some((x) => x.toLowerCase().includes('western'))
        );
      if (f === 'water')
        list = list.filter((t) =>
          t.facilities.some(
            (x) =>
              x.toLowerCase().includes('water') ||
              x.toLowerCase().includes('jet')
          )
        );
      if (f === 'women_safe')
        list = list.filter((t) =>
          t.facilities.some((x) => x.toLowerCase().includes('women'))
        );
      if (f === 'accessible')
        list = list.filter((t) =>
          t.facilities.some((x) => x.toLowerCase().includes('wheelchair'))
        );
      if (f === 'baby')
        list = list.filter((t) =>
          t.facilities.some((x) => x.toLowerCase().includes('baby'))
        );
    });

    return list;
  }, [toilets, isOffline, cachedOsmToilets, searchQuery, placeResults.length, activeFilters]);

  const savedToilets = useMemo(
    () => toilets.filter((t) => t.saved),
    [toilets]
  );

  const toggleFilter = useCallback((filter: FilterId) => {
    safeHaptic('light');
    setActiveFilters((prev) =>
      prev.includes(filter)
        ? prev.filter((f) => f !== filter)
        : [...prev, filter]
    );
  }, []);

  const resetFilters = useCallback(() => {
    setActiveFilters([]);
    setSearchQuery('');
  }, []);

  const recordPointEvents = useCallback(
    (newEvents: Array<{ type: PointActionType; toiletId?: string; toiletName?: string }>) => {
      const now = new Date().toISOString();
      const created: PointEvent[] = newEvents.map((item, idx) => ({
        id: `pt-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        userId: profile.id,
        type: item.type,
        points: POINTS_RULES[item.type],
        toiletId: item.toiletId,
        toiletName: item.toiletName,
        createdAt: now,
      }));
      setPointEvents((prev) => {
        const next = [...created, ...prev];
        savePointEvents(next);
        return next;
      });
      return created;
    },
    [profile.id]
  );

  const toggleSaveToilet = useCallback(
    (toiletId: string) => {
      safeHaptic('light');
      setSavedIds((prev) => {
        const exists = prev.includes(toiletId);
        const next = exists
          ? prev.filter((id) => id !== toiletId)
          : [toiletId, ...prev];
        saveSavedIds(next);
        showToast(
          exists ? 'Removed from saved' : 'Saved for offline access',
          exists ? '🤍' : '❤️'
        );
        return next;
      });
    },
    [showToast]
  );

  const addNewToilet = useCallback(
    async (input: NewToiletInput) => {
      const now = new Date().toISOString();
      const id = `community-${Date.now().toString(36)}`;
      const initialReview: Review = {
        id: `rev-${Date.now().toString(36)}`,
        toiletId: id,
        authorId: profile.id,
        authorName: profile.name,
        authorLevel: computeUserStats(pointEvents).tier.current.name,
        visitedVerified: true,
        rating: input.initialRating,
        cleanlinessRating: input.initialRating,
        suppliesRating: input.initialRating,
        safetyRating: input.initialRating,
        createdAt: now,
        tags: input.initialRating >= 4 ? ['Clean'] : [],
        text: 'Initial community submission.',
        photoUris: input.photoUris,
        helpfulCount: 0,
        flagged: false,
      };

      const newToilet: Toilet = {
        id,
        name: input.name.trim(),
        address: input.address.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        status: 'open',
        statusText:
          input.price === 'Free'
            ? 'Open • Free Public'
            : `Open • ${input.price}`,
        rating: input.initialRating,
        reviewCount: 1,
        price: input.price,
        verified: input.photoUris.length > 0,
        source: 'community',
        lastUpdatedAt: now,
        facilities: input.facilities,
        cleanlinessBreakdown: {
          cleanliness: input.initialRating,
          supplies: input.initialRating,
          safety: input.initialRating,
        },
        photos: input.photoUris,
        reviews: [initialReview],
        reports: [],
        addedBy: profile.id,
      };

      setUserToilets((prev) => {
        const next = [newToilet, ...prev];
        saveUserToilets(next);
        return next;
      });

      const eventSpecs: Array<{
        type: PointActionType;
        toiletId: string;
        toiletName: string;
      }> = [
        { type: 'toilet_added', toiletId: id, toiletName: newToilet.name },
      ];
      if (input.photoUris.length > 0) {
        eventSpecs.push({
          type: 'photo_uploaded',
          toiletId: id,
          toiletName: newToilet.name,
        });
      }
      recordPointEvents(eventSpecs);

      const pointsEarned =
        POINTS_RULES.toilet_added +
        (input.photoUris.length > 0 ? POINTS_RULES.photo_uploaded : 0);

      safeHaptic('success');
      setSelectedToiletId(id);

      if (
        isWithinVerificationRadius(userLocation, {
          latitude: newToilet.latitude,
          longitude: newToilet.longitude,
        })
      ) {
        setRecentVisits((prev) => {
          const next = { ...pruneExpiredVisits(prev), [id]: now };
          saveRecentVisits(next);
          return next;
        });
      }

      if (settings.syncServerUrl.trim()) {
        pushToiletToServer(settings.syncServerUrl, newToilet, profile).catch(
          () => {}
        );
      }

      return { pointsEarned, toilet: newToilet };
    },
    [profile, pointEvents, recordPointEvents, settings.syncServerUrl, userLocation]
  );

  const submitToiletRating = useCallback(
    async (input: SubmitRatingInput) => {
      const target = toilets.find((t) => t.id === input.toiletId);
      if (!target) {
        return { ok: false, pointsEarned: 0, reason: 'Restroom not found' };
      }

      const eligibility = checkRatingEligibility({
        toiletId: input.toiletId,
        toiletCoords: { latitude: target.latitude, longitude: target.longitude },
        userCoords: userLocation,
        recentVisits,
        pointEvents,
      });

      if (!eligibility.allowed) {
        return {
          ok: false,
          pointsEarned: 0,
          reason:
            eligibility.reason ??
            'You must be within 50m or have visited within the last 30 minutes to rate.',
        };
      }

      const visitedVerified =
        eligibility.currentlyNearby || eligibility.visitedRecently;

      const now = new Date().toISOString();
      const review: Review = {
        id: `rev-${Date.now().toString(36)}`,
        toiletId: input.toiletId,
        authorId: profile.id,
        authorName: profile.anonymousOnLeaderboard
          ? 'Anonymous Scout'
          : profile.name,
        authorLevel: computeUserStats(pointEvents).tier.current.name,
        visitedVerified,
        rating: input.stars,
        cleanlinessRating: input.cleanlinessRating,
        suppliesRating: input.suppliesRating,
        safetyRating: input.safetyRating,
        createdAt: now,
        tags: input.tags,
        text: input.text.trim(),
        photoUris: input.photoUris,
        helpfulCount: 0,
        flagged: false,
      };

      setOverlays((prev) => {
        const existing = prev[input.toiletId] ?? {
          reviews: [],
          photos: [],
          reports: [],
        };
        const updated: ToiletOverlaysMap = {
          ...prev,
          [input.toiletId]: {
            ...existing,
            reviews: [review, ...existing.reviews],
            photos: [...input.photoUris, ...existing.photos],
            lastUpdatedAt: now,
            confirmedInfoCount:
              (existing.confirmedInfoCount ?? 0) + (input.infoConfirmed ? 1 : 0),
          },
        };
        saveOverlays(updated);
        return updated;
      });

      const eventSpecs: Array<{
        type: PointActionType;
        toiletId: string;
        toiletName: string;
      }> = [
        {
          type: 'rating_submitted',
          toiletId: input.toiletId,
          toiletName: target.name,
        },
      ];
      if (input.photoUris.length > 0) {
        eventSpecs.push({
          type: 'photo_uploaded',
          toiletId: input.toiletId,
          toiletName: target.name,
        });
      }
      const createdEvents = recordPointEvents(eventSpecs);

      if (activeVisit?.toiletId === input.toiletId) {
        setActiveVisit(null);
        saveActiveVisit(null);
      }

      const pointsEarned = createdEvents.reduce((s, e) => s + e.points, 0);
      safeHaptic('success');

      if (settings.syncServerUrl.trim()) {
        pushReviewToServer(
          settings.syncServerUrl,
          review,
          profile,
          createdEvents
        ).catch(() => {});
      }

      return { ok: true, pointsEarned };
    },
    [
      pointEvents,
      toilets,
      userLocation,
      recentVisits,
      activeVisit,
      profile,
      recordPointEvents,
      settings.syncServerUrl,
    ]
  );

  const submitStatusReport = useCallback(
    async (input: SubmitReportInput) => {
      const target = toilets.find((t) => t.id === input.toiletId);
      const now = new Date().toISOString();
      const report: StatusReport = {
        id: `rep-${Date.now().toString(36)}`,
        toiletId: input.toiletId,
        reporterName: profile.name,
        status: input.status,
        reason: input.reason,
        photoUri: input.photoUri,
        createdAt: now,
      };

      setOverlays((prev) => {
        const existing = prev[input.toiletId] ?? {
          reviews: [],
          photos: [],
          reports: [],
        };
        const updated: ToiletOverlaysMap = {
          ...prev,
          [input.toiletId]: {
            ...existing,
            reports: [report, ...existing.reports],
            photos: input.photoUri
              ? [input.photoUri, ...existing.photos]
              : existing.photos,
            overrideStatus: input.status,
            overrideStatusText: input.reason,
            lastUpdatedAt: now,
          },
        };
        saveOverlays(updated);
        return updated;
      });

      const createdEvents = recordPointEvents([
        {
          type: 'issue_reported',
          toiletId: input.toiletId,
          toiletName: target?.name,
        },
      ]);
      safeHaptic('medium');

      if (settings.syncServerUrl.trim()) {
        pushReportToServer(
          settings.syncServerUrl,
          report,
          profile,
          createdEvents
        ).catch(() => {});
      }

      return POINTS_RULES.issue_reported;
    },
    [toilets, profile, recordPointEvents, settings.syncServerUrl]
  );

  const upvoteReview = useCallback(
    (toiletId: string, reviewId: string) => {
      let didUpvote = false;
      setOverlays((prev) => {
        const existing = prev[toiletId];
        if (!existing) return prev;
        const nextReviews = existing.reviews.map((r) => {
          if (r.id === reviewId && !r.upvotedByMe) {
            didUpvote = true;
            return {
              ...r,
              upvotedByMe: true,
              helpfulCount: r.helpfulCount + 1,
            };
          }
          return r;
        });
        if (!didUpvote) return prev;
        const updated = {
          ...prev,
          [toiletId]: { ...existing, reviews: nextReviews },
        };
        saveOverlays(updated);
        return updated;
      });

      if (didUpvote) {
        safeHaptic('light');
        recordPointEvents([{ type: 'review_helpful', toiletId }]);
        showToast('Marked helpful! +5 pts', '👍');
      }
    },
    [recordPointEvents, showToast]
  );

  const flagReview = useCallback(
    (toiletId: string, reviewId: string) => {
      setOverlays((prev) => {
        const existing = prev[toiletId];
        if (!existing) return prev;
        const updated = {
          ...prev,
          [toiletId]: {
            ...existing,
            reviews: existing.reviews.map((r) =>
              r.id === reviewId ? { ...r, flagged: true } : r
            ),
          },
        };
        saveOverlays(updated);
        return updated;
      });
      showToast('Review flagged and placed Under Review', '🛡️');
    },
    [showToast]
  );

  const startVisitNavigation = useCallback((toilet: ToiletWithDistance) => {
    const visit: ActiveVisit = {
      toiletId: toilet.id,
      toiletName: toilet.name,
      startedAt: new Date().toISOString(),
      arrived: false,
    };
    setActiveVisit(visit);
    saveActiveVisit(visit);
  }, []);

  const dismissActiveVisit = useCallback(() => {
    setActiveVisit(null);
    saveActiveVisit(null);
  }, []);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    safeHaptic('light');
    setSettings((prev) => {
      const nextTheme: AppSettings['theme'] =
        prev.theme === 'light' ? 'dark' : 'light';
      const next: AppSettings = { ...prev, theme: nextTheme };
      saveSettings(next);
      showToast(
        nextTheme === 'dark' ? 'Dark mode enabled' : 'Light mode enabled',
        nextTheme === 'dark' ? '🌙' : '☀️'
      );
      return next;
    });
  }, [showToast]);

  const refreshLeaderboardFromServer = useCallback(
    async (period: LeaderboardPeriod) => {
      if (!settings.syncServerUrl.trim() || isOffline) return;
      try {
        const entries = await fetchLeaderboardFromServer(
          settings.syncServerUrl,
          period
        );
        setRemoteLeaderboard((prev) => ({ ...prev, [period]: entries }));
      } catch {
        // Keep local-only gracefully
      }
    },
    [settings.syncServerUrl, isOffline]
  );

  const getLeaderboard = useCallback(
    (period: LeaderboardPeriod): LeaderboardEntry[] => {
      const selfEntry = buildCurrentUserLeaderboardEntry(
        profile,
        pointEvents,
        period
      );
      const remote = remoteLeaderboard[period] || [];
      const mergedMap = new Map<string, LeaderboardEntry>();
      remote.forEach((entry) => mergedMap.set(entry.userId, entry));
      mergedMap.set(selfEntry.userId, selfEntry);

      return Array.from(mergedMap.values()).sort((a, b) => b.points - a.points);
    },
    [profile, pointEvents, remoteLeaderboard]
  );

  const resetAllLocalData = useCallback(async () => {
    const fresh = await clearAllOrganicData();
    setProfile(fresh.profile);
    setSettings(fresh.settings);
    setUserToilets([]);
    setOverlays({});
    setSavedIds([]);
    setCachedOsmToilets([]);
    setPointEvents([]);
    setActiveVisit(null);
    setRecentVisits({});
    setShowOnboarding(true);
    showToast('Local data cleared — starting fresh', '🧹');
  }, [showToast]);

  const userStats = useMemo(() => computeUserStats(pointEvents), [pointEvents]);
  const theme = settings.theme === 'dark' ? DARK_THEME : LIGHT_THEME;

  const value: AppContextValue = {
    ready,
    theme,
    profile,
    settings,
    userLocation,
    mapCenter,
    locationStatus,
    isFetchingToilets,
    fetchError,
    isOffline,
    toilets,
    filteredToilets,
    savedToilets,
    activeFilters,
    searchQuery,
    placeResults,
    isSearchingPlaces,
    selectedToiletId,
    activeVisit,
    recentVisits,
    pointEvents,
    userStats,
    toast,
    showOnboarding,
    setShowOnboarding,
    showToast,
    requestGpsLocation,
    updateLiveLocation,
    getRatingEligibility,
    refreshNearbyToilets,
    jumpToPlace,
    setSelectedToiletId,
    toggleFilter,
    resetFilters,
    setSearchQuery,
    toggleSaveToilet,
    addNewToilet,
    submitToiletRating,
    submitStatusReport,
    upvoteReview,
    flagReview,
    startVisitNavigation,
    dismissActiveVisit,
    updateProfile,
    updateSettings,
    toggleTheme,
    getLeaderboard,
    refreshLeaderboardFromServer,
    resetAllLocalData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
