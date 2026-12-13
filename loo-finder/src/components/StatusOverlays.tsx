import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS } from '../theme/tokens';

export const ToastBanner: React.FC = () => {
  const { toast, theme } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.toastWrap,
        { top: Math.max(16, insets.top + 8) },
      ]}
    >
      <View
        style={[
          styles.toast,
          {
            backgroundColor:
              theme.mode === 'dark' ? '#1E293B' : COLORS.navy,
          },
        ]}
      >
        <Text style={styles.icon}>{toast.icon}</Text>
        <Text style={styles.text}>{toast.message}</Text>
      </View>
    </View>
  );
};

export const OfflineBanner: React.FC = () => {
  const { isOffline, updateSettings, refreshNearbyToilets } = useApp();
  if (!isOffline) return null;

  return (
    <View style={styles.offlineBar}>
      <Text style={styles.offlineText}>
        📡 Offline mode • Showing cached & saved toilets
      </Text>
      <TouchableOpacity
        onPress={() => {
          updateSettings({ offlineSimulated: false });
          refreshNearbyToilets();
        }}
      >
        <Text style={styles.retryText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
  },
  toast: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  icon: {
    fontSize: 16,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  offlineBar: {
    backgroundColor: COLORS.caution,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offlineText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    color: '#0F172A',
    flex: 1,
  },
  retryText: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
    color: '#0F172A',
    textDecorationLine: 'underline',
    marginLeft: 8,
  },
});
