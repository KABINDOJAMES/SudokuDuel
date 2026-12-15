import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CategoryStats,
  Difficulty,
  GameHistoryEntry,
  GameSettings,
  SavedGameSession,
  WalletData,
} from '../types/sudoku';
import { getDifficultyRewards, getTodayDateKey } from '../engine/sudoku';

const WALLET_KEY = '@sudoku_duel_wallet_v2';
const SETTINGS_KEY = '@sudoku_duel_settings_v1';
const SAVED_GAMES_KEY = '@sudoku_duel_saved_games_v1';
const STATS_KEY = '@sudoku_duel_stats_v1';
const HISTORY_KEY = '@sudoku_duel_history_v1';

export const XP_PER_LEVEL = 250;
export const ALL_DIFFICULTIES: Difficulty[] = ['DAILY', 'EASY', 'MEDIUM', 'HARD', 'EXPERT'];

const DEFAULT_WALLET: WalletData = {
  coins: 500,
  xp: 0,
  level: 1,
  streak: 0,
  lastDailyClaimDate: null,
  dailyPuzzleCompletedDate: null,
  version: 1,
};

export const DEFAULT_SETTINGS: GameSettings = {
  vibrate: true,
  showTimer: true,
  autoComplete: true,
  highlightNotes: true,
  mistakesLimit: 3,
};

export const EMPTY_CATEGORY_STATS: CategoryStats = {
  gamesStarted: 0,
  gamesWon: 0,
  flawlessWins: 0,
  bestTimeSeconds: null,
  totalWinTimeSeconds: 0,
  currentStreak: 0,
  longestStreak: 0,
};

export function getLevelProgress(xp: number) {
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const currentLevelXp = xp % XP_PER_LEVEL;
  const progressPercent = Math.min(100, (currentLevelXp / XP_PER_LEVEL) * 100);
  return {
    level,
    currentLevelXp,
    xpNeeded: XP_PER_LEVEL,
    progressPercent,
  };
}

// --- WALLET ---
export async function loadWallet(): Promise<WalletData> {
  try {
    const raw = await AsyncStorage.getItem(WALLET_KEY);
    if (!raw) return DEFAULT_WALLET;
    return { ...DEFAULT_WALLET, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_WALLET;
  }
}

export async function saveWallet(updated: WalletData): Promise<WalletData> {
  const next: WalletData = {
    ...updated,
    level: Math.floor(updated.xp / XP_PER_LEVEL) + 1,
    version: updated.version + 1,
  };
  await AsyncStorage.setItem(WALLET_KEY, JSON.stringify(next));
  return next;
}

export async function addCoinsAndXp(coinsDelta: number, xpDelta = 0): Promise<WalletData> {
  const current = await loadWallet();
  return saveWallet({
    ...current,
    coins: Math.max(0, current.coins + coinsDelta),
    xp: current.xp + xpDelta,
  });
}

// --- SETTINGS ---
export async function loadSettings(): Promise<GameSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: GameSettings): Promise<GameSettings> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return settings;
}

// --- PAUSED / IN-PROGRESS GAMES (KEYED BY DIFFICULTY) ---
export async function loadSavedGames(): Promise<Partial<Record<Difficulty, SavedGameSession>>> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_GAMES_KEY);
    if (!raw) return {};
    const parsed: Partial<Record<Difficulty, SavedGameSession>> = JSON.parse(raw);

    // Expire yesterday's unfinished Daily Challenge if the date has changed
    const today = getTodayDateKey();
    if (parsed.DAILY && parsed.DAILY.dateKey && parsed.DAILY.dateKey !== today) {
      delete parsed.DAILY;
      await AsyncStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(parsed));
    }

    return parsed;
  } catch {
    return {};
  }
}

export async function saveGameSession(session: SavedGameSession): Promise<void> {
  const all = await loadSavedGames();
  all[session.difficulty] = {
    ...session,
    updatedAt: new Date().toISOString(),
    dateKey: session.difficulty === 'DAILY' ? getTodayDateKey() : session.dateKey,
  };
  await AsyncStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(all));
}

export async function clearSavedGameSession(difficulty: Difficulty): Promise<void> {
  const all = await loadSavedGames();
  delete all[difficulty];
  await AsyncStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(all));
}

// --- STATISTICS & HISTORY ---
export async function loadAllStats(): Promise<Record<Difficulty, CategoryStats>> {
  const base: Record<Difficulty, CategoryStats> = {
    DAILY: { ...EMPTY_CATEGORY_STATS },
    EASY: { ...EMPTY_CATEGORY_STATS },
    MEDIUM: { ...EMPTY_CATEGORY_STATS },
    HARD: { ...EMPTY_CATEGORY_STATS },
    EXPERT: { ...EMPTY_CATEGORY_STATS },
  };
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    for (const diff of ALL_DIFFICULTIES) {
      if (parsed[diff]) {
        base[diff] = { ...EMPTY_CATEGORY_STATS, ...parsed[diff] };
      }
    }
    return base;
  } catch {
    return base;
  }
}

export async function recordGameStarted(difficulty: Difficulty): Promise<void> {
  const stats = await loadAllStats();
  stats[difficulty].gamesStarted += 1;
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export async function loadHistory(): Promise<GameHistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function clearHistory(): Promise<void> {
  await AsyncStorage.removeItem(HISTORY_KEY);
}

async function appendHistory(entry: GameHistoryEntry): Promise<void> {
  const existing = await loadHistory();
  const updated = [entry, ...existing].slice(0, 100); // Keep latest 100 games
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
}

export async function recordGameOutcome(params: {
  difficulty: Difficulty;
  won: boolean;
  seconds: number;
  mistakes: number;
  mistakesLimit: 3 | 5 | 10;
}): Promise<WalletData> {
  const { difficulty, won, seconds, mistakes, mistakesLimit } = params;
  const currentWallet = await loadWallet();
  const today = getTodayDateKey();

  // Prevent duplicate Daily Challenge rewards or stats on the same day
  const alreadyCompletedDailyToday =
    difficulty === 'DAILY' && currentWallet.dailyPuzzleCompletedDate === today;

  if (!alreadyCompletedDailyToday) {
    const stats = await loadAllStats();
    const cat = stats[difficulty];

    if (won) {
      cat.gamesWon += 1;
      if (mistakes === 0) cat.flawlessWins += 1;
      cat.totalWinTimeSeconds += seconds;
      if (cat.bestTimeSeconds === null || seconds < cat.bestTimeSeconds) {
        cat.bestTimeSeconds = seconds;
      }
      cat.currentStreak += 1;
      if (cat.currentStreak > cat.longestStreak) {
        cat.longestStreak = cat.currentStreak;
      }
    } else {
      cat.currentStreak = 0;
    }

    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
  }

  await clearSavedGameSession(difficulty);

  const reward =
    alreadyCompletedDailyToday
      ? { coins: 0, xp: 0 }
      : won
      ? getDifficultyRewards(difficulty)
      : { coins: 0, xp: 10 };

  if (!alreadyCompletedDailyToday) {
    await appendHistory({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      difficulty,
      won,
      seconds,
      mistakes,
      mistakesLimit,
      coinsEarned: reward.coins,
      xpEarned: reward.xp,
      playedAt: new Date().toISOString(),
    });
  }

  return saveWallet({
    ...currentWallet,
    coins: currentWallet.coins + reward.coins,
    xp: currentWallet.xp + reward.xp,
    streak:
      won && !alreadyCompletedDailyToday ? currentWallet.streak + 1 : currentWallet.streak,
    dailyPuzzleCompletedDate:
      won && difficulty === 'DAILY' ? today : currentWallet.dailyPuzzleCompletedDate,
  });
}