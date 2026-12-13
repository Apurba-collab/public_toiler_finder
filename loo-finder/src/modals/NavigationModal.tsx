import * as Location from 'expo-location';
import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapCanvas } from '../components/MapCanvas';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { Coordinates, ToiletWithDistance } from '../types';
import {
  formatDistance,
  getBearingDegrees,
  getCardinalDirection,
  getDistanceMeters,
  getWalkMinutes,
} from '../utils/geo';

interface Props {
  toilet: ToiletWithDistance | null;
  visible: boolean;
  onClose: () => void;
  onArriveAndRate: (toilet: ToiletWithDistance) => void;
}

export const NavigationModal: React.FC<Props> = ({
  toilet,
  visible,
  onClose,
  onArriveAndRate,
}) => {
  const { userLocation, settings, updateLiveLocation, requestGpsLocation } =
    useApp();
  const insets = useSafeAreaInsets();
  const [livePos, setLivePos] = useState<Coordinates | null>(userLocation);

  useEffect(() => {
    setLivePos(userLocation);
    if (visible && !userLocation) {
      requestGpsLocation(true).then((coords) => {
        if (coords) setLivePos(coords);
      });
    }
  }, [userLocation, visible]);

  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;
    let subscription: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            distanceInterval: 5,
          },
          (loc) => {
            const coords = {
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            };
            setLivePos(coords);
            updateLiveLocation(coords);
          }
        );
      } catch {
        // Ignore watch errors
      }
    })();
    return () => {
      subscription?.remove();
    };
  }, [visible, updateLiveLocation]);

  if (!toilet) return null;

  const targetCoords: Coordinates = {
    latitude: toilet.latitude,
    longitude: toilet.longitude,
  };
  const remainingMeters = livePos
    ? getDistanceMeters(livePos, targetCoords)
    : toilet.distanceMeters;
  const remainingMins =
    remainingMeters !== null ? getWalkMinutes(remainingMeters) : null;
  const direction = livePos
    ? getCardinalDirection(getBearingDegrees(livePos, targetCoords))
    : 'ahead';

  const openExternalMaps = () => {
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${toilet.latitude},${toilet.longitude}&dirflg=w`
        : `https://www.google.com/maps/dir/?api=1&destination=${toilet.latitude},${toilet.longitude}&travelmode=walking`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Top Turn Instruction Card */}
        <View
          style={[
            styles.topBanner,
            { paddingTop: Math.max(14, insets.top + 8) },
          ]}
        >
          <View style={styles.bannerTopRow}>
            <View style={styles.navPill}>
              <Text style={styles.navPillText}>WALKING NAVIGATION</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={openExternalMaps}
                style={styles.exitBtn}
              >
                <Text style={styles.exitBtnText}>Maps App</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.exitBtn}>
                <Text style={styles.exitBtnText}>Exit</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.turnRow}>
            <View style={styles.turnBox}>
              <Text style={styles.turnArrow}>↱</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.turnTitle}>
                Head {direction} toward destination
              </Text>
              <Text style={styles.turnSub}>
                {remainingMeters !== null
                  ? `${formatDistance(remainingMeters, settings.distanceUnit)} away • `
                  : 'Acquiring GPS location • '}
                {toilet.address}
              </Text>
            </View>
          </View>
        </View>

        {/* Live Map View */}
        <View style={styles.mapArea}>
          <MapCanvas
            center={livePos ?? targetCoords}
            userLocation={livePos}
            toilets={[toilet]}
            selectedToiletId={toilet.id}
            onSelectToilet={() => {}}
            routeTarget={toilet}
          />

          <View style={styles.gpsTipCard}>
            <Text style={{ fontSize: 15 }}>📍</Text>
            <Text style={styles.gpsTipText}>
              When you arrive within 50m, tap{' '}
              <Text style={{ fontFamily: FONTS.sansBold }}>"I'm here"</Text> to
              verify your visit & earn +10 pts.
            </Text>
          </View>
        </View>

        {/* Bottom ETA & Arrival Trigger */}
        <View
          style={[
            styles.bottomPanel,
            { paddingBottom: Math.max(16, insets.bottom) },
          ]}
        >
          <View style={styles.etaRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.etaTime}>
                {remainingMins !== null && remainingMeters !== null ? (
                  <>
                    {remainingMins} min{' '}
                    <Text style={styles.etaDist}>
                      ({formatDistance(remainingMeters, settings.distanceUnit)})
                    </Text>
                  </>
                ) : (
                  'Locating your GPS...'
                )}
              </Text>
              <Text numberOfLines={1} style={styles.etaName}>
                {toilet.name}
              </Text>
            </View>
            <View style={styles.openTag}>
              <Text style={styles.openTagText}>
                {toilet.status === 'open'
                  ? 'Open Now'
                  : toilet.status === 'caution'
                  ? 'Busy'
                  : 'Closed'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              onClose();
              onArriveAndRate(toilet);
            }}
            style={styles.arrivedBtn}
          >
            <Text style={styles.arrivedBtnText}>
              🎉 I'm here — Rate & Earn +10 pts
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  topBanner: {
    backgroundColor: COLORS.brand,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    zIndex: 10,
  },
  bannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navPill: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  navPillText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  exitBtn: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  exitBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  turnBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnArrow: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  turnTitle: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  turnSub: {
    color: '#CCFBF1',
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  mapArea: {
    flex: 1,
    position: 'relative',
  },
  gpsTipCard: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gpsTipText: {
    flex: 1,
    color: '#E2E8F0',
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  bottomPanel: {
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  etaTime: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 18,
  },
  etaDist: {
    color: '#94A3B8',
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
  },
  etaName: {
    color: '#94A3B8',
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  openTag: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  openTagText: {
    color: '#34D399',
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  arrivedBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.open,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrivedBtnText: {
    color: '#020617',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
});
