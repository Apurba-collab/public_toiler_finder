import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import {
  COLORS,
  CONTRIBUTOR_TIERS,
  FONTS,
  POINTS_RULES,
} from '../theme/tokens';
import { LeaderboardEntry } from '../types';
import { formatRelativeTime } from '../utils/geo';

/* ============================================================================
 * 1. POINTS & LEVELS INFO MODAL
 * ========================================================================= */
export const PointsInfoModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const { theme, userStats } = useApp();
  const insets = useSafeAreaInsets();

  const rules = [
    {
      emoji: '➕',
      title: 'Add a new verified toilet',
      sub: 'Pin location & details',
      pts: `+${POINTS_RULES.toilet_added} pts`,
    },
    {
      emoji: '📸',
      title: 'Upload a clear photo',
      sub: 'Helps others check cleanliness',
      pts: `+${POINTS_RULES.photo_uploaded} pts`,
    },
    {
      emoji: '⭐',
      title: 'Rate a toilet after visiting',
      sub: '1 per toilet per day',
      pts: `+${POINTS_RULES.rating_submitted} pts`,
    },
    {
      emoji: '🚨',
      title: 'Report closed or dirty loo',
      sub: 'Saves others a wasted trip',
      pts: `+${POINTS_RULES.issue_reported} pts`,
    },
    {
      emoji: '👍',
      title: 'Review marked helpful',
      sub: 'Community recognition',
      pts: `+${POINTS_RULES.review_helpful} pts`,
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              paddingBottom: Math.max(20, insets.bottom + 10),
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>
              How Points & Levels Work
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={{ color: theme.textMuted }}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{ gap: 8, marginBottom: 18 }}>
              {rules.map((r) => (
                <View
                  key={r.title}
                  style={[styles.ruleRow, { backgroundColor: theme.cardMuted }]}
                >
                  <View style={styles.ruleLeft}>
                    <Text style={{ fontSize: 20 }}>{r.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.ruleTitle, { color: theme.text }]}>
                        {r.title}
                      </Text>
                      <Text style={[styles.ruleSub, { color: theme.textMuted }]}>
                        {r.sub}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.ptsBadge}>
                    <Text style={styles.ptsBadgeText}>{r.pts}</Text>
                  </View>
                </View>
              ))}
            </View>

            <Text style={[styles.tiersTitle, { color: theme.text }]}>
              Contributor Tiers
            </Text>
            <View style={styles.tiersGrid}>
              {CONTRIBUTOR_TIERS.map((tier) => {
                const isCurrent = userStats.tier.current.name === tier.name;
                return (
                  <View
                    key={tier.name}
                    style={[
                      styles.tierBox,
                      {
                        backgroundColor: isCurrent
                          ? 'rgba(14,165,164,0.14)'
                          : theme.cardMuted,
                        borderColor: isCurrent ? COLORS.brand : 'transparent',
                        borderWidth: isCurrent ? 1 : 0,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>{tier.icon}</Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.tierName,
                        { color: isCurrent ? COLORS.brand : theme.text },
                      ]}
                    >
                      {tier.name}
                    </Text>
                    <Text
                      style={[
                        styles.tierPts,
                        {
                          color: isCurrent ? COLORS.brand : theme.textMuted,
                        },
                      ]}
                    >
                      {tier.minPoints} pts
                    </Text>
                  </View>
                );
              })}
            </View>

            <TouchableOpacity onPress={onClose} style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Got it</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

/* ============================================================================
 * 2. PUBLIC CONTRIBUTOR PROFILE MODAL
 * ========================================================================= */
export const PublicProfileModal: React.FC<{
  entry: LeaderboardEntry | null;
  visible: boolean;
  onClose: () => void;
}> = ({ entry, visible, onClose }) => {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();
  if (!entry) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              paddingBottom: Math.max(20, insets.bottom + 10),
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.eyebrow, { color: theme.textMuted }]}>
              CONTRIBUTOR PROFILE
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={{ color: theme.textMuted }}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.profileTop}>
              <View style={styles.bigAvatar}>
                <Text style={styles.bigAvatarText}>{entry.avatarInitials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.profileName, { color: theme.text }]}>
                  {entry.name}
                </Text>
                <Text style={[styles.profileHandle, { color: theme.textMuted }]}>
                  {entry.handle} •{' '}
                  <Text style={{ color: COLORS.brand, fontFamily: FONTS.sansBold }}>
                    {entry.level}
                  </Text>
                </Text>
                <View style={styles.badgeRow}>
                  {entry.badges.map((b, i) => (
                    <View
                      key={`${b}-${i}`}
                      style={[
                        styles.miniBadge,
                        { backgroundColor: theme.cardMuted },
                      ]}
                    >
                      <Text style={{ fontSize: 15 }}>{b}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.stat3Grid}>
              <View
                style={[styles.stat3Box, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.stat3Num, { color: COLORS.brand }]}>
                  {entry.points.toLocaleString()}
                </Text>
                <Text style={[styles.stat3Label, { color: theme.textMuted }]}>
                  Points
                </Text>
              </View>
              <View
                style={[styles.stat3Box, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.stat3Num, { color: theme.text }]}>
                  {entry.ratings}
                </Text>
                <Text style={[styles.stat3Label, { color: theme.textMuted }]}>
                  Ratings
                </Text>
              </View>
              <View
                style={[styles.stat3Box, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.stat3Num, { color: theme.text }]}>
                  {entry.toiletsAdded}
                </Text>
                <Text style={[styles.stat3Label, { color: theme.textMuted }]}>
                  Loos Added
                </Text>
              </View>
            </View>

            <Text style={[styles.eyebrow, { color: theme.textMuted, marginBottom: 8 }]}>
              RECENT VERIFIED CONTRIBUTIONS
            </Text>
            {entry.recentActions && entry.recentActions.length > 0 ? (
              <View style={{ gap: 8, marginBottom: 16 }}>
                {entry.recentActions.map((act, idx) => (
                  <View
                    key={`${act.label}-${idx}`}
                    style={[
                      styles.actionRow,
                      { backgroundColor: theme.cardMuted },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.actionLabel, { color: theme.text }]}>
                        {act.label}
                      </Text>
                      <Text style={[styles.actionDate, { color: theme.textMuted }]}>
                        {formatRelativeTime(act.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.actionPts}>+{act.points} pts</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text
                style={[
                  styles.noActionsText,
                  { color: theme.textMuted, marginBottom: 16 },
                ]}
              >
                No contributions recorded yet — rate or add a restroom to get started!
              </Text>
            )}

            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor:
                    theme.mode === 'dark' ? '#1E293B' : COLORS.navy,
                },
              ]}
            >
              <Text style={styles.primaryBtnText}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

/* ============================================================================
 * 3. ONBOARDING + LOCATION PERMISSION MODAL
 * ========================================================================= */
const SLIDES = [
  {
    emoji: '⚡',
    title: 'Find a clean loo in seconds',
    desc: 'When nature calls urgently, skip the guesswork. One tap routes you straight to the nearest open public restroom from live OpenStreetMap data.',
    isPermission: false,
  },
  {
    emoji: '✨',
    title: 'Real cleanliness & access info',
    desc: 'See live status, wheelchair access, baby changing tables, and organic ratings contributed by people who actually visited.',
    isPermission: false,
  },
  {
    emoji: '🏆',
    title: 'Rate visits & grow the map',
    desc: 'Earn points every time you rate a toilet, add an unmapped spot, upload photos, and help your city stay clean.',
    isPermission: false,
  },
  {
    emoji: '📍',
    title: 'Allow location for instant routing',
    desc: 'We only use your location to calculate walking times to nearby toilets and verify check-in ratings. Never sold.',
    isPermission: true,
  },
];

export const OnboardingModal: React.FC = () => {
  const {
    theme,
    profile,
    showOnboarding,
    setShowOnboarding,
    updateProfile,
    requestGpsLocation,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState(
    profile.name === 'Explorer' ? '' : profile.name
  );

  if (!showOnboarding) return null;

  const slide = SLIDES[step];

  const finishOnboarding = (withGps: boolean) => {
    const cleanName = displayName.trim();
    if (cleanName) {
      updateProfile({
        name: cleanName,
        handle: `@${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        onboardingCompleted: true,
      });
    } else {
      updateProfile({ onboardingCompleted: true });
    }
    setShowOnboarding(false);
    setStep(0);
    if (withGps) {
      requestGpsLocation(false).then((coords) => {
        if (coords) {
          showToast('Location enabled! Loading nearby restrooms', '📍');
        }
      });
    }
  };

  return (
    <Modal visible={showOnboarding} animationType="fade">
      <View
        style={[
          styles.onboardContainer,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(20, insets.top + 12),
            paddingBottom: Math.max(20, insets.bottom + 12),
          },
        ]}
      >
        <View style={styles.onboardTop}>
          <View style={styles.dotsRow}>
            {SLIDES.map((_, idx) => (
              <View
                key={idx}
                style={[
                  styles.stepDot,
                  {
                    width: idx === step ? 28 : 8,
                    backgroundColor:
                      idx === step
                        ? COLORS.brand
                        : theme.mode === 'dark'
                        ? '#1E293B'
                        : '#E2E8F0',
                  },
                ]}
              />
            ))}
          </View>
          <TouchableOpacity onPress={() => finishOnboarding(false)}>
            <Text style={[styles.skipText, { color: theme.textMuted }]}>
              Skip
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.onboardCenter}>
          <View style={styles.onboardIconBox}>
            <Text style={{ fontSize: 48 }}>{slide.emoji}</Text>
          </View>
          <Text style={[styles.onboardTitle, { color: theme.text }]}>
            {slide.title}
          </Text>
          <Text style={[styles.onboardDesc, { color: theme.textMuted }]}>
            {slide.desc}
          </Text>

          {step === 2 && (
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your contributor name (optional)"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.nameInput,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
            />
          )}
        </View>

        <View style={{ gap: 10 }}>
          {slide.isPermission ? (
            <>
              <TouchableOpacity
                onPress={() => finishOnboarding(true)}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>Enable Location Access</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => finishOnboarding(false)}
                style={styles.secondaryTextBtn}
              >
                <Text
                  style={[styles.secondaryText, { color: theme.textMuted }]}
                >
                  Search a city or address manually instead
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              onPress={() => setStep((s) => s + 1)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    maxHeight: '86%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleRow: {
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  ruleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ruleTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  ruleSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  ptsBadge: {
    backgroundColor: 'rgba(14,165,164,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  ptsBadgeText: {
    color: COLORS.brand,
    fontFamily: FONTS.displayBold,
    fontSize: 12,
  },
  tiersTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
    marginBottom: 10,
  },
  tiersGrid: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 18,
  },
  tierBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  tierName: {
    fontFamily: FONTS.sansBold,
    fontSize: 9,
    marginTop: 2,
  },
  tierPts: {
    fontFamily: FONTS.sansRegular,
    fontSize: 9,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  eyebrow: {
    fontFamily: FONTS.sansBold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  bigAvatar: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 22,
  },
  profileName: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  profileHandle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  miniBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stat3Grid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  stat3Box: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  stat3Num: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  stat3Label: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
  actionRow: {
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  actionLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  actionDate: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
    marginTop: 2,
  },
  actionPts: {
    color: COLORS.open,
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  noActionsText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  onboardContainer: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  onboardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stepDot: {
    height: 6,
    borderRadius: 3,
  },
  skipText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  onboardCenter: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  onboardIconBox: {
    width: 112,
    height: 112,
    borderRadius: 32,
    backgroundColor: 'rgba(14,165,164,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  onboardTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 24,
    textAlign: 'center',
    marginBottom: 12,
  },
  onboardDesc: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  nameInput: {
    width: '100%',
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    marginTop: 20,
    textAlign: 'center',
  },
  secondaryTextBtn: {
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
});
