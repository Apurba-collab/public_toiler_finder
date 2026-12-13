import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { COLORS, FONTS, WEEKLY_CHALLENGE_TARGET } from '../theme/tokens';
import {
  LeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardScope,
} from '../types';

interface Props {
  onOpenPointsInfo: () => void;
  onOpenPublicProfile: (entry: LeaderboardEntry) => void;
}

export const LeaderboardScreen: React.FC<Props> = ({
  onOpenPointsInfo,
  onOpenPublicProfile,
}) => {
  const {
    theme,
    profile,
    userStats,
    getLeaderboard,
    refreshLeaderboardFromServer,
    settings,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [scope, setScope] = useState<LeaderboardScope>('nearby');

  useEffect(() => {
    refreshLeaderboardFromServer(period);
  }, [period, refreshLeaderboardFromServer]);

  const entries = getLeaderboard(period);
  const myIndex = entries.findIndex((e) => e.userId === profile.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : 1;
  const myEntry = entries[myIndex] ?? entries[0];
  const aboveEntry = myIndex > 0 ? entries[myIndex - 1] : null;
  const ptsToAbove = aboveEntry
    ? Math.max(1, aboveEntry.points - (myEntry?.points ?? 0))
    : null;

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  const podiumSlots = [
    {
      entry: top3[1],
      rank: 2,
      medal: '🥈',
      height: 88,
      bg: theme.mode === 'dark' ? '#1E293B' : '#E2E8F0',
      ring: '#CBD5E1',
    },
    {
      entry: top3[0],
      rank: 1,
      medal: '👑',
      height: 116,
      bg: theme.mode === 'dark' ? 'rgba(120, 53, 15, 0.45)' : '#FEF3C7',
      ring: '#FBBF24',
    },
    {
      entry: top3[2],
      rank: 3,
      medal: '🥉',
      height: 74,
      bg: theme.mode === 'dark' ? 'rgba(124, 45, 18, 0.4)' : '#FFEDD5',
      ring: '#FDBA74',
    },
  ];

  const weeklyProgressPct = Math.round(
    (userStats.weeklyChallengeDone / WEEKLY_CHALLENGE_TARGET) * 100
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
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
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              Community Heroes
            </Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              Verified visits keep our map clean & accurate
            </Text>
          </View>
          <TouchableOpacity
            onPress={onOpenPointsInfo}
            style={styles.helpBtn}
          >
            <Text style={styles.helpBtnText}>?</Text>
          </TouchableOpacity>
        </View>

        {/* Timeframe Segmented Tabs */}
        <View
          style={[styles.periodTabs, { backgroundColor: theme.cardMuted }]}
        >
          {(['weekly', 'monthly', 'alltime'] as LeaderboardPeriod[]).map((p) => {
            const active = period === p;
            const label =
              p === 'weekly'
                ? 'Weekly'
                : p === 'monthly'
                ? 'Monthly'
                : 'All-time';
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setPeriod(p)}
                style={[
                  styles.periodTab,
                  active && { backgroundColor: theme.card },
                ]}
              >
                <Text
                  style={[
                    styles.periodTabText,
                    { color: active ? theme.text : theme.textMuted },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Scope Pills & GPS Verified Badge */}
        <View style={styles.scopeRow}>
          <View style={styles.scopePills}>
            {(['nearby', 'city', 'global'] as LeaderboardScope[]).map((s) => {
              const active = scope === s;
              const label =
                s === 'nearby' ? 'Nearby' : s === 'city' ? 'City' : 'Global';
              return (
                <TouchableOpacity
                  key={s}
                  onPress={() => setScope(s)}
                  style={[
                    styles.scopePill,
                    {
                      backgroundColor: active ? COLORS.brand : theme.cardMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.scopeText,
                      { color: active ? '#FFFFFF' : theme.textSecondary },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.gpsBadge}>
            <Ionicons name="checkmark-circle" size={14} color={COLORS.open} />
            <Text style={[styles.gpsText, { color: theme.textMuted }]}>
              GPS Verified
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Weekly Challenge Banner */}
        <View style={styles.challengeCard}>
          <View style={styles.challengeTop}>
            <View style={styles.challengePill}>
              <Text style={styles.challengePillText}>WEEKLY CHALLENGE</Text>
            </View>
            <Text style={styles.challengeCounter}>
              {userStats.weeklyChallengeDone} / {WEEKLY_CHALLENGE_TARGET} Done
            </Text>
          </View>
          <Text style={styles.challengeTitle}>
            Rate {WEEKLY_CHALLENGE_TARGET} toilets this week, earn the Clean Scout badge!
          </Text>
          <View style={styles.challengeTrack}>
            <View
              style={[
                styles.challengeFill,
                { width: `${weeklyProgressPct}%` },
              ]}
            />
          </View>
        </View>

        {/* Top 3 Podium */}
        <View style={styles.podiumRow}>
          {podiumSlots.map((slot) => {
            if (!slot.entry) {
              return <View key={slot.rank} style={styles.podiumEmptySlot} />;
            }
            const u = slot.entry;
            return (
              <TouchableOpacity
                key={slot.rank}
                activeOpacity={0.85}
                onPress={() => onOpenPublicProfile(u)}
                style={styles.podiumCol}
              >
                <Text style={styles.podiumMedal}>{slot.medal}</Text>
                <View
                  style={[
                    styles.podiumAvatar,
                    { borderColor: slot.ring },
                  ]}
                >
                  <Text style={styles.podiumAvatarText}>
                    {u.avatarInitials}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.podiumName, { color: theme.text }]}
                >
                  {u.isCurrentUser ? 'You' : u.name.split(' ')[0]}
                </Text>
                <Text style={styles.podiumPts}>
                  {u.points.toLocaleString()} pts
                </Text>
                <View
                  style={[
                    styles.podiumBlock,
                    { height: slot.height, backgroundColor: slot.bg },
                  ]}
                >
                  <Text
                    style={[
                      styles.podiumRankText,
                      { color: theme.textMuted },
                    ]}
                  >
                    #{slot.rank}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Organic Pioneer Note when only current user is in local DB */}
        {entries.length <= 1 && (
          <View
            style={[
              styles.pioneerCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={styles.pioneerEmoji}>🌱</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.pioneerTitle, { color: theme.text }]}>
                Organic Leaderboard — No Fake Profiles
              </Text>
              <Text style={[styles.pioneerSub, { color: theme.textMuted }]}>
                {settings.syncServerUrl.trim()
                  ? 'Connected to community server. Rankings grow as real contributors add & rate restrooms.'
                  : 'Your points and rank grow organically from real visits, photos, and added restrooms. Connect a Community Sync Server in Profile to compete with nearby contributors.'}
              </Text>
            </View>
          </View>
        )}

        {/* Ranked List (4th onwards) */}
        {rest.map((u, idx) => (
          <TouchableOpacity
            key={u.userId}
            activeOpacity={0.85}
            onPress={() => onOpenPublicProfile(u)}
            style={[
              styles.rankRow,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.rankRowLeft}>
              <Text style={[styles.rankNum, { color: theme.textMuted }]}>
                #{idx + 4}
              </Text>
              <View
                style={[styles.rankAvatar, { backgroundColor: theme.cardMuted }]}
              >
                <Text style={[styles.rankAvatarText, { color: theme.text }]}>
                  {u.avatarInitials}
                </Text>
              </View>
              <View>
                <Text style={[styles.rankName, { color: theme.text }]}>
                  {u.name}
                </Text>
                <Text style={[styles.rankSub, { color: theme.textMuted }]}>
                  {u.level} • {u.streak}🔥 streak
                </Text>
              </View>
            </View>
            <Text style={styles.rankPts}>{u.points.toLocaleString()} pts</Text>
          </TouchableOpacity>
        ))}

        {/* Fair Play Anti-Abuse Note */}
        <View
          style={[
            styles.fairPlayCard,
            { backgroundColor: theme.cardMuted, borderColor: theme.border },
          ]}
        >
          <Text style={{ fontSize: 14 }}>🛡️</Text>
          <Text style={[styles.fairPlayText, { color: theme.textMuted }]}>
            Fair Play: Points are awarded only for real contributions and GPS-verified visits (within 50m), capped at 1 rating per toilet per day.
          </Text>
        </View>
      </ScrollView>

      {/* Sticky "Your Rank" Card */}
      <View style={styles.stickyRankWrap}>
        <View style={styles.stickyRankCard}>
          <View style={styles.stickyLeft}>
            <View style={styles.stickyRankBadge}>
              <Text style={styles.stickyRankNum}>#{myRank}</Text>
            </View>
            <View>
              <View style={styles.stickyNameRow}>
                <Text style={styles.stickyName}>
                  {profile.anonymousOnLeaderboard
                    ? 'Anonymous Scout'
                    : `You (${profile.name})`}
                </Text>
                <View style={styles.stickyLevelPill}>
                  <Text style={styles.stickyLevelText}>
                    {userStats.tier.current.name}
                  </Text>
                </View>
              </View>
              <Text style={styles.stickySub}>
                {(myEntry?.points ?? 0).toLocaleString()} pts •{' '}
                <Text style={{ color: '#FCD34D', fontFamily: FONTS.sansSemiBold }}>
                  {ptsToAbove !== null
                    ? `${ptsToAbove} pts to #${myRank - 1}`
                    : userStats.tier.next
                    ? `${userStats.tier.next.minPoints - userStats.totalPoints} pts to ${userStats.tier.next.name}`
                    : 'Top Tier Unlocked!'}
                </Text>
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => myEntry && onOpenPublicProfile(myEntry)}
            style={styles.stickyStatsBtn}
          >
            <Text style={styles.stickyStatsText}>Stats</Text>
          </TouchableOpacity>
        </View>
      </View>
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontFamily: FONTS.displayBold,
    fontSize: 20,
  },
  subtitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  helpBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 165, 164, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpBtnText: {
    fontFamily: FONTS.displayBold,
    fontSize: 16,
    color: COLORS.brand,
  },
  periodTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center',
  },
  periodTabText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scopePills: {
    flexDirection: 'row',
    gap: 6,
  },
  scopePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  scopeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gpsText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 11,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
    gap: 14,
  },
  challengeCard: {
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#0D9488',
  },
  challengeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  challengePill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  challengePillText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  challengeCounter: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  challengeTitle: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
    marginBottom: 10,
  },
  challengeTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0,0,0,0.2)',
    overflow: 'hidden',
  },
  challengeFill: {
    height: '100%',
    backgroundColor: '#FCD34D',
    borderRadius: 4,
  },
  podiumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingTop: 12,
  },
  podiumEmptySlot: {
    flex: 1,
  },
  podiumCol: {
    flex: 1,
    alignItems: 'center',
  },
  podiumMedal: {
    fontSize: 18,
    marginBottom: 4,
  },
  podiumAvatar: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.navy,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  podiumAvatarText: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 14,
  },
  podiumName: {
    fontFamily: FONTS.sansBold,
    fontSize: 12,
  },
  podiumPts: {
    fontFamily: FONTS.sansBold,
    fontSize: 11,
    color: COLORS.brand,
    marginBottom: 6,
  },
  podiumBlock: {
    width: '100%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  podiumRankText: {
    fontFamily: FONTS.displayExtraBold,
    fontSize: 18,
  },
  pioneerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  pioneerEmoji: {
    fontSize: 20,
  },
  pioneerTitle: {
    fontFamily: FONTS.displayBold,
    fontSize: 13,
  },
  pioneerSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  rankRow: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rankNum: {
    width: 26,
    textAlign: 'center',
    fontFamily: FONTS.displayBold,
    fontSize: 12,
  },
  rankAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankAvatarText: {
    fontFamily: FONTS.displayBold,
    fontSize: 12,
  },
  rankName: {
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  rankSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  rankPts: {
    fontFamily: FONTS.displayBold,
    fontSize: 12,
    color: COLORS.brand,
  },
  fairPlayCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  fairPlayText: {
    flex: 1,
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    lineHeight: 16,
  },
  stickyRankWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
  },
  stickyRankCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  stickyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  stickyRankBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyRankNum: {
    color: '#FFFFFF',
    fontFamily: FONTS.displayBold,
    fontSize: 13,
  },
  stickyNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stickyName: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansBold,
    fontSize: 13,
  },
  stickyLevelPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  stickyLevelText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 10,
  },
  stickySub: {
    color: '#CBD5E1',
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
  stickyStatsBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  stickyStatsText: {
    color: '#FFFFFF',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
});
