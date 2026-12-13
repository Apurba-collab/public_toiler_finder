import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useApp } from '../context/AppContext';
import { COLORS, FILTERS, FONTS } from '../theme/tokens';

export const FilterChipsRow: React.FC = () => {
  const { activeFilters, toggleFilter, theme } = useApp();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {FILTERS.map((f) => {
        const active = activeFilters.includes(f.id);
        return (
          <TouchableOpacity
            key={f.id}
            activeOpacity={0.8}
            onPress={() => toggleFilter(f.id)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? COLORS.brand : theme.card,
                borderColor: active ? COLORS.brand : theme.border,
              },
            ]}
          >
            <Text style={styles.icon}>{f.icon}</Text>
            <Text
              style={[
                styles.label,
                { color: active ? '#FFFFFF' : theme.text },
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  icon: {
    fontSize: 12,
  },
  label: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
});
