import React from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToiletCard } from '../components/ToiletCard';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { ToiletWithDistance } from '../types';

interface Props {
  onOpenDetail: (toilet: ToiletWithDistance) => void;
  onExploreMap: () => void;
}

export const SavedScreen: React.FC<Props> = ({
  onOpenDetail,
  onExploreMap,
}) => {
  const { theme, savedToilets } = useApp();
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
        <Text style={[styles.title, { color: theme.text }]}>
          Saved Toilets
        </Text>
        <Text style={[styles.subtitle, { color: theme.textMuted }]}>
          Available offline for instant emergency access
        </Text>
      </View>

      <FlatList
        data={savedToilets}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        renderItem={({ item }) => (
          <ToiletCard toilet={item} onPress={() => onOpenDetail(item)} />
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>🤍</Text>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              No saved loos yet
            </Text>
            <Text style={[styles.emptyDesc, { color: theme.textMuted }]}>
              Tap the heart icon on any reliable toilet to save it for instant offline access.
            </Text>
            <TouchableOpacity onPress={onExploreMap} style={styles.exploreBtn}>
              <Text style={styles.exploreBtnText}>Explore Nearby Map</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  subtitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 56,
  },
  emptyTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
  },
  emptyDesc: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 18,
  },
  exploreBtn: {
    backgroundColor: COLORS.brand,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
});
