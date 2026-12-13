import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { ToiletWithDistance } from '../types';
import { formatDistance } from '../utils/geo';

interface Props {
  toilet: ToiletWithDistance;
  onPress: () => void;
}

export const ToiletCard: React.FC<Props> = ({ toilet, onPress }) => {
  const { theme, settings } = useApp();

  const statusColors =
    toilet.status === 'open'
      ? {
          bg: theme.mode === 'dark' ? '#064E3B' : '#D1FAE5',
          fg: theme.mode === 'dark' ? '#6EE7B7' : '#047857',
          label: 'Open',
        }
      : toilet.status === 'caution'
      ? {
          bg: theme.mode === 'dark' ? '#78350F' : '#FEF3C7',
          fg: theme.mode === 'dark' ? '#FCD34D' : '#B45309',
          label: 'Busy',
        }
      : {
          bg: theme.mode === 'dark' ? '#7F1D1D' : '#FEE2E2',
          fg: theme.mode === 'dark' ? '#FCA5A5' : '#B91C1C',
          label: 'Closed',
        };

  const hasWheelchair = toilet.facilities.some((f) =>
    f.toLowerCase().includes('wheelchair')
  );
  const hasIndian = toilet.facilities.some((f) =>
    f.toLowerCase().includes('indian')
  );
  const hasWater = toilet.facilities.some(
    (f) => f.toLowerCase().includes('water') || f.toLowerCase().includes('jet')
  );
  const hasWomenSafe = toilet.facilities.some((f) =>
    f.toLowerCase().includes('women')
  );
  const hasBaby = toilet.facilities.some((f) =>
    f.toLowerCase().includes('baby')
  );

  const categoryChip =
    toilet.spotCategory === 'petrol_pump'
      ? '⛽ Petrol Pump'
      : toilet.spotCategory === 'metro_rail'
      ? '🚇 Station'
      : toilet.spotCategory === 'mall_plaza'
      ? '🏬 Mall'
      : null;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.titleCol}>
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: theme.text }]}
            >
              {toilet.name}
            </Text>
            {toilet.verified && (
              <Text style={styles.verifiedBadge}>✓</Text>
            )}
          </View>
          <Text
            numberOfLines={1}
            style={[styles.address, { color: theme.textMuted }]}
          >
            {toilet.address}
          </Text>
        </View>

        <View
          style={[
            styles.ratingPill,
            { backgroundColor: theme.cardMuted },
          ]}
        >
          <Text style={styles.star}>★</Text>
          {toilet.rating !== null ? (
            <>
              <Text style={[styles.ratingNum, { color: theme.text }]}>
                {toilet.rating.toFixed(1)}
              </Text>
              <Text style={[styles.reviewCount, { color: theme.textMuted }]}>
                ({toilet.reviewCount})
              </Text>
            </>
          ) : (
            <Text style={[styles.ratingNum, { color: theme.textMuted }]}>
              New
            </Text>
          )}
        </View>
      </View>

      <View
        style={[
          styles.bottomRow,
          { borderTopColor: theme.border },
        ]}
      >
        <View style={styles.metaLeft}>
          <Text style={styles.distanceText}>
            {toilet.distanceMeters !== null && toilet.walkMins !== null
              ? `${formatDistance(toilet.distanceMeters, settings.distanceUnit)} • ${toilet.walkMins} min`
              : 'Enable GPS for distance'}
          </Text>
          <View
            style={[
              styles.badge,
              { backgroundColor: statusColors.bg },
            ]}
          >
            <Text style={[styles.badgeText, { color: statusColors.fg }]}>
              {statusColors.label}
            </Text>
          </View>
          <View
            style={[
              styles.badge,
              { backgroundColor: theme.cardMuted },
            ]}
          >
            <Text
              style={[styles.badgeText, { color: theme.textSecondary }]}
            >
              {toilet.price}
            </Text>
          </View>
          {categoryChip && (
            <View
              style={[
                styles.badge,
                { backgroundColor: 'rgba(14, 165, 164, 0.12)' },
              ]}
            >
              <Text style={[styles.badgeText, { color: COLORS.brand }]}>
                {categoryChip}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.iconsRow}>
          {hasIndian && <Text style={styles.iconEmoji}>🪷</Text>}
          {hasWater && <Text style={styles.iconEmoji}>💧</Text>}
          {hasWomenSafe && <Text style={styles.iconEmoji}>🛡️</Text>}
          {hasWheelchair && <Text style={styles.iconEmoji}>♿</Text>}
          {hasBaby && <Text style={styles.iconEmoji}>👶</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const ToiletCardSkeleton: React.FC = () => {
  const { theme } = useApp();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={{ flex: 1, gap: 8 }}>
          <View
            style={[
              styles.skeletonLine,
              { width: '68%', height: 16, backgroundColor: theme.cardMuted },
            ]}
          />
          <View
            style={[
              styles.skeletonLine,
              { width: '48%', height: 12, backgroundColor: theme.cardMuted },
            ]}
          />
        </View>
        <View
          style={[
            styles.skeletonLine,
            { width: 52, height: 24, backgroundColor: theme.cardMuted },
          ]}
        />
      </View>
      <View style={[styles.bottomRow, { borderTopColor: theme.border }]}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View
            style={[
              styles.skeletonLine,
              { width: 84, height: 18, backgroundColor: theme.cardMuted },
            ]}
          />
          <View
            style={[
              styles.skeletonLine,
              { width: 46, height: 18, backgroundColor: theme.cardMuted },
            ]}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
    flexShrink: 1,
  },
  verifiedBadge: {
    color: COLORS.brand,
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  address: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  star: {
    color: COLORS.caution,
    fontSize: 12,
  },
  ratingNum: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  reviewCount: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  distanceText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  iconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginLeft: 6,
  },
  iconEmoji: {
    fontSize: 13,
  },
  skeletonLine: {
    borderRadius: 8,
  },
});
