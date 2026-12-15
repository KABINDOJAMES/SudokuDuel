import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  CategoryStats,
  Difficulty,
  SavedGameSession,
  WalletData,
} from '../types/sudoku';
import { getDifficultyRewards, getTodayDateKey } from '../engine/sudoku';
import { getLevelProgress, saveWallet } from '../storage/wallet';

interface Props {
  wallet: WalletData;
  savedGames: Partial<Record<Difficulty, SavedGameSession>>;
  stats: Record<Difficulty, CategoryStats>;
  onWalletUpdated: (w: WalletData) => void;
  onStartGame: (difficulty: Difficulty, resumeSession?: SavedGameSession) => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
}

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.anotech.sudokuduel';

export function formatTime(sec: number | null): string {
  if (sec === null) return '--:--';
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const HomeScreen: React.FC<Props> = ({
  wallet,
  savedGames,
  stats,
  onWalletUpdated,
  onStartGame,
  onOpenSettings,
  onOpenStats,
}) => {
  const today = getTodayDateKey();
  const dailyDone = wallet.dailyPuzzleCompletedDate === today;
  const dailyGiftClaimed = wallet.lastDailyClaimDate === today;
  const { currentLevelXp, xpNeeded, progressPercent } = getLevelProgress(wallet.xp);

  const handleShareApp = async () => {
    try {
      await Share.share({
        message: `Challenge your brain with Sudoku Duel 2027! Play Daily Challenges, Classic & Expert boards offline:\n${PLAY_STORE_URL}`,
      });
    } catch {
      // Cancelled
    }
  };

  const handleRateApp = async () => {
    try {
      const marketUrl = 'market://details?id=com.anotech.sudokuduel';
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : PLAY_STORE_URL);
    } catch {
      Alert.alert('Rate Sudoku Duel', 'Thank you for supporting Anotech Digital Solutions!');
    }
  };

  const handleClaimDailyGift = async () => {
    if (dailyGiftClaimed) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const updated = await saveWallet({
      ...wallet,
      coins: wallet.coins + 300,
      lastDailyClaimDate: today,
    });
    onWalletUpdated(updated);
    Alert.alert('Daily Gift Claimed!', '+300 Coins added to your wallet.');
  };

  const handleModePress = (diff: Difficulty) => {
    if (diff === 'DAILY' && dailyDone) {
      Alert.alert(
        'Daily Challenge Completed',
        'You have already completed today’s Daily Challenge! Come back tomorrow for a new puzzle and fresh rewards.'
      );
      return;
    }

    const existing = savedGames[diff];
    if (!existing) {
      onStartGame(diff);
      return;
    }

    Alert.alert(
      `${diff} Game in Progress`,
      `You have a paused ${diff} game at ${formatTime(existing.seconds)}. What would you like to do?`,
      [
        {
          text: 'Resume Paused Game',
          onPress: () => onStartGame(diff, existing),
        },
        {
          text: 'Start Fresh Board',
          style: 'destructive',
          onPress: () => onStartGame(diff),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const modeConfigs: { diff: Difficulty; label: string; accent: string }[] = [
    { diff: 'EASY', label: 'EASY SUDOKU', accent: '#38BDF8' },
    { diff: 'MEDIUM', label: 'MEDIUM SUDOKU', accent: '#00E676' },
    { diff: 'HARD', label: 'HARD SUDOKU', accent: '#F59E0B' },
    { diff: 'EXPERT', label: 'EXPERT SUDOKU', accent: '#F43F5E' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Top Header Row */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleLine}>
            <Text style={styles.appTitle}>Sudoku Duel </Text>
            <Text style={styles.appYear}>2027</Text>
          </View>
          <Text style={styles.subtitle}>
            Lvl {wallet.level} • {currentLevelXp}/{xpNeeded} XP • 🪙 {wallet.coins.toLocaleString()}
          </Text>
        </View>

        <View style={styles.iconActions}>
          <Pressable onPress={handleShareApp} style={styles.iconBox}>
            <Ionicons name="share-social-outline" size={19} color="#38BDF8" />
          </Pressable>
          <Pressable onPress={handleRateApp} style={styles.iconBox}>
            <Ionicons name="star" size={19} color="#FACC15" />
          </Pressable>
          <Pressable onPress={onOpenSettings} style={styles.iconBox}>
            <Ionicons name="settings-outline" size={19} color="#00E676" />
          </Pressable>
        </View>
      </View>

      {/* XP Progress Strip + Quick Stats Button */}
      <View style={styles.progressRow}>
        <View style={styles.xpTrack}>
          <View style={[styles.xpFill, { width: `${progressPercent}%` }]} />
        </View>
        <Pressable onPress={onOpenStats} style={styles.statsChip}>
          <Ionicons name="stats-chart" size={13} color="#D4AF37" />
          <Text style={styles.statsChipText}>STATS & HISTORY</Text>
        </Pressable>
      </View>

      {/* Daily Check-In Gift */}
      <View style={styles.rewardCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rewardLabel}>DAILY CHECK-IN</Text>
          <Text style={styles.rewardTitle}>Free Daily Coin Gift</Text>
          <Text style={styles.rewardDesc}>
            {dailyGiftClaimed
              ? 'Come back tomorrow for your next +300 coins'
              : 'Claim +300 coins for hints & extra lives'}
          </Text>
        </View>
        <Pressable
          onPress={handleClaimDailyGift}
          disabled={dailyGiftClaimed}
          style={[styles.goldBtn, dailyGiftClaimed && styles.claimedBtn]}
        >
          <Text style={[styles.goldBtnText, dailyGiftClaimed && { color: '#94A3B8' }]}>
            {dailyGiftClaimed ? 'CLAIMED ✓' : '+300 🪙'}
          </Text>
        </Pressable>
      </View>

      {/* Daily Challenge Card */}
      <Pressable
        onPress={() => handleModePress('DAILY')}
        style={[styles.dailyCard, dailyDone && { opacity: 0.72, borderColor: '#334155' }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.badgeText, dailyDone && { color: '#94A3B8' }]}>
            TODAY'S GLOBAL SEED • {today}
          </Text>
          <Text style={styles.cardTitle}>Daily Challenge</Text>
          <Text style={styles.cardSub}>
            {dailyDone
              ? 'Completed! Come back tomorrow for a new puzzle'
              : 'Reward: +250 Coins & +100 XP'}
          </Text>
        </View>
        <View style={[styles.greenTag, dailyDone && { backgroundColor: '#1E293B' }]}>
          <Text style={[styles.greenTagText, dailyDone && { color: '#94A3B8' }]}>
            {dailyDone ? 'DONE ✓' : 'PLAY'}
          </Text>
        </View>
      </Pressable>

      {/* Classic Modes (Easy, Medium, Hard, Expert) */}
      <Text style={styles.sectionHeader}>CLASSIC SOLO MODES</Text>

      {modeConfigs.map(({ diff, label, accent }) => {
        const reward = getDifficultyRewards(diff);
        const catStats = stats[diff];

        return (
          <Pressable
            key={diff}
            onPress={() => handleModePress(diff)}
            style={[styles.modeCard, { borderLeftWidth: 3, borderLeftColor: accent }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.modeTitle}>{label}</Text>
              <Text style={styles.modeMeta}>
                Best: {formatTime(catStats.bestTimeSeconds)} • Won: {catStats.gamesWon} • +{reward.coins} 🪙 / +{reward.xp} XP
              </Text>
            </View>
            <View style={styles.playPill}>
              <Text style={[styles.playPillText, { color: accent }]}>PLAY</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 36,
    backgroundColor: '#0B0F17',
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  appTitle: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '900',
  },
  appYear: {
    color: '#00E676',
    fontSize: 22,
    fontWeight: '900',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  iconActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#131A29',
    borderWidth: 1,
    borderColor: '#263042',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  xpTrack: {
    flex: 1,
    height: 7,
    backgroundColor: '#1E293B',
    borderRadius: 4,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: '#00E676',
    borderRadius: 4,
  },
  statsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#161F30',
    borderWidth: 1,
    borderColor: '#D4AF37',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statsChipText: {
    color: '#D4AF37',
    fontSize: 10,
    fontWeight: '800',
  },
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161F30',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D4AF37',
    marginBottom: 14,
    gap: 12,
  },
  rewardLabel: {
    color: '#D4AF37',
    fontSize: 10,
    fontWeight: '800',
  },
  rewardTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  rewardDesc: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  goldBtn: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 10,
  },
  claimedBtn: {
    backgroundColor: '#1E293B',
  },
  goldBtnText: {
    color: '#0B0F17',
    fontWeight: '900',
    fontSize: 12,
  },
  dailyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#112224',
    borderWidth: 1,
    borderColor: '#00E676',
    borderRadius: 14,
    padding: 15,
    marginBottom: 20,
  },
  badgeText: {
    color: '#00E676',
    fontSize: 10,
    fontWeight: '800',
  },
  cardTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  cardSub: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  greenTag: {
    backgroundColor: '#00E676',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  greenTagText: {
    color: '#0B0F17',
    fontWeight: '900',
    fontSize: 12,
  },
  sectionHeader: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  modeCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#131A29',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  modeTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
  },
  modeMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
  },
  playPill: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  playPillText: {
    fontWeight: '900',
    fontSize: 12,
  },
});