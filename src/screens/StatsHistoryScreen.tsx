import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CategoryStats, Difficulty, GameHistoryEntry } from '../types/sudoku';
import { ALL_DIFFICULTIES, clearHistory } from '../storage/wallet';
import { formatTime } from './HomeScreen';

interface Props {
  stats: Record<Difficulty, CategoryStats>;
  history: GameHistoryEntry[];
  onHistoryCleared: () => void;
  onBack: () => void;
}

export const StatsHistoryScreen: React.FC<Props> = ({
  stats,
  history,
  onHistoryCleared,
  onBack,
}) => {
  const [selectedTab, setSelectedTab] = useState<'STATS' | 'HISTORY'>('STATS');
  const [selectedDiff, setSelectedDiff] = useState<Difficulty>('EASY');

  const current = stats[selectedDiff];
  const winRate =
    current.gamesStarted > 0
      ? `${Math.round((current.gamesWon / current.gamesStarted) * 100)}%`
      : '0%';
  const avgTimeSeconds =
    current.gamesWon > 0
      ? Math.round(current.totalWinTimeSeconds / current.gamesWon)
      : null;

  const statRows: { label: string; value: string; accent?: string }[] = [
    { label: 'Games Started', value: String(current.gamesStarted) },
    { label: 'Games Won', value: String(current.gamesWon), accent: '#00E676' },
    { label: 'Win Rate', value: winRate, accent: '#38BDF8' },
    { label: 'Wins With No Mistakes', value: String(current.flawlessWins), accent: '#D4AF37' },
    { label: 'Best Time', value: formatTime(current.bestTimeSeconds), accent: '#00E676' },
    { label: 'Average Time', value: formatTime(avgTimeSeconds) },
    { label: 'Current Win Streak', value: `${current.currentStreak} 🔥` },
    { label: 'Longest Win Streak', value: `${current.longestStreak} 🏆`, accent: '#FACC15' },
  ];

  const handleClearHistory = () => {
    Alert.alert('Clear Match History', 'Delete all recorded match logs?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: async () => {
          await clearHistory();
          onHistoryCleared();
        },
      },
    ]);
  };

  return (
    <View style={styles.wrapper}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={18} color="#F8FAFC" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Records</Text>
        <View style={{ width: 64 }} />
      </View>

      {/* Primary Switcher: Statistics vs History */}
      <View style={styles.topTabs}>
        <Pressable
          onPress={() => setSelectedTab('STATS')}
          style={[styles.topTab, selectedTab === 'STATS' && styles.topTabActive]}
        >
          <Text style={[styles.topTabText, selectedTab === 'STATS' && styles.topTabTextActive]}>
            STATISTICS
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setSelectedTab('HISTORY')}
          style={[styles.topTab, selectedTab === 'HISTORY' && styles.topTabActive]}
        >
          <Text style={[styles.topTabText, selectedTab === 'HISTORY' && styles.topTabTextActive]}>
            HISTORY ({history.length})
          </Text>
        </Pressable>
      </View>

      {selectedTab === 'STATS' ? (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Category Pills: DAILY, EASY, MEDIUM, HARD, EXPERT */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.diffPills}
          >
            {ALL_DIFFICULTIES.map((diff) => {
              const active = selectedDiff === diff;
              return (
                <Pressable
                  key={diff}
                  onPress={() => setSelectedDiff(diff)}
                  style={[styles.diffPill, active && styles.diffPillActive]}
                >
                  <Text style={[styles.diffPillText, active && styles.diffPillTextActive]}>
                    {diff}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* 8-Metric Breakdown Card */}
          <View style={styles.statsCard}>
            {statRows.map((item, idx) => (
              <View key={item.label}>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>{item.label}</Text>
                  <Text style={[styles.statValue, item.accent ? { color: item.accent } : null]}>
                    {item.value}
                  </Text>
                </View>
                {idx < statRows.length - 1 && <View style={styles.divider} />}
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {history.length > 0 && (
            <Pressable onPress={handleClearHistory} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Clear History</Text>
            </Pressable>
          )}

          {history.length === 0 ? (
            <Text style={styles.emptyText}>No completed or finished games yet.</Text>
          ) : (
            history.map((entry) => {
              const dateLabel = new Date(entry.playedAt).toLocaleDateString();
              return (
                <View key={entry.id} style={styles.historyCard}>
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.historyDiff}>{entry.difficulty}</Text>
                      <Text
                        style={[
                          styles.statusTag,
                          { color: entry.won ? '#00E676' : '#EF4444' },
                        ]}
                      >
                        {entry.won ? 'WON' : 'FAILED'}
                      </Text>
                    </View>
                    <Text style={styles.historyMeta}>
                      {dateLabel} • Time: {formatTime(entry.seconds)} • Mistakes: {entry.mistakes}/{entry.mistakesLimit}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.historyCoins}>+{entry.coinsEarned} 🪙</Text>
                    <Text style={styles.historyXp}>+{entry.xpEarned} XP</Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#0B0F17',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#131A29',
    borderRadius: 8,
  },
  backText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 13,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
  },
  topTabs: {
    flexDirection: 'row',
    margin: 16,
    backgroundColor: '#131A29',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  topTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  topTabActive: {
    backgroundColor: '#D4AF37',
  },
  topTabText: {
    color: '#94A3B8',
    fontWeight: '800',
    fontSize: 12,
  },
  topTabTextActive: {
    color: '#0B0F17',
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  diffPills: {
    gap: 8,
    paddingBottom: 14,
  },
  diffPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#131A29',
    borderWidth: 1,
    borderColor: '#263042',
  },
  diffPillActive: {
    backgroundColor: '#00E676',
    borderColor: '#00E676',
  },
  diffPillText: {
    color: '#CBD5E1',
    fontWeight: '800',
    fontSize: 12,
  },
  diffPillTextActive: {
    color: '#0B0F17',
  },
  statsCard: {
    backgroundColor: '#131A29',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  statLabel: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '600',
  },
  statValue: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '900',
  },
  divider: {
    height: 1,
    backgroundColor: '#1E293B',
  },
  clearBtn: {
    alignSelf: 'flex-end',
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  clearBtnText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    color: '#64748B',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
  },
  historyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#131A29',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  historyDiff: {
    color: '#F8FAFC',
    fontWeight: '800',
    fontSize: 14,
  },
  statusTag: {
    fontWeight: '900',
    fontSize: 11,
  },
  historyMeta: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
  },
  historyCoins: {
    color: '#D4AF37',
    fontWeight: '800',
    fontSize: 13,
  },
  historyXp: {
    color: '#00E676',
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },
});