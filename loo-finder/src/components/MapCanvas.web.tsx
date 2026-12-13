import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { MapCanvasProps } from './MapCanvas.types';

/**
 * Web fallback map canvas matching the clean grid aesthetics of the prototype
 * and projecting real lat/lon toilets around the active mapCenter.
 */
export const MapCanvas: React.FC<MapCanvasProps> = ({
  center,
  userLocation,
  toilets,
  selectedToiletId,
  onSelectToilet,
}) => {
  const { theme } = useApp();
  const ref = center ?? userLocation;

  // Project lat/lon relative to reference center into viewport percentage [10%..90%]
  const project = (lat: number, lon: number) => {
    if (!ref) return { leftPct: 50, topPct: 45 };
    const dLat = lat - ref.latitude;
    const dLon = lon - ref.longitude;
    const scale = 2800; // ~0.015 deg fills viewport cleanly
    const leftPct = Math.min(88, Math.max(12, 50 + dLon * scale));
    const topPct = Math.min(72, Math.max(22, 42 - dLat * scale));
    return { leftPct, topPct };
  };

  const userPos = userLocation
    ? project(userLocation.latitude, userLocation.longitude)
    : null;

  const selected =
    toilets.find((t) => t.id === selectedToiletId) ??
    toilets.find((t) => t.status === 'open') ??
    null;
  const selectedPos = selected
    ? project(selected.latitude, selected.longitude)
    : null;

  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: theme.mapBg, overflow: 'hidden' },
      ]}
    >
      {/* Vector Street Grid */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        {[15, 30, 45, 60, 75, 90].map((v) => (
          <React.Fragment key={v}>
            <Line
              x1={v}
              y1={0}
              x2={v}
              y2={100}
              stroke={theme.mode === 'dark' ? '#1E293B' : '#FFFFFF'}
              strokeWidth={v === 30 || v === 60 ? 1.8 : 0.7}
              opacity={0.75}
            />
            <Line
              x1={0}
              y1={v}
              x2={100}
              y2={v}
              stroke={theme.mode === 'dark' ? '#1E293B' : '#FFFFFF'}
              strokeWidth={v === 45 ? 1.8 : 0.7}
              opacity={0.75}
            />
          </React.Fragment>
        ))}

        {userPos && selectedPos && (
          <Path
            d={`M ${userPos.leftPct} ${userPos.topPct} L ${userPos.leftPct} ${selectedPos.topPct} L ${selectedPos.leftPct} ${selectedPos.topPct}`}
            stroke={COLORS.brand}
            strokeWidth={1.1}
            strokeDasharray="2 1.5"
            fill="none"
          />
        )}
      </Svg>

      {/* User Blue Dot */}
      {userPos && (
        <View
          style={[
            styles.userDotWrap,
            {
              left: `${userPos.leftPct}%`,
              top: `${userPos.topPct}%`,
            },
          ]}
        >
          <View style={styles.userPulse} />
          <View style={styles.userDot} />
        </View>
      )}

      {/* Real Projected Toilet Pins */}
      {toilets.slice(0, 25).map((t) => {
        const pos = project(t.latitude, t.longitude);
        const isSelected = t.id === selectedToiletId;
        const dotColor =
          t.status === 'open'
            ? COLORS.open
            : t.status === 'caution'
            ? COLORS.caution
            : COLORS.closed;

        return (
          <TouchableOpacity
            key={t.id}
            activeOpacity={0.85}
            onPress={() => onSelectToilet(t)}
            style={[
              styles.pinAnchor,
              {
                left: `${pos.leftPct}%`,
                top: `${pos.topPct}%`,
                zIndex: isSelected ? 20 : 10,
              },
            ]}
          >
            <View
              style={[
                styles.pinPill,
                {
                  backgroundColor: isSelected ? COLORS.navy : theme.card,
                  borderColor: isSelected ? COLORS.brand : theme.border,
                  borderWidth: isSelected ? 2 : 1,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: dotColor }]} />
              <Text
                style={[
                  styles.pinLabel,
                  { color: isSelected ? '#FFFFFF' : theme.text },
                ]}
              >
                {t.rating !== null ? `${t.rating.toFixed(1)}★` : 'New'}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  userDotWrap: {
    position: 'absolute',
    width: 24,
    height: 24,
    marginLeft: -12,
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
  },
  userPulse: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.blue,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  pinAnchor: {
    position: 'absolute',
    transform: [{ translateX: -28 }, { translateY: -18 }],
  },
  pinPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pinLabel: {
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
});
