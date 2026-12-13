import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomNav } from './src/components/BottomNav';
import { OfflineBanner, ToastBanner } from './src/components/StatusOverlays';
import { AppProvider, useApp } from './src/context/AppContext';
import { AddToiletModal } from './src/modals/AddToiletModal';
import {
  OnboardingModal,
  PointsInfoModal,
  PublicProfileModal,
} from './src/modals/InfoModals';
import { NavigationModal } from './src/modals/NavigationModal';
import { RatingModal } from './src/modals/RatingModal';
import { ToiletDetailModal } from './src/modals/ToiletDetailModal';
import { LeaderboardScreen } from './src/screens/LeaderboardScreen';
import { ListScreen } from './src/screens/ListScreen';
import { MapScreen } from './src/screens/MapScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SavedScreen } from './src/screens/SavedScreen';
import { COLORS } from './src/theme/tokens';
import { LeaderboardEntry, MainTab, ToiletWithDistance } from './src/types';

const LooFinderShell: React.FC = () => {
  const {
    ready,
    theme,
    toilets,
    startVisitNavigation,
  } = useApp();

  const [activeTab, setActiveTab] = useState<MainTab>('map');
  const [detailToiletId, setDetailToiletId] = useState<string | null>(null);
  const [navToiletId, setNavToiletId] = useState<string | null>(null);
  const [ratingToiletId, setRatingToiletId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [reportToiletId, setReportToiletId] = useState<string | null>(null);
  const [pointsInfoOpen, setPointsInfoOpen] = useState(false);
  const [publicProfile, setPublicProfile] = useState<LeaderboardEntry | null>(
    null
  );

  if (!ready) {
    return (
      <View
        style={[
          styles.loadingWrap,
          { backgroundColor: theme.background },
        ]}
      >
        <ActivityIndicator size="large" color={COLORS.brand} />
      </View>
    );
  }

  const findToilet = (id: string | null): ToiletWithDistance | null =>
    id ? toilets.find((t) => t.id === id) ?? null : null;

  const handleOpenDetail = (t: ToiletWithDistance) => setDetailToiletId(t.id);
  const handleStartNavigation = (t: ToiletWithDistance) => {
    startVisitNavigation(t);
    setNavToiletId(t.id);
  };
  const handleOpenRating = (t: ToiletWithDistance) => setRatingToiletId(t.id);
  const handleOpenAdd = () => {
    setReportToiletId(null);
    setAddModalOpen(true);
  };
  const handleOpenReport = (t: ToiletWithDistance) => {
    setDetailToiletId(null);
    setReportToiletId(t.id);
    setAddModalOpen(true);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />

      <OfflineBanner />
      <ToastBanner />

      <View style={styles.screenWrap}>
        {activeTab === 'map' && (
          <MapScreen
            onOpenDetail={handleOpenDetail}
            onStartNavigation={handleStartNavigation}
            onOpenRating={handleOpenRating}
            onOpenAddToilet={handleOpenAdd}
            onOpenLeaderboard={() => setActiveTab('rank')}
          />
        )}
        {activeTab === 'list' && (
          <ListScreen
            onOpenDetail={handleOpenDetail}
            onOpenAddToilet={handleOpenAdd}
          />
        )}
        {activeTab === 'rank' && (
          <LeaderboardScreen
            onOpenPointsInfo={() => setPointsInfoOpen(true)}
            onOpenPublicProfile={(entry) => setPublicProfile(entry)}
          />
        )}
        {activeTab === 'saved' && (
          <SavedScreen
            onOpenDetail={handleOpenDetail}
            onExploreMap={() => setActiveTab('map')}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileScreen
            onOpenPointsInfo={() => setPointsInfoOpen(true)}
            onOpenPublicProfile={(entry) => setPublicProfile(entry)}
          />
        )}
      </View>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Modals & Flows */}
      <ToiletDetailModal
        toilet={findToilet(detailToiletId)}
        visible={detailToiletId !== null}
        onClose={() => setDetailToiletId(null)}
        onOpenRating={(t) => {
          setDetailToiletId(null);
          handleOpenRating(t);
        }}
        onOpenReport={handleOpenReport}
        onStartNavigation={handleStartNavigation}
      />

      <NavigationModal
        toilet={findToilet(navToiletId)}
        visible={navToiletId !== null}
        onClose={() => setNavToiletId(null)}
        onArriveAndRate={(t) => handleOpenRating(t)}
      />

      <RatingModal
        toilet={findToilet(ratingToiletId)}
        visible={ratingToiletId !== null}
        onClose={() => setRatingToiletId(null)}
      />

      <AddToiletModal
        visible={addModalOpen}
        reportToilet={findToilet(reportToiletId)}
        onClose={() => {
          setAddModalOpen(false);
          setReportToiletId(null);
        }}
      />

      <PointsInfoModal
        visible={pointsInfoOpen}
        onClose={() => setPointsInfoOpen(false)}
      />

      <PublicProfileModal
        entry={publicProfile}
        visible={publicProfile !== null}
        onClose={() => setPublicProfile(null)}
      />

      <OnboardingModal />
    </View>
  );
};

export default function App() {
  const [fontsLoaded] = useFonts({
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={COLORS.brand} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <LooFinderShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  screenWrap: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
});
