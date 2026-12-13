import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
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
  FONTS,
  GPS_VERIFY_RADIUS_METERS,
  NEGATIVE_TAGS,
  QUICK_RATING_TAGS,
  WEEKLY_CHALLENGE_TARGET,
} from '../theme/tokens';
import { ToiletWithDistance } from '../types';
import { formatDistance } from '../utils/geo';

interface Props {
  toilet: ToiletWithDistance | null;
  visible: boolean;
  onClose: () => void;
}

const CONFETTI_COLORS = ['#0EA5A4', '#10B981', '#F59E0B', '#3B82F6', '#EC4899'];

export const RatingModal: React.FC<Props> = ({ toilet, visible, onClose }) => {
  const {
    theme,
    profile,
    settings,
    locationStatus,
    requestGpsLocation,
    getRatingEligibility,
    userStats,
    submitToiletRating,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [stars, setStars] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Clean',
    'Water available',
  ]);
  const [infoConfirmed, setInfoConfirmed] = useState(true);
  const [comment, setComment] = useState('');
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [submittedPoints, setSubmittedPoints] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const confettiAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setStars(5);
      setSelectedTags(['Clean', 'Water available']);
      setInfoConfirmed(true);
      setComment('');
      setPhotoUris([]);
      setSubmittedPoints(null);
      setErrorMsg(null);
      confettiAnim.setValue(0);
    }
  }, [visible, toilet?.id]);

  if (!toilet) return null;

  const eligibility = getRatingEligibility(toilet.id);
  const verificationLabel = eligibility.currentlyNearby
    ? `✓ Nearby Verified (within ${GPS_VERIFY_RADIUS_METERS}m)`
    : eligibility.visitedRecently
    ? `✓ Visited Recently (${eligibility.minutesRemaining} min left)`
    : '🔒 Visit Verification Required';

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handlePickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast('Photo library permission needed', '📷');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setPhotoUris((prev) => [...prev, res.assets[0].uri]);
        showToast('Photo attached (+15 bonus pts!)', '📸');
      }
    } catch {
      showToast('Could not open photo picker', '📷');
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    const hasSuppliesIssue =
      selectedTags.includes('No water') ||
      selectedTags.includes('No soap') ||
      selectedTags.includes('No toilet paper');

    const result = await submitToiletRating({
      toiletId: toilet.id,
      stars,
      cleanlinessRating: selectedTags.includes('Smelly')
        ? Math.max(1, stars - 1)
        : stars,
      suppliesRating: hasSuppliesIssue ? Math.max(1, stars - 2) : stars,
      safetyRating: selectedTags.includes('Locked')
        ? Math.max(1, stars - 1)
        : stars,
      tags: selectedTags,
      text: comment,
      photoUris,
      infoConfirmed,
    });

    if (!result.ok) {
      setErrorMsg(result.reason ?? 'Could not submit rating');
      return;
    }

    setSubmittedPoints(result.pointsEarned);
    Animated.timing(confettiAnim, {
      toValue: 1,
      duration: 1400,
      useNativeDriver: true,
    }).start();
  };

  const tier = userStats.tier;
  const progressPct = Math.round(tier.progress * 100);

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
              paddingBottom: Math.max(20, insets.bottom + 12),
            },
          ]}
        >
          {submittedPoints !== null ? (
            <View style={styles.successWrap}>
              {/* Animated Confetti */}
              {Array.from({ length: 18 }).map((_, idx) => {
                const leftPct = 8 + ((idx * 17) % 84);
                const translateY = confettiAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-10, 180 + (idx % 4) * 20],
                });
                const opacity = confettiAnim.interpolate({
                  inputRange: [0, 0.7, 1],
                  outputRange: [1, 1, 0],
                });
                return (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.confettiPiece,
                      {
                        left: `${leftPct}%`,
                        backgroundColor:
                          CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
                        transform: [{ translateY }],
                        opacity,
                      },
                    ]}
                  />
                );
              })}

              <View style={styles.trophyCircle}>
                <Text style={{ fontSize: 36 }}>🏆</Text>
              </View>

              <View style={styles.pointsPopPill}>
                <Text style={styles.pointsPopText}>
                  +{submittedPoints} Points Earned!
                </Text>
              </View>

              <Text style={[styles.successTitle, { color: theme.text }]}>
                Thank you, {profile.name}!
              </Text>
              <Text style={[styles.successSub, { color: theme.textMuted }]}>
                Your verified rating helps people nearby find a clean restroom.
              </Text>

              <View
                style={[
                  styles.nextBadgeBox,
                  {
                    backgroundColor: theme.cardMuted,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={styles.nextBadgeHeader}>
                  <Text style={[styles.nextBadgeTitle, { color: theme.text }]}>
                    {tier.next
                      ? `Next Tier: ${tier.next.name} ${tier.next.icon}`
                      : `Top Tier: ${tier.current.name} ${tier.current.icon}`}
                  </Text>
                  <Text style={styles.nextBadgePts}>
                    {userStats.totalPoints}
                    {tier.next ? ` / ${tier.next.minPoints}` : ''} pts
                  </Text>
                </View>
                <View
                  style={[
                    styles.track,
                    {
                      backgroundColor:
                        theme.mode === 'dark' ? '#334155' : '#CBD5E1',
                    },
                  ]}
                >
                  <View
                    style={[styles.fill, { width: `${progressPct}%` }]}
                  />
                </View>
                <Text style={[styles.challengeLine, { color: theme.textMuted }]}>
                  Weekly Challenge:{' '}
                  <Text style={{ fontFamily: FONTS.sansBold, color: theme.text }}>
                    {userStats.weeklyChallengeDone}/{WEEKLY_CHALLENGE_TARGET}{' '}
                    Ratings
                  </Text>
                </Text>
              </View>

              <TouchableOpacity onPress={onClose} style={styles.doneBtn}>
                <Text style={styles.doneBtnText}>Back to Map</Text>
              </TouchableOpacity>
            </View>
          ) : !eligibility.allowed ? (
            <View style={styles.lockedWrap}>
              <View style={styles.topRow}>
                <View style={styles.lockedPill}>
                  <Text style={styles.lockedPillText}>{verificationLabel}</Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: theme.cardMuted }]}
                >
                  <Text style={{ color: theme.textMuted, fontWeight: 'bold' }}>
                    ✕
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.lockedBody}>
                <View style={styles.lockedIconCircle}>
                  <Text style={{ fontSize: 34 }}>📍</Text>
                </View>
                <Text style={[styles.lockedTitle, { color: theme.text }]}>
                  Nearby or Recent Visit Needed
                </Text>
                <Text style={[styles.lockedReason, { color: theme.textMuted }]}>
                  {eligibility.reason}
                </Text>
                {eligibility.distanceMeters !== null && (
                  <View
                    style={[
                      styles.distanceTag,
                      { backgroundColor: theme.cardMuted },
                    ]}
                  >
                    <Text
                      style={[
                        styles.distanceTagText,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Current distance:{' '}
                      {formatDistance(
                        eligibility.distanceMeters,
                        settings.distanceUnit
                      )}{' '}
                      (need ≤ {GPS_VERIFY_RADIUS_METERS} m)
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => requestGpsLocation(false)}
                  style={styles.submitBtn}
                >
                  <Text style={styles.submitBtnText}>
                    {locationStatus === 'requesting'
                      ? 'Checking GPS Location...'
                      : 'Check My GPS Location'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onClose}
                  style={[
                    styles.closeOutlineBtn,
                    { backgroundColor: theme.cardMuted },
                  ]}
                >
                  <Text style={[styles.closeOutlineText, { color: theme.text }]}>
                    Close
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.topRow}>
                <View
                  style={[
                    styles.verifyPill,
                    {
                      backgroundColor: '#D1FAE5',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.verifyText,
                      { color: '#047857' },
                    ]}
                  >
                    {verificationLabel}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeBtn, { backgroundColor: theme.cardMuted }]}
                >
                  <Text style={{ color: theme.textMuted, fontWeight: 'bold' }}>
                    ✕
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.title, { color: theme.text }]}>
                How was it?
              </Text>
              <Text style={[styles.subTitle, { color: theme.textMuted }]}>
                {toilet.name} • Takes under 10 seconds
              </Text>

              {errorMsg && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              {/* 1-5 Stars */}
              <View
                style={[styles.starsBox, { backgroundColor: theme.cardMuted }]}
              >
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setStars(s)}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.starBtn,
                        {
                          color:
                            s <= stars
                              ? '#FBBF24'
                              : theme.mode === 'dark'
                              ? '#475569'
                              : '#CBD5E1',
                        },
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Quick Tags */}
              <Text style={[styles.sectionLabel, { color: theme.text }]}>
                Quick tags (optional)
              </Text>
              <View style={styles.tagsWrap}>
                {QUICK_RATING_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  const neg = NEGATIVE_TAGS.has(tag);
                  const activeBg = neg ? COLORS.closed : COLORS.brand;
                  return (
                    <TouchableOpacity
                      key={tag}
                      onPress={() => toggleTag(tag)}
                      style={[
                        styles.tagPill,
                        {
                          backgroundColor: active ? activeBg : theme.cardMuted,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagLabel,
                          {
                            color: active ? '#FFFFFF' : theme.textSecondary,
                          },
                        ]}
                      >
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Confirm Info Accuracy */}
              <View
                style={[
                  styles.confirmCard,
                  {
                    backgroundColor: theme.cardMuted,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.confirmTitle, { color: theme.text }]}>
                    Is the info still correct?
                  </Text>
                  <Text style={[styles.confirmSub, { color: theme.textMuted }]}>
                    Hours, Free/Paid & Accessibility
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => setInfoConfirmed(true)}
                    style={[
                      styles.confirmBtn,
                      {
                        backgroundColor: infoConfirmed
                          ? COLORS.open
                          : theme.card,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.confirmBtnText,
                        { color: infoConfirmed ? '#FFFFFF' : theme.text },
                      ]}
                    >
                      Yes
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setInfoConfirmed(false)}
                    style={[
                      styles.confirmBtn,
                      {
                        backgroundColor: !infoConfirmed
                          ? COLORS.caution
                          : theme.card,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.confirmBtnText,
                        { color: !infoConfirmed ? '#0F172A' : theme.text },
                      ]}
                    >
                      No
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Tip & Photo */}
              <View style={styles.noteRow}>
                <TextInput
                  value={comment}
                  onChangeText={setComment}
                  placeholder="Add a short tip (optional)..."
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.noteInput,
                    { backgroundColor: theme.inputBg, color: theme.text },
                  ]}
                />
                <TouchableOpacity
                  onPress={handlePickPhoto}
                  style={[styles.photoBtn, { backgroundColor: theme.cardMuted }]}
                >
                  <Text style={[styles.photoBtnText, { color: theme.text }]}>
                    📸 +15pts
                  </Text>
                </TouchableOpacity>
              </View>

              {photoUris.length > 0 && (
                <View style={styles.previewRow}>
                  {photoUris.map((uri) => (
                    <Image
                      key={uri}
                      source={{ uri }}
                      style={styles.previewThumb}
                    />
                  ))}
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleSubmit}
                style={styles.submitBtn}
              >
                <Text style={styles.submitBtnText}>
                  Submit Rating (+{photoUris.length > 0 ? 25 : 10} pts)
                </Text>
              </TouchableOpacity>
            </ScrollView>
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
    maxHeight: '90%',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verifyPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifyText: {
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    marginTop: 8,
  },
  subTitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginBottom: 12,
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    padding: 10,
    borderRadius: 12,
    marginBottom: 10,
  },
  errorText: {
    color: COLORS.closed,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  starsBox: {
    borderRadius: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 14,
  },
  starBtn: {
    fontSize: 34,
  },
  sectionLabel: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    marginBottom: 8,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 14,
  },
  tagPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  tagLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  confirmCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  confirmTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  confirmSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  confirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  confirmBtnText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  noteRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  noteInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  photoBtn: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  previewRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  previewThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
  },
  submitBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  successWrap: {
    paddingVertical: 20,
    alignItems: 'center',
    overflow: 'hidden',
  },
  confettiPiece: {
    position: 'absolute',
    top: 0,
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  trophyCircle: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: 'rgba(14,165,164,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  pointsPopPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 10,
  },
  pointsPopText: {
    color: '#047857',
    fontFamily: FONTS.displayExtraBold,
    fontSize: 16,
  },
  successTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  successSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 260,
  },
  nextBadgeBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginTop: 18,
  },
  nextBadgeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  nextBadgeTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  nextBadgePts: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: COLORS.brand,
    borderRadius: 5,
  },
  challengeLine: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 8,
  },
  doneBtn: {
    width: '100%',
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  lockedWrap: {
    paddingBottom: 12,
  },
  lockedPill: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  lockedPillText: {
    color: '#B45309',
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
  lockedBody: {
    alignItems: 'center',
    paddingTop: 18,
    gap: 10,
  },
  lockedIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  lockedTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    textAlign: 'center',
  },
  lockedReason: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 8,
  },
  distanceTag: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  distanceTagText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  closeOutlineBtn: {
    width: '100%',
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeOutlineText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
