import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { buildCurrentUserLeaderboardEntry, getInitials } from '../services/gamification';
import { COLORS, FONTS } from '../theme/tokens';
import { LeaderboardEntry } from '../types';

interface Props {
  onOpenPointsInfo: () => void;
  onOpenPublicProfile: (entry: LeaderboardEntry) => void;
}

export const ProfileScreen: React.FC<Props> = ({
  onOpenPointsInfo,
  onOpenPublicProfile,
}) => {
  const {
    theme,
    profile,
    settings,
    userStats,
    pointEvents,
    updateProfile,
    updateSettings,
    toggleTheme,
    getLeaderboard,
    setShowOnboarding,
    resetAllLocalData,
    showToast,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [serverInput, setServerInput] = useState(settings.syncServerUrl);
  const [editingServer, setEditingServer] = useState(false);

  const leaderboard = getLeaderboard('alltime');
  const myIndex = leaderboard.findIndex((e) => e.userId === profile.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : 1;

  const joinedDate = new Date(profile.joinedAt).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });

  const handleSaveProfile = () => {
    const cleanName = draftName.trim() || 'Explorer';
    const cleanHandle = draftHandle.trim().startsWith('@')
      ? draftHandle.trim()
      : `@${draftHandle.trim() || 'explorer'}`;
    updateProfile({ name: cleanName, handle: cleanHandle });
    setEditingName(false);
    showToast('Profile updated', '✨');
  };

  const handleSaveServerUrl = () => {
    updateSettings({ syncServerUrl: serverInput.trim() });
    setEditingServer(false);
    showToast(
      serverInput.trim()
        ? 'Community sync server saved'
        : 'Running in local-first mode',
      '🔗'
    );
  };

  const confirmReset = () => {
    Alert.alert(
      'Reset Local Data',
      'This clears your locally saved toilets, reviews, points, and profile. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => resetAllLocalData() },
      ]
    );
  };

  const currentUserCard = buildCurrentUserLeaderboardEntry(
    profile,
    pointEvents,
    'alltime'
  );

  const tier = userStats.tier;
  const progressPct = Math.round(tier.progress * 100);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={{ paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Hero */}
      <View
        style={[
          styles.hero,
          {
            backgroundColor: theme.card,
            borderBottomColor: theme.border,
            paddingTop: Math.max(14, insets.top + 8),
          },
        ]}
      >
        <View style={styles.heroTop}>
          <View style={styles.avatarRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(profile.name)}</Text>
              <View
                style={[styles.tierIconBadge, { backgroundColor: theme.card }]}
              >
                <Text style={{ fontSize: 14 }}>{tier.current.icon}</Text>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text
                  numberOfLines={1}
                  style={[styles.name, { color: theme.text }]}
                >
                  {profile.name}
                </Text>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>{tier.current.name}</Text>
                </View>
              </View>
              <Text style={[styles.memberMeta, { color: theme.textMuted }]}>
                {profile.handle} • Joined {joinedDate} • Rank #{myRank}
              </Text>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <TouchableOpacity
              onPress={() => onOpenPublicProfile(currentUserCard)}
              style={styles.publicBtn}
            >
              <Text style={styles.publicBtnText}>Public Card</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setDraftName(profile.name);
                setDraftHandle(profile.handle);
                setEditingName((v) => !v);
              }}
              style={[styles.editBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={[styles.editBtnText, { color: theme.textSecondary }]}>
                {editingName ? 'Cancel' : 'Edit'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {editingName && (
          <View
            style={[
              styles.editBox,
              { backgroundColor: theme.cardMuted, borderColor: theme.border },
            ]}
          >
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Display Name"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.card, color: theme.text, borderColor: theme.border },
              ]}
            />
            <TextInput
              value={draftHandle}
              onChangeText={setDraftHandle}
              placeholder="@handle"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                { backgroundColor: theme.card, color: theme.text, borderColor: theme.border },
              ]}
            />
            <TouchableOpacity onPress={handleSaveProfile} style={styles.saveEditBtn}>
              <Text style={styles.saveEditBtnText}>Save Profile</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Level Progress */}
        <View
          style={[
            styles.progressCard,
            { backgroundColor: theme.cardMuted, borderColor: theme.border },
          ]}
        >
          <View style={styles.progressHeader}>
            <Text style={[styles.progressText, { color: theme.text }]}>
              {tier.next ? (
                <>
                  {userStats.totalPoints} / {tier.next.minPoints} pts to{' '}
                  <Text style={{ color: COLORS.brand }}>{tier.next.name}</Text>
                </>
              ) : (
                `${userStats.totalPoints} pts • Legend Tier Reached!`
              )}
            </Text>
            <Text style={[styles.progressPct, { color: theme.textMuted }]}>
              {progressPct}%
            </Text>
          </View>
          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor:
                  theme.mode === 'dark' ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View
              style={[styles.progressFill, { width: `${progressPct}%` }]}
            />
          </View>
        </View>

        {/* 5 Real Contribution Stats */}
        <View style={styles.statsGrid}>
          {[
            { label: 'Added', value: String(userStats.added) },
            { label: 'Ratings', value: String(userStats.ratings) },
            { label: 'Photos', value: String(userStats.photos) },
            { label: 'Helpful', value: String(userStats.helpful) },
          ].map((stat) => (
            <View
              key={stat.label}
              style={[styles.statBox, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={[styles.statNum, { color: theme.text }]}>
                {stat.value}
              </Text>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                {stat.label}
              </Text>
            </View>
          ))}
          <View style={[styles.statBox, styles.streakBox]}>
            <Text style={styles.streakNum}>{userStats.streak}🔥</Text>
            <Text style={styles.streakLabel}>Streak</Text>
          </View>
        </View>
      </View>

      {/* Badges & Milestones */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Badges & Milestones
          </Text>
          <TouchableOpacity onPress={onOpenPointsInfo}>
            <Text style={styles.sectionLink}>View All Rules</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.badgesGrid}>
          {userStats.unlockedBadges.slice(0, 4).map((b) => (
            <View
              key={b.id}
              style={[
                styles.badgeCard,
                {
                  backgroundColor: theme.card,
                  borderColor: b.unlocked ? 'rgba(14,165,164,0.4)' : theme.border,
                  opacity: b.unlocked ? 1 : 0.55,
                },
              ]}
            >
              <Text style={styles.badgeEmoji}>{b.icon}</Text>
              <Text
                numberOfLines={1}
                style={[styles.badgeName, { color: theme.text }]}
              >
                {b.name}
              </Text>
              <Text
                style={[
                  styles.badgeStatus,
                  { color: b.unlocked ? COLORS.open : theme.textMuted },
                ]}
              >
                {b.unlocked ? 'Unlocked' : b.requirement}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Settings List */}
      <View style={styles.section}>
        <View
          style={[
            styles.settingsCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          {/* Anonymous Leaderboard Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: theme.text }]}>
                Appear anonymously on leaderboard
              </Text>
              <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                Show as "Anonymous Scout"
              </Text>
            </View>
            <Switch
              value={profile.anonymousOnLeaderboard}
              onValueChange={(val) => {
                updateProfile({ anonymousOnLeaderboard: val });
                showToast('Privacy preference updated', '🔒');
              }}
              trackColor={{ false: '#CBD5E1', true: COLORS.brand }}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Dark Mode Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: theme.text }]}>
                Appearance
              </Text>
              <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                Current: {settings.theme === 'dark' ? 'Dark mode' : 'Light mode'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={toggleTheme}
              style={[styles.pillBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={[styles.pillBtnText, { color: theme.text }]}>
                {settings.theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Distance Units */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: theme.text }]}>
                Distance Units
              </Text>
              <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                Walking distance display
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                const nextUnit =
                  settings.distanceUnit === 'metric' ? 'imperial' : 'metric';
                updateSettings({ distanceUnit: nextUnit });
                showToast(
                  nextUnit === 'metric'
                    ? 'Switched to Meters / km'
                    : 'Switched to Feet / miles',
                  '📏'
                );
              }}
              style={[styles.pillBtn, { backgroundColor: theme.cardMuted }]}
            >
              <Text style={[styles.pillBtnText, { color: theme.text }]}>
                {settings.distanceUnit === 'metric' ? 'Meters / km' : 'Feet / mi'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Offline Mode Simulation */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: theme.text }]}>
                Offline Cached Mode
              </Text>
              <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                Use locally cached & saved restrooms only
              </Text>
            </View>
            <Switch
              value={settings.offlineSimulated}
              onValueChange={(val) => updateSettings({ offlineSimulated: val })}
              trackColor={{ false: '#CBD5E1', true: COLORS.caution }}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Optional Community Sync Server */}
          <View style={styles.settingRowCol}>
            <View style={styles.settingRowInner}>
              <View style={styles.settingTextCol}>
                <Text style={[styles.settingTitle, { color: theme.text }]}>
                  Community Sync Server
                </Text>
                <Text style={[styles.settingSub, { color: theme.textMuted }]}>
                  {settings.syncServerUrl.trim()
                    ? settings.syncServerUrl
                    : 'Optional: share toilets & leaderboard across devices'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setServerInput(settings.syncServerUrl);
                  setEditingServer((v) => !v);
                }}
                style={[styles.pillBtn, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.pillBtnText, { color: theme.text }]}>
                  {editingServer ? 'Close' : 'Configure'}
                </Text>
              </TouchableOpacity>
            </View>
            {editingServer && (
              <View style={{ marginTop: 10, gap: 8 }}>
                <TextInput
                  value={serverInput}
                  onChangeText={setServerInput}
                  placeholder="http://192.168.1.10:3001"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.inputBg,
                      color: theme.text,
                      borderColor: theme.border,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={handleSaveServerUrl}
                  style={styles.saveEditBtn}
                >
                  <Text style={styles.saveEditBtnText}>Save Server URL</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={[styles.divider, { backgroundColor: theme.border }]} />

          {/* Replay Onboarding & Reset */}
          <View style={styles.settingRow}>
            <TouchableOpacity onPress={() => setShowOnboarding(true)}>
              <Text style={[styles.settingTitle, { color: COLORS.brand }]}>
                Replay Onboarding Tour
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={confirmReset}>
              <Text style={[styles.settingTitle, { color: COLORS.closed }]}>
                Reset Data
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomWidth: 1,
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 22,
  },
  tierIconBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    borderRadius: 12,
    padding: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
    flexShrink: 1,
  },
  levelBadge: {
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  levelBadgeText: {
    color: COLORS.brand,
    fontFamily: FONTS.sansBold,
    fontSize: 11,
  },
  memberMeta: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
  publicBtn: {
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignItems: 'center',
  },
  publicBtnText: {
    color: COLORS.brand,
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
  },
  editBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
  },
  editBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  input: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
  },
  saveEditBtn: {
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  progressCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  progressPct: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  progressTrack: {
    height: 9,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.brand,
    borderRadius: 5,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  statBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
  },
  statLabel: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
    marginTop: 1,
  },
  streakBox: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  streakNum: {
    fontFamily: FONTS.displayBold,
    fontSize: 15,
    color: COLORS.amber,
  },
  streakLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10,
    color: COLORS.amber,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  sectionLink: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  badgesGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  badgeCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  badgeEmoji: {
    fontSize: 22,
    marginBottom: 4,
  },
  badgeName: {
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    textAlign: 'center',
  },
  badgeStatus: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 9,
    marginTop: 2,
    textAlign: 'center',
  },
  settingsCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingRowCol: {
    padding: 14,
  },
  settingRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingTextCol: {
    flex: 1,
  },
  settingTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  settingSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
  pillBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  pillBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  divider: {
    height: 1,
  },
});
