import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';
import { MainTab } from '../types';

interface Props {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

const TABS: {
  id: MainTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'map', label: 'Map', icon: 'map-outline', activeIcon: 'map' },
  { id: 'list', label: 'List', icon: 'list-outline', activeIcon: 'list' },
  { id: 'rank', label: 'Rank', icon: 'trophy-outline', activeIcon: 'trophy' },
  { id: 'saved', label: 'Saved', icon: 'heart-outline', activeIcon: 'heart' },
  {
    id: 'profile',
    label: 'Profile',
    icon: 'person-outline',
    activeIcon: 'person',
  },
];

export const BottomNav: React.FC<Props> = ({ activeTab, onSelectTab }) => {
  const { theme } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.navBg,
          borderTopColor: theme.border,
          paddingBottom: Math.max(8, insets.bottom),
          height: 66 + Math.max(8, insets.bottom),
        },
      ]}
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const color = isActive ? COLORS.brand : theme.textMuted;
        return (
          <TouchableOpacity
            key={tab.id}
            activeOpacity={0.75}
            onPress={() => onSelectTab(tab.id)}
            style={styles.tabBtn}
          >
            <Ionicons
              name={isActive ? tab.activeIcon : tab.icon}
              size={22}
              color={color}
            />
            <Text
              style={[
                styles.label,
                {
                  color,
                  fontFamily: isActive ? FONTS.sansBold : FONTS.sansSemiBold,
                },
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingHorizontal: 6,
    paddingTop: 6,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  label: {
    fontSize: 10,
    marginTop: 2,
  },
});
