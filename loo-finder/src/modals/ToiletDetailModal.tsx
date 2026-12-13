import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { ToiletWithDistance } from '../types';
import { formatDistance, formatRelativeTime } from '../utils/geo';

interface Props {
  toilet: ToiletWithDistance | null;
  visible: boolean;
  onClose: () => void;
  onOpenRating: (toilet: ToiletWithDistance) => void;
  onOpenReport: (toilet: ToiletWithDistance) => void;
  onStartNavigation: (toilet: ToiletWithDistance) => void;
}

export const ToiletDetailModal: React.FC<Props> = ({
  toilet,
  visible,
  onClose,
  onOpenRating,
  onOpenReport,
  onStartNavigation,
}) => {
  const {
    theme,
    settings,
    toggleSaveToilet,
    upvoteReview,
    flagReview,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [reviewSort, setReviewSort] = useState<'helpful' | 'newest'>('helpful');

  if (!toilet) return null;

  const sortedReviews = [...toilet.reviews].sort((a, b) =>
    reviewSort === 'helpful'
      ? b.helpfulCount - a.helpfulCount
      : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const handleShare = async () => {
    const shareText = `${toilet.name} (${toilet.address}) — https://www.openstreetmap.org/?mlat=${toilet.latitude}&mlon=${toilet.longitude}#map=18/${toilet.latitude}/${toilet.longitude}`;
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(shareText);
        showToast('Location link copied to clipboard!', '🔗');
      } else {
        await Share.share({ message: shareText, title: toilet.name });
      }
    } catch {
      await Clipboard.setStringAsync(shareText);
      showToast('Location link copied to clipboard!', '🔗');
    }
  };

  const statusColor =
    toilet.status === 'open'
      ? COLORS.open
      : toilet.status === 'caution'
      ? COLORS.caution
      : COLORS.closed;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        {/* Top Sticky Header */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.card,
              borderBottomColor: theme.border,
              paddingTop: Math.max(12, insets.top + 6),
            },
          ]}
        >
          <TouchableOpacity
            onPress={onClose}
            style={[styles.iconBtn, { backgroundColor: theme.cardMuted }]}
          >
            <Ionicons name="arrow-back" size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.updatedText, { color: theme.textMuted }]}>
            Updated {formatRelativeTime(toilet.lastUpdatedAt)}
          </Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => toggleSaveToilet(toilet.id)}
              style={[styles.iconBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={{ fontSize: 17 }}>{toilet.saved ? '❤️' : '🤍'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleShare}
              style={[styles.iconBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Ionicons name="share-outline" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollBody}
        >
          {/* Real Uploaded Photos or Clean Placeholder */}
          {toilet.photos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryRow}
            >
              {toilet.photos.map((uri, idx) => (
                <Image
                  key={`${uri}-${idx}`}
                  source={{ uri }}
                  style={[styles.galleryImg, { borderColor: theme.border }]}
                />
              ))}
            </ScrollView>
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => onOpenRating(toilet)}
              style={[
                styles.noPhotoCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={{ fontSize: 28 }}>📷</Text>
              <Text style={[styles.noPhotoTitle, { color: theme.text }]}>
                No community photos yet
              </Text>
              <Text style={[styles.noPhotoSub, { color: theme.textMuted }]}>
                Add the first real photo of the entrance or sink (+15 pts)
              </Text>
            </TouchableOpacity>
          )}

          {/* Title & Trust Signals */}
          <View style={styles.titleSection}>
            <View style={styles.badgesRow}>
              {toilet.verified && (
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedText}>
                    ✓ {toilet.source === 'osm' ? 'OpenStreetMap' : 'Community Verified'}
                  </Text>
                </View>
              )}
              <View
                style={[styles.pricePill, { backgroundColor: theme.cardMuted }]}
              >
                <Text
                  style={[styles.priceText, { color: theme.textSecondary }]}
                >
                  {toilet.price}
                </Text>
              </View>
              {toilet.distanceMeters !== null && (
                <View
                  style={[styles.pricePill, { backgroundColor: theme.cardMuted }]}
                >
                  <Text
                    style={[styles.priceText, { color: theme.textSecondary }]}
                  >
                    {formatDistance(toilet.distanceMeters, settings.distanceUnit)}
                  </Text>
                </View>
              )}
            </View>

            <Text style={[styles.name, { color: theme.text }]}>
              {toilet.name}
            </Text>
            <Text style={[styles.address, { color: theme.textMuted }]}>
              {toilet.address}
            </Text>
            <Text style={[styles.statusLine, { color: statusColor }]}>
              ● {toilet.statusText}
            </Text>
          </View>

          {/* Cleanliness & Trust Breakdown Card */}
          <View
            style={[
              styles.breakdownCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.breakdownHeader}>
              <View>
                <Text style={[styles.breakdownEyebrow, { color: theme.textMuted }]}>
                  CLEANLINESS & TRUST
                </Text>
                {toilet.rating !== null ? (
                  <View style={styles.bigRatingRow}>
                    <Text style={[styles.bigRating, { color: theme.text }]}>
                      {toilet.rating.toFixed(1)}
                    </Text>
                    <Text style={styles.starsGold}>
                      {'★'.repeat(Math.round(toilet.rating))}
                    </Text>
                    <Text style={[styles.verifiedCount, { color: theme.textMuted }]}>
                      ({toilet.reviewCount} review{toilet.reviewCount === 1 ? '' : 's'})
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.unratedText, { color: theme.textSecondary }]}>
                    Not rated yet — be the first!
                  </Text>
                )}
              </View>

              <TouchableOpacity
                onPress={() => onOpenRating(toilet)}
                style={styles.rateChipBtn}
              >
                <Text style={styles.rateChipText}>+ Rate Loo</Text>
              </TouchableOpacity>
            </View>

            {toilet.cleanlinessBreakdown && (
              <View style={styles.barsWrap}>
                {[
                  {
                    label: 'Cleanliness',
                    val: toilet.cleanlinessBreakdown.cleanliness,
                    color: COLORS.open,
                  },
                  {
                    label: 'Water & Soap',
                    val: toilet.cleanlinessBreakdown.supplies,
                    color: COLORS.brand,
                  },
                  {
                    label: 'Safety & Lighting',
                    val: toilet.cleanlinessBreakdown.safety,
                    color: COLORS.brand,
                  },
                ].map((bar) => (
                  <View key={bar.label} style={styles.barRow}>
                    <Text
                      style={[styles.barLabel, { color: theme.textSecondary }]}
                    >
                      {bar.label}
                    </Text>
                    <View style={styles.barRight}>
                      <View
                        style={[
                          styles.barTrack,
                          { backgroundColor: theme.cardMuted },
                        ]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${(bar.val / 5) * 100}%`,
                              backgroundColor: bar.color,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.barScore, { color: theme.text }]}>
                        {bar.val.toFixed(1)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Facilities & Accessibility */}
          <View>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Facilities & Accessibility
            </Text>
            {toilet.facilities.length > 0 ? (
              <View style={styles.facilitiesWrap}>
                {toilet.facilities.map((f) => (
                  <View
                    key={f}
                    style={[
                      styles.facilityChip,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.facilityText, { color: theme.text }]}>
                      ✓ {f}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.noFacilities, { color: theme.textMuted }]}>
                No facility tags confirmed yet. Rate or report to update!
              </Text>
            )}
          </View>

          {/* Community Reviews */}
          <View>
            <View style={styles.reviewsHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Recent Reviews
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setReviewSort((s) => (s === 'helpful' ? 'newest' : 'helpful'))
                }
                style={[styles.sortPill, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.sortText, { color: theme.text }]}>
                  {reviewSort === 'helpful' ? 'Most helpful ▾' : 'Newest first ▾'}
                </Text>
              </TouchableOpacity>
            </View>

            {sortedReviews.length === 0 ? (
              <View
                style={[
                  styles.emptyReviewsCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.emptyReviewsTitle, { color: theme.text }]}>
                  No reviews yet
                </Text>
                <Text style={[styles.emptyReviewsSub, { color: theme.textMuted }]}>
                  Visited this restroom? Share a quick 10-second cleanliness check-in and earn +10 pts.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {sortedReviews.map((r) => {
                  if (r.flagged) {
                    return (
                      <View key={r.id} style={styles.flaggedCard}>
                        <Text style={styles.flaggedText}>
                          🛡️ This review is currently{' '}
                          <Text style={{ fontFamily: FONTS.sansBold }}>
                            Under review
                          </Text>{' '}
                          by community moderators.
                        </Text>
                      </View>
                    );
                  }
                  return (
                    <View
                      key={r.id}
                      style={[
                        styles.reviewCard,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}
                    >
                      <View style={styles.reviewTop}>
                        <View style={styles.reviewAuthorRow}>
                          <Text style={[styles.reviewAuthor, { color: theme.text }]}>
                            {r.authorName}
                          </Text>
                          <View
                            style={[
                              styles.levelChip,
                              { backgroundColor: theme.cardMuted },
                            ]}
                          >
                            <Text
                              style={[
                                styles.levelChipText,
                                { color: theme.textMuted },
                              ]}
                            >
                              {r.authorLevel}
                            </Text>
                          </View>
                          {r.visitedVerified && (
                            <View style={styles.visitedChip}>
                              <Text style={styles.visitedChipText}>✓ Visited</Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.reviewDate, { color: theme.textMuted }]}>
                          {formatRelativeTime(r.createdAt)}
                        </Text>
                      </View>

                      <View style={styles.reviewTagsRow}>
                        <Text style={styles.reviewStars}>
                          {'★'.repeat(r.rating)}
                        </Text>
                        {r.tags.map((tag) => (
                          <View
                            key={tag}
                            style={[
                              styles.tagChip,
                              { backgroundColor: theme.cardMuted },
                            ]}
                          >
                            <Text
                              style={[
                                styles.tagChipText,
                                { color: theme.textSecondary },
                              ]}
                            >
                              {tag}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {r.text.length > 0 && (
                        <Text
                          style={[
                            styles.reviewText,
                            { color: theme.textSecondary },
                          ]}
                        >
                          {r.text}
                        </Text>
                      )}

                      <View style={styles.reviewFooter}>
                        <TouchableOpacity
                          onPress={() => upvoteReview(toilet.id, r.id)}
                          style={[
                            styles.helpfulBtn,
                            {
                              backgroundColor: r.upvotedByMe
                                ? 'rgba(14,165,164,0.14)'
                                : theme.cardMuted,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.helpfulText,
                              {
                                color: r.upvotedByMe
                                  ? COLORS.brand
                                  : theme.textMuted,
                              },
                            ]}
                          >
                            👍 Helpful ({r.helpfulCount})
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => flagReview(toilet.id, r.id)}
                        >
                          <Text
                            style={[
                              styles.reportAbuseText,
                              { color: theme.textMuted },
                            ]}
                          >
                            Report abuse
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Sticky Bottom Action Bar */}
        <View
          style={[
            styles.bottomBar,
            {
              backgroundColor: theme.card,
              borderTopColor: theme.border,
              paddingBottom: Math.max(14, insets.bottom),
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => onOpenReport(toilet)}
            style={[styles.reportBtn, { backgroundColor: theme.cardMuted }]}
          >
            <Text style={[styles.reportBtnText, { color: theme.text }]}>
              Report Issue
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              onClose();
              onStartNavigation(toilet);
            }}
            style={styles.directionsBtn}
          >
            <Text style={styles.directionsBtnText}>
              {toilet.walkMins !== null
                ? `Get directions (${toilet.walkMins} min)`
                : 'Get directions'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updatedText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  scrollBody: {
    padding: 16,
    gap: 18,
    paddingBottom: 32,
  },
  galleryRow: {
    gap: 10,
  },
  galleryImg: {
    width: 280,
    height: 165,
    borderRadius: 16,
    borderWidth: 1,
  },
  noPhotoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  noPhotoTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  noPhotoSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
  },
  titleSection: {
    gap: 4,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  verifiedPill: {
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedText: {
    color: COLORS.brand,
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
  pricePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  priceText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  name: {
    fontFamily: FONTS.displayBold,
    fontSize: 21,
  },
  address: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
  },
  statusLine: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    marginTop: 4,
  },
  breakdownCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  breakdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  breakdownEyebrow: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  bigRatingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 2,
  },
  bigRating: {
    fontFamily: FONTS.displayBold,
    fontSize: 24,
  },
  starsGold: {
    color: COLORS.caution,
    fontSize: 14,
  },
  verifiedCount: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  unratedText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginTop: 4,
  },
  rateChipBtn: {
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  rateChipText: {
    color: COLORS.brand,
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  barsWrap: {
    marginTop: 14,
    gap: 8,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barLabel: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  barRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 155,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  barScore: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    width: 26,
    textAlign: 'right',
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
    marginBottom: 8,
  },
  facilitiesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  facilityChip: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  facilityText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  noFacilities: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  sortText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  emptyReviewsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  emptyReviewsTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  emptyReviewsSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  flaggedCard: {
    borderRadius: 14,
    padding: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  flaggedText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    color: '#B45309',
  },
  reviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  reviewAuthor: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  levelChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  levelChipText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10,
  },
  visitedChip: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  visitedChipText: {
    color: '#047857',
    fontFamily: FONTS.sansBold,
    fontSize: 10,
  },
  reviewDate: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  reviewTagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  reviewStars: {
    color: COLORS.caution,
    fontSize: 12,
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tagChipText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 10,
  },
  reviewText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 18,
  },
  reviewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  helpfulBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  helpfulText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  reportAbuseText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reportBtn: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  directionsBtn: {
    flex: 1,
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
  directionsBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
});
