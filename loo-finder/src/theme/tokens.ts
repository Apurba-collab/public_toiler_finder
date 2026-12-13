import { FilterId } from '../types';

export const COLORS = {
  brand: '#0EA5A4',
  brandDark: '#0B8786',
  brandLight: '#E6F7F7',
  brandDarkBg: '#0D2B2B',
  navy: '#0F172A',
  surface: '#F8FAFC',
  open: '#10B981',
  caution: '#F59E0B',
  closed: '#EF4444',
  blue: '#2563EB',
  amber: '#D97706',
};

export interface AppTheme {
  mode: 'light' | 'dark';
  background: string;
  card: string;
  cardMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  inputBg: string;
  navBg: string;
  mapBg: string;
  statusBannerBg: string;
}

export const LIGHT_THEME: AppTheme = {
  mode: 'light',
  background: '#F8FAFC',
  card: '#FFFFFF',
  cardMuted: '#F1F5F9',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E2E8F0',
  inputBg: '#F1F5F9',
  navBg: '#FFFFFF',
  mapBg: '#EBF1F5',
  statusBannerBg: '#FFFFFF',
};

export const DARK_THEME: AppTheme = {
  mode: 'dark',
  background: '#020617',
  card: '#0F172A',
  cardMuted: '#1E293B',
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  border: '#1E293B',
  inputBg: '#1E293B',
  navBg: '#0F172A',
  mapBg: '#131C2E',
  statusBannerBg: '#0F172A',
};

export const FONTS = {
  displaySemiBold: 'Poppins_600SemiBold',
  displayBold: 'Poppins_700Bold',
  displayExtraBold: 'Poppins_800ExtraBold',
  sansRegular: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
};

export const FILTERS: { id: FilterId; label: string; icon: string }[] = [
  { id: 'open', label: 'Open now', icon: '🟢' },
  { id: 'clean', label: 'Clean (4+★)', icon: '✨' },
  { id: 'free', label: 'Free', icon: '🆓' },
  { id: 'paid', label: 'Paid (₹)', icon: '💳' },
  { id: 'indian', label: 'Indian seat', icon: '🪷' },
  { id: 'western', label: 'Western', icon: '🚽' },
  { id: 'water', label: 'Water / Jet', icon: '💧' },
  { id: 'women_safe', label: 'Women-safe', icon: '🛡️' },
  { id: 'accessible', label: 'Wheelchair', icon: '♿' },
  { id: 'baby', label: 'Baby care', icon: '👶' },
];

export const QUICK_RATING_TAGS = [
  'Clean',
  'Water available',
  'Jet spray',
  'Safe for women',
  'Indian seat',
  'Western seat',
  'Smelly',
  'No water',
  'No soap',
  'Locked',
  'Long queue',
];

export const NEGATIVE_TAGS = new Set([
  'Smelly',
  'No water',
  'No soap',
  'Locked',
  'Long queue',
]);

export const FACILITY_OPTIONS = [
  'Indian seat (Squat)',
  'Western commode',
  'Water / Jet spray',
  'Women-safe & lit',
  'Wheelchair accessible',
  'Baby changing',
  'Pad disposal bin',
  'Open 24/7',
];

export const POINTS_RULES = {
  toilet_added: 30,
  photo_uploaded: 15,
  rating_submitted: 10,
  issue_reported: 10,
  review_helpful: 5,
} as const;

export const CONTRIBUTOR_TIERS = [
  { name: 'Newcomer', minPoints: 0, icon: '🌱' },
  { name: 'Scout', minPoints: 250, icon: '🧭' },
  { name: 'Guide', minPoints: 500, icon: '🗺️' },
  { name: 'Local Hero', minPoints: 1500, icon: '🦸' },
  { name: 'Legend', minPoints: 5000, icon: '👑' },
] as const;

export const WEEKLY_CHALLENGE_TARGET = 3;
export const GPS_VERIFY_RADIUS_METERS = 50;
export const VISIT_WINDOW_MINUTES = 30;
export const VISIT_WINDOW_MS = VISIT_WINDOW_MINUTES * 60 * 1000;
