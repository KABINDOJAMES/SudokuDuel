export type Difficulty = 'DAILY' | 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';
export type MistakesLimit = 3 | 5 | 10;

export interface CellState {
  row: number;
  col: number;
  value: number;      // 0 = empty, 1..9 = filled
  solution: number;   // 1..9
  given: boolean;
  notes: number[];
  isError: boolean;
}

export interface MoveHistory {
  row: number;
  col: number;
  prevValue: number;
  prevNotes: number[];
}

export interface GameSettings {
  vibrate: boolean;
  showTimer: boolean;
  autoComplete: boolean;
  highlightNotes: boolean;
  mistakesLimit: MistakesLimit;
}

export interface SavedGameSession {
  difficulty: Difficulty;
  board: CellState[][];
  seconds: number;
  mistakes: number;
  mistakesLimit: MistakesLimit;
  notesMode: boolean;
  history: MoveHistory[];
  updatedAt: string;
  dateKey?: string; 
}

export interface CategoryStats {
  gamesStarted: number;
  gamesWon: number;
  flawlessWins: number;      // Won with 0 mistakes
  bestTimeSeconds: number | null;
  totalWinTimeSeconds: number;
  currentStreak: number;
  longestStreak: number;
}

export interface GameHistoryEntry {
  id: string;
  difficulty: Difficulty;
  won: boolean;
  seconds: number;
  mistakes: number;
  mistakesLimit: MistakesLimit;
  coinsEarned: number;
  xpEarned: number;
  playedAt: string;
}

export interface WalletData {
  coins: number;
  xp: number;
  level: number;
  streak: number;
  lastDailyClaimDate: string | null;
  dailyPuzzleCompletedDate: string | null;
  version: number;
}