export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type ToiletStatus = 'open' | 'caution' | 'closed';
export type PriceType = 'Free' | 'Paid' | 'Customers Only';
export type SpotCategory =
  | 'public_loo'
  | 'petrol_pump'
  | 'metro_rail'
  | 'mall_plaza';
export type FilterId =
  | 'open'
  | 'clean'
  | 'free'
  | 'paid'
  | 'indian'
  | 'western'
  | 'water'
  | 'women_safe'
  | 'accessible'
  | 'baby';

export interface Review {
  id: string;
  toiletId: string;
  authorId: string;
  authorName: string;
  authorLevel: string;
  visitedVerified: boolean;
  rating: number;
  cleanlinessRating?: number;
  suppliesRating?: number;
  safetyRating?: number;
  createdAt: string; // ISO timestamp
  tags: string[];
  text: string;
  photoUris?: string[];
  helpfulCount: number;
  upvotedByMe?: boolean;
  flagged: boolean;
}

export interface StatusReport {
  id: string;
  toiletId: string;
  reporterName: string;
  status: ToiletStatus;
  reason: string;
  photoUri?: string;
  createdAt: string;
}

export interface CleanlinessBreakdown {
  cleanliness: number;
  supplies: number;
  safety: number;
}

export interface Toilet {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  status: ToiletStatus;
  statusText: string;
  rating: number | null; // null when no organic ratings yet
  reviewCount: number;
  price: PriceType;
  verified: boolean;
  source: 'osm' | 'community';
  spotCategory?: SpotCategory;
  lastUpdatedAt: string; // ISO timestamp
  facilities: string[];
  cleanlinessBreakdown: CleanlinessBreakdown | null;
  photos: string[];
  reviews: Review[];
  reports: StatusReport[];
  addedBy?: string;
}

export interface ToiletWithDistance extends Toilet {
  distanceMeters: number | null;
  walkMins: number | null;
  saved: boolean;
}

export type PointActionType =
  | 'toilet_added'
  | 'photo_uploaded'
  | 'rating_submitted'
  | 'issue_reported'
  | 'review_helpful';

export interface PointEvent {
  id: string;
  userId: string;
  type: PointActionType;
  points: number;
  toiletId?: string;
  toiletName?: string;
  createdAt: string; // ISO timestamp
}

export interface UserProfile {
  id: string;
  name: string;
  handle: string;
  anonymousOnLeaderboard: boolean;
  joinedAt: string;
  onboardingCompleted: boolean;
}

export type DistanceUnit = 'metric' | 'imperial';
export type ThemeMode = 'light' | 'dark';

export interface AppSettings {
  theme: ThemeMode;
  distanceUnit: DistanceUnit;
  syncServerUrl: string;
  offlineSimulated: boolean;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  handle: string;
  avatarInitials: string;
  points: number;
  level: string;
  streak: number;
  toiletsAdded: number;
  ratings: number;
  photos: number;
  helpful: number;
  badges: string[];
  isCurrentUser: boolean;
  recentActions?: { label: string; points: number; createdAt: string }[];
}

export interface ActiveVisit {
  toiletId: string;
  toiletName: string;
  startedAt: string;
  arrived: boolean;
}

export type RecentVisitsMap = Record<string, string>;

export type LeaderboardPeriod = 'weekly' | 'monthly' | 'alltime';
export type LeaderboardScope = 'nearby' | 'city' | 'global';
export type MainTab = 'map' | 'list' | 'rank' | 'saved' | 'profile';
