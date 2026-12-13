import React from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterChipsRow } from '../components/FilterChipsRow';
import { ToiletCard, ToiletCardSkeleton } from '../components/ToiletCard';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { ToiletWithDistance } from '../types';

interface Props {
  onOpenDetail: (toilet: ToiletWithDistance) => void;
  onOpenAddToilet: () => void;
}

export const ListScreen: React.FC<Props> = ({
  onOpenDetail,
  onOpenAddToilet,
}) => {
  const {
    theme,
    filteredToilets,
    toilets,
    isFetchingToilets,
    refreshNearbyToilets,
    resetFilters,
  } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.card,
            borderBottomColor: theme.border,
            paddingTop: Math.max(12, insets.top + 8),
          },
        ]}
      >
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: theme.text }]}>
            All Nearby Toilets
          </Text>
          <TouchableOpacity
            onPress={onOpenAddToilet}
            style={styles.addPill}
          >
            <Text style={styles.addPillText}>+ Add Loo</Text>
          </TouchableOpacity>
        </View>
        <FilterChipsRow />
      </View>

      {isFetchingToilets && toilets.length === 0 ? (
        <View style={styles.listContent}>
          <ToiletCardSkeleton />
          <ToiletCardSkeleton />
          <ToiletCardSkeleton />
        </View>
      ) : (
        <FlatList
          data={filteredToilets}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshControl={
            <RefreshControl
              refreshing={isFetchingToilets}
              onRefresh={() => refreshNearbyToilets()}
              tintColor={COLORS.brand}
            />
          }
          renderItem={({ item }) => (
            <ToiletCard toilet={item} onPress={() => onOpenDetail(item)} />
          )}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={{ fontSize: 32, marginBottom: 8 }}>🔍</Text>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {toilets.length === 0
                  ? 'No restrooms loaded yet'
                  : 'No toilets match active filters'}
              </Text>
              <Text style={[styles.emptySub, { color: theme.textMuted }]}>
                {toilets.length === 0
                  ? 'Enable GPS on the Map tab or add a public restroom nearby.'
                  : 'Clear your filters to see all nearby public restrooms.'}
              </Text>
              <TouchableOpacity
                onPress={
                  toilets.length === 0 ? onOpenAddToilet : resetFilters
                }
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>
                  {toilets.length === 0 ? '+ Add Toilet' : 'Reset Filters'}
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  addPill: {
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  addPillText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  emptyBtn: {
    backgroundColor: COLORS.brand,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
