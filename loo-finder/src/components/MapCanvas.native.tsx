import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { MapCanvasProps } from './MapCanvas.types';

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#131C2E' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94A3B8' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0F172A' }] },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#1E293B' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#0F172A' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#0D2B2B' }],
  },
];

export const MapCanvas: React.FC<MapCanvasProps> = ({
  center,
  userLocation,
  toilets,
  selectedToiletId,
  onSelectToilet,
  routeTarget,
}) => {
  const { theme } = useApp();
  const mapRef = useRef<MapView | null>(null);

  useEffect(() => {
    if (center && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        450
      );
    }
  }, [center?.latitude, center?.longitude]);

  const initialRegion = center
    ? {
        latitude: center.latitude,
        longitude: center.longitude,
        latitudeDelta: 0.018,
        longitudeDelta: 0.018,
      }
    : {
        latitude: 0,
        longitude: 0,
        latitudeDelta: 40,
        longitudeDelta: 40,
      };

  const target =
    routeTarget ??
    toilets.find((t) => t.id === selectedToiletId) ??
    toilets.find((t) => t.status === 'open') ??
    null;

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      provider={PROVIDER_DEFAULT}
      initialRegion={initialRegion}
      showsUserLocation={!!userLocation}
      showsMyLocationButton={false}
      customMapStyle={theme.mode === 'dark' ? DARK_MAP_STYLE : undefined}
      userInterfaceStyle={theme.mode}
    >
      {userLocation && target && (
        <Polyline
          coordinates={[
            userLocation,
            { latitude: target.latitude, longitude: target.longitude },
          ]}
          strokeColor={COLORS.brand}
          strokeWidth={4}
          lineDashPattern={[8, 6]}
        />
      )}

      {toilets.map((t) => {
        const isSelected = t.id === selectedToiletId;
        const dotColor =
          t.status === 'open'
            ? COLORS.open
            : t.status === 'caution'
            ? COLORS.caution
            : COLORS.closed;

        return (
          <Marker
            key={t.id}
            coordinate={{ latitude: t.latitude, longitude: t.longitude }}
            onPress={() => onSelectToilet(t)}
            tracksViewChanges={false}
          >
            <View style={styles.pinWrap}>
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
              <View
                style={[
                  styles.pinTip,
                  {
                    backgroundColor: isSelected ? COLORS.navy : theme.card,
                    borderColor: isSelected ? COLORS.brand : theme.border,
                  },
                ]}
              />
            </View>
          </Marker>
        );
      })}
    </MapView>
  );
};

const styles = StyleSheet.create({
  pinWrap: {
    alignItems: 'center',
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
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 4,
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
  pinTip: {
    width: 10,
    height: 10,
    transform: [{ rotate: '45deg' }],
    marginTop: -6,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
});
