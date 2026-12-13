import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterChipsRow } from '../components/FilterChipsRow';
import { MapCanvas } from '../components/MapCanvas';
import { ToiletCard, ToiletCardSkeleton } from '../components/ToiletCard';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { ToiletWithDistance } from '../types';

interface Props {
  onOpenDetail: (toilet: ToiletWithDistance) => void;
  onStartNavigation: (toilet: ToiletWithDistance) => void;
  onOpenRating: (toilet: ToiletWithDistance) => void;
  onOpenAddToilet: () => void;
  onOpenLeaderboard: () => void;
}

export const MapScreen: React.FC<Props> = ({
  onOpenDetail,
  onStartNavigation,
  onOpenRating,
  onOpenAddToilet,
  onOpenLeaderboard,
}) => {
  const {
    theme,
    userLocation,
    mapCenter,
    locationStatus,
    isFetchingToilets,
    fetchError,
    filteredToilets,
    toilets,
    searchQuery,
    setSearchQuery,
    placeResults,
    isSearchingPlaces,
    jumpToPlace,
    selectedToiletId,
    setSelectedToiletId,
    activeVisit,
    dismissActiveVisit,
    requestGpsLocation,
    refreshNearbyToilets,
    resetFilters,
    getLeaderboard,
    getRatingEligibility,
    profile,
    showToast,
  } = useApp();

  const insets = useSafeAreaInsets();
  const [sheetExpanded, setSheetExpanded] = useState(false);

  const sheetHeight = sheetExpanded ? 470 : 230;
  const nearestOpen = filteredToilets.find((t) => t.status === 'open') ?? null;
  const activeVisitToilet = activeVisit
    ? toilets.find((t) => t.id === activeVisit.toiletId) ?? null
    : null;
  const showActiveVisitBanner =
    activeVisitToilet !== null &&
    getRatingEligibility(activeVisitToilet.id).allowed;

  const leaderboard = getLeaderboard('weekly');
  const myIndex = leaderboard.findIndex((e) => e.userId === profile.id);
  const myRankText = myIndex >= 0 ? `#${myIndex + 1}` : '#1';

  const handleRecenter = async () => {
    const coords = await requestGpsLocation(false);
    if (coords) {
      showToast('Centered on your live GPS location', '📍');
    }
  };

  return (
    <View style={styles.container}>
      {/* Interactive Map */}
      <MapCanvas
        center={mapCenter ?? userLocation}
        userLocation={userLocation}
        toilets={filteredToilets}
        selectedToiletId={selectedToiletId}
        onSelectToilet={(t) => {
          setSelectedToiletId(t.id);
          onOpenDetail(t);
        }}
        routeTarget={nearestOpen}
      />

      {/* Top Floating Search + Filter + Post-Visit Banner */}
      <View
        pointerEvents="box-none"
        style={[styles.topOverlay, { paddingTop: Math.max(10, insets.top + 6) }]}
      >
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchPill,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Ionicons name="search" size={18} color={COLORS.brand} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search washrooms or any area/city..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.text }]}
              returnKeyType="search"
              onSubmitEditing={() => {
                if (placeResults.length > 0) {
                  jumpToPlace(placeResults[0]);
                }
              }}
            />
            {isSearchingPlaces && (
              <ActivityIndicator size="small" color={COLORS.brand} />
            )}
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color={theme.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onOpenLeaderboard}
            style={[
              styles.trophyBtn,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={styles.trophyEmoji}>🏆</Text>
            <Text style={styles.trophyRank}>{myRankText}</Text>
          </TouchableOpacity>
        </View>

        {/* Live Place Search Results Dropdown (Nominatim) */}
        {placeResults.length > 0 && (
          <View
            style={[
              styles.placeDropdown,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.placeDropdownTitle, { color: theme.textMuted }]}>
              JUMP TO LOCATION (OPENSTREETMAP)
            </Text>
            {placeResults.map((place) => (
              <TouchableOpacity
                key={place.id}
                onPress={() => jumpToPlace(place)}
                style={[styles.placeRow, { borderTopColor: theme.border }]}
              >
                <Ionicons name="location-outline" size={16} color={COLORS.brand} />
                <Text
                  numberOfLines={1}
                  style={[styles.placeText, { color: theme.text }]}
                >
                  {place.displayName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <FilterChipsRow />

        {/* Organic Post-Visit Prompt Banner (only shown if nearby or within 30-min visit window) */}
        {showActiveVisitBanner && activeVisitToilet && (
          <View
            style={[
              styles.postVisitCard,
              {
                backgroundColor: theme.card,
                borderColor: 'rgba(14, 165, 164, 0.35)',
              },
            ]}
          >
            <View style={styles.postVisitLeft}>
              <View style={styles.postVisitIcon}>
                <Text style={{ fontSize: 16 }}>✨</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={[styles.postVisitTitle, { color: theme.text }]}
                >
                  Visited {activeVisitToilet.name}?
                </Text>
                <Text style={[styles.postVisitSub, { color: theme.textMuted }]}>
                  Rate in 10s • Earn{' '}
                  <Text style={{ color: COLORS.brand, fontFamily: FONTS.sansBold }}>
                    +10 pts
                  </Text>
                </Text>
              </View>
            </View>

            <View style={styles.postVisitActions}>
              <TouchableOpacity
                onPress={() => onOpenRating(activeVisitToilet)}
                style={styles.rateBtn}
              >
                <Text style={styles.rateBtnText}>Rate</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={dismissActiveVisit}
                style={{ padding: 6 }}
              >
                <Ionicons name="close" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Location Setup Prompt when GPS not yet set and no mapCenter */}
        {!userLocation && !mapCenter && (
          <View
            style={[
              styles.locationPromptCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.locationPromptTitle, { color: theme.text }]}>
              Load nearby real restrooms
            </Text>
            <Text style={[styles.locationPromptSub, { color: theme.textMuted }]}>
              Enable GPS or search a city above to query live OpenStreetMap locations.
            </Text>
            <TouchableOpacity
              onPress={handleRecenter}
              style={styles.enableGpsBtn}
            >
              <Ionicons name="navigate" size={16} color="#FFFFFF" />
              <Text style={styles.enableGpsText}>
                {locationStatus === 'requesting'
                  ? 'Getting GPS fix...'
                  : 'Use Current GPS Location'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Right Floating Map Controls (+ Add & Recenter GPS) */}
      <View
        style={[
          styles.floatingRightControls,
          { bottom: sheetHeight + 70 },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenAddToilet}
          style={[
            styles.roundControlBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Ionicons name="add" size={24} color={theme.text} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleRecenter}
          style={[
            styles.roundControlBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Ionicons name="locate" size={22} color={COLORS.blue} />
        </TouchableOpacity>
      </View>

      {/* Primary One-Tap CTA in Thumb Zone */}
      <View
        style={[
          styles.primaryCtaWrap,
          { bottom: sheetHeight + 12 },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            if (nearestOpen) {
              onStartNavigation(nearestOpen);
            } else {
              onOpenAddToilet();
            }
          }}
          style={styles.primaryCta}
        >
          <Ionicons
            name={nearestOpen ? 'flash' : 'add-circle'}
            size={18}
            color="#FFFFFF"
          />
          <Text style={styles.primaryCtaText}>
            {nearestOpen
              ? nearestOpen.walkMins !== null
                ? `Find nearest open toilet (${nearestOpen.walkMins} min walk)`
                : 'Find nearest open toilet'
              : 'Add a public toilet nearby (+30 pts)'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Expandable Bottom Sheet: Nearby Loos */}
      <Animated.View
        style={[
          styles.bottomSheet,
          {
            height: sheetHeight,
            backgroundColor: theme.card,
            borderTopColor: theme.border,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setSheetExpanded((v) => !v)}
          style={styles.dragHandleWrap}
        >
          <View
            style={[
              styles.dragHandle,
              {
                backgroundColor:
                  theme.mode === 'dark' ? '#334155' : '#CBD5E1',
              },
            ]}
          />
        </TouchableOpacity>

        <View style={styles.sheetHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>
              Nearby Loos
            </Text>
            <Text style={[styles.sheetSubtitle, { color: theme.textMuted }]}>
              {isFetchingToilets
                ? 'Querying OpenStreetMap nearby...'
                : `${filteredToilets.length} found • Sorted by walking distance`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => refreshNearbyToilets()}
              style={[
                styles.sheetChipBtn,
                { backgroundColor: theme.cardMuted },
              ]}
            >
              <Ionicons name="refresh" size={14} color={theme.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setSheetExpanded((v) => !v)}
              style={[
                styles.sheetChipBtn,
                { backgroundColor: 'rgba(14, 165, 164, 0.12)' },
              ]}
            >
              <Text style={styles.sheetChipBtnText}>
                {sheetExpanded ? 'Collapse' : 'Expand'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.sheetListContent}
        >
          {isFetchingToilets && toilets.length === 0 ? (
            <>
              <ToiletCardSkeleton />
              <ToiletCardSkeleton />
            </>
          ) : filteredToilets.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={{ fontSize: 28, marginBottom: 6 }}>
                {fetchError ? '📡' : '🔍'}
              </Text>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {fetchError
                  ? 'Could not reach OpenStreetMap'
                  : toilets.length === 0
                  ? 'No washrooms or petrol pumps mapped here yet'
                  : 'No matching toilets nearby'}
              </Text>
              <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
                {fetchError
                  ? `${fetchError}. Tap Retry or search a nearby city above.`
                  : toilets.length === 0
                  ? 'Searched up to 10 km on OpenStreetMap. Add the first washroom nearby to grow the map!'
                  : 'Try clearing your filters or searching a different neighborhood.'}
              </Text>
              <TouchableOpacity
                onPress={
                  fetchError
                    ? () => refreshNearbyToilets()
                    : toilets.length === 0
                    ? onOpenAddToilet
                    : resetFilters
                }
                style={styles.emptyActionBtn}
              >
                <Text style={styles.emptyActionText}>
                  {fetchError
                    ? 'Retry OpenStreetMap'
                    : toilets.length === 0
                    ? '+ Add First Toilet'
                    : 'Reset Filters'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredToilets.map((t) => (
              <ToiletCard
                key={t.id}
                toilet={t}
                onPress={() => onOpenDetail(t)}
              />
            ))
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    gap: 10,
    zIndex: 25,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchPill: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    paddingVertical: 0,
  },
  trophyBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  trophyEmoji: {
    fontSize: 16,
    lineHeight: 18,
  },
  trophyRank: {
    fontFamily: FONTS.sansBold,
    fontSize: 9,
    color: COLORS.amber,
    marginTop: 1,
  },
  placeDropdown: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  placeDropdownTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  placeText: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  postVisitCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  postVisitLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  postVisitIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  postVisitTitle: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  postVisitSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  postVisitActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rateBtn: {
    backgroundColor: COLORS.brand,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  rateBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  locationPromptCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  locationPromptTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  locationPromptSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 10,
  },
  enableGpsBtn: {
    backgroundColor: COLORS.brand,
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  enableGpsText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  floatingRightControls: {
    position: 'absolute',
    right: 14,
    gap: 10,
    zIndex: 20,
  },
  roundControlBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryCtaWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 20,
  },
  primaryCta: {
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displaySemiBold,
    fontSize: 14,
  },
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    zIndex: 22,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  dragHandle: {
    width: 42,
    height: 5,
    borderRadius: 3,
  },
  sheetHeader: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  sheetSubtitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 1,
  },
  sheetChipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetChipBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  sheetListContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 10,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
    textAlign: 'center',
  },
  emptyDesc: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  emptyActionBtn: {
    backgroundColor: COLORS.brand,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyActionText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
});
