import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  CellState,
  Difficulty,
  GameSettings,
  MoveHistory,
  SavedGameSession,
  WalletData,
} from '../types/sudoku';
import {
  applyAutoComplete,
  clearPeerNotes,
  generateSudokuBoard,
  getDifficultyRewards,
} from '../engine/sudoku';
import { SudokuBoard } from '../components/SudokuBoard';
import {
  addCoinsAndXp,
  recordGameOutcome,
  recordGameStarted,
  saveGameSession,
} from '../storage/wallet';

interface Props {
  difficulty: Difficulty;
  resumeSession?: SavedGameSession;
  settings: GameSettings;
  wallet: WalletData;
  onWalletUpdated: (w: WalletData) => void;
  onExit: () => void;
}

const HINT_COST = 50;
const EXTRA_LIFE_COST = 100;

const NUMBER_COLORS: Record<number, { bg: string; border: string; text: string }> = {
  1: { bg: '#16263B', border: '#38BDF8', text: '#38BDF8' },
  2: { bg: '#132A24', border: '#00E676', text: '#00E676' },
  3: { bg: '#2B2314', border: '#FACC15', text: '#FACC15' },
  4: { bg: '#2C1822', border: '#FB7185', text: '#FB7185' },
  5: { bg: '#221A36', border: '#A78BFA', text: '#A78BFA' },
  6: { bg: '#2B1E14', border: '#FB923C', text: '#FB923C' },
  7: { bg: '#13282B', border: '#2DD4BF', text: '#2DD4BF' },
  8: { bg: '#29172E', border: '#E879F9', text: '#E879F9' },
  9: { bg: '#272315', border: '#D4AF37', text: '#FDE047' },
};

export const GameScreen: React.FC<Props> = ({
  difficulty,
  resumeSession,
  settings,
  wallet,
  onWalletUpdated,
  onExit,
}) => {
  const [board, setBoard] = useState<CellState[][]>(() =>
    resumeSession ? resumeSession.board : generateSudokuBoard(difficulty)
  );
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [notesMode, setNotesMode] = useState<boolean>(resumeSession?.notesMode ?? false);
  const [mistakes, setMistakes] = useState<number>(resumeSession?.mistakes ?? 0);
  const [seconds, setSeconds] = useState<number>(resumeSession?.seconds ?? 0);
  const [history, setHistory] = useState<MoveHistory[]>(resumeSession?.history ?? []);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [victory, setVictory] = useState(false);
  const [leveledUp, setLeveledUp] = useState(false);

  const mistakesLimit = resumeSession ? resumeSession.mistakesLimit : settings.mistakesLimit;
  const reward = getDifficultyRewards(difficulty);

  // Refs so background/back handlers always save the latest board & timer
  const latestStateRef = useRef({ board, seconds, mistakes, notesMode, history, gameOver, victory });
  latestStateRef.current = { board, seconds, mistakes, notesMode, history, gameOver, victory };

  useEffect(() => {
    if (!resumeSession) {
      recordGameStarted(difficulty);
    }
  }, [difficulty, resumeSession]);

  const persistPausedState = useCallback(async () => {
    const snap = latestStateRef.current;
    if (snap.gameOver || snap.victory) return;
    await saveGameSession({
      difficulty,
      board: snap.board,
      seconds: snap.seconds,
      mistakes: snap.mistakes,
      mistakesLimit,
      notesMode: snap.notesMode,
      history: snap.history,
      updatedAt: new Date().toISOString(),
    });
  }, [difficulty, mistakesLimit]);

  const handleSaveAndExit = useCallback(async () => {
    await persistPausedState();
    onExit();
  }, [persistPausedState, onExit]);

  // Intercept Android hardware back button to save & pause
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (gameOver || victory) {
        onExit();
        return true;
      }
      handleSaveAndExit();
      return true;
    });
    return () => sub.remove();
  }, [gameOver, victory, handleSaveAndExit, onExit]);

  // Auto-pause & save when app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && !latestStateRef.current.gameOver && !latestStateRef.current.victory) {
        setPaused(true);
        persistPausedState();
      }
    });
    return () => sub.remove();
  }, [persistPausedState]);

  // Running timer (stops when paused, game over, or won)
  useEffect(() => {
    if (paused || gameOver || victory) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [paused, gameOver, victory]);

  const checkSolved = (grid: CellState[][]): boolean =>
    grid.every((row) => row.every((cell) => cell.value === cell.solution));

  const handleNumberInput = async (num: number) => {
    if (!selected || paused || gameOver || victory) return;
    const { row, col } = selected;
    const target = board[row][col];
    if (target.given || target.value === target.solution) return;

    setHistory((prev) => [
      ...prev,
      { row, col, prevValue: target.value, prevNotes: [...target.notes] },
    ]);

    const nextBoard = board.map((r) => r.map((c) => ({ ...c, notes: [...c.notes] })));
    const cell = nextBoard[row][col];

    if (notesMode) {
      cell.value = 0;
      cell.isError = false;
      cell.notes = cell.notes.includes(num)
        ? cell.notes.filter((n) => n !== num)
        : [...cell.notes, num].sort();
      if (settings.vibrate) Haptics.selectionAsync();
      setBoard(nextBoard);
      return;
    }

    cell.value = num;
    cell.notes = [];

    if (num !== cell.solution) {
      cell.isError = true;
      if (settings.vibrate) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setBoard(nextBoard);
      if (nextMistakes >= mistakesLimit) {
        setGameOver(true);
        const updated = await recordGameOutcome({
          difficulty,
          won: false,
          seconds,
          mistakes: nextMistakes,
          mistakesLimit,
        });
        onWalletUpdated(updated);
      }
      return;
    }

    // Valid digit placed
    cell.isError = false;
    if (settings.vibrate) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    clearPeerNotes(nextBoard, row, col, num);

    if (settings.autoComplete) {
      applyAutoComplete(nextBoard);
    }

    setBoard(nextBoard);

    if (checkSolved(nextBoard)) {
      if (settings.vibrate) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setVictory(true);
      const prevLevel = wallet.level;
      const updated = await recordGameOutcome({
        difficulty,
        won: true,
        seconds,
        mistakes,
        mistakesLimit,
      });
      if (updated.level > prevLevel) setLeveledUp(true);
      onWalletUpdated(updated);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || paused) return;
    const last = history[history.length - 1];
    const nextBoard = board.map((r) => r.map((c) => ({ ...c })));
    nextBoard[last.row][last.col].value = last.prevValue;
    nextBoard[last.row][last.col].notes = last.prevNotes;
    nextBoard[last.row][last.col].isError = false;
    setBoard(nextBoard);
    setHistory((prev) => prev.slice(0, -1));
  };

  const handleErase = () => {
    if (!selected || paused) return;
    const { row, col } = selected;
    const cell = board[row][col];
    if (cell.given || cell.value === cell.solution) return;
    const nextBoard = board.map((r) => r.map((c) => ({ ...c })));
    nextBoard[row][col].value = 0;
    nextBoard[row][col].notes = [];
    nextBoard[row][col].isError = false;
    setBoard(nextBoard);
  };

  const handleCoinHint = async () => {
    if (paused) return;
    if (wallet.coins < HINT_COST) {
      Alert.alert(
        'Not Enough Coins',
        `You need ${HINT_COST} coins for a hint. Claim your daily gift or finish a puzzle!`
      );
      return;
    }

    let targetCell: CellState | null = null;
    if (
      selected &&
      board[selected.row][selected.col].value !== board[selected.row][selected.col].solution
    ) {
      targetCell = board[selected.row][selected.col];
    } else {
      for (const row of board) {
        const found = row.find((c) => c.value !== c.solution);
        if (found) {
          targetCell = found;
          break;
        }
      }
    }
    if (!targetCell) return;

    const updatedWallet = await addCoinsAndXp(-HINT_COST, 0);
    onWalletUpdated(updatedWallet);

    const nextBoard = board.map((r) => r.map((c) => ({ ...c })));
    const cell = nextBoard[targetCell.row][targetCell.col];
    cell.value = cell.solution;
    cell.isError = false;
    cell.notes = [];
    clearPeerNotes(nextBoard, targetCell.row, targetCell.col, cell.solution);
    if (settings.autoComplete) {
      applyAutoComplete(nextBoard);
    }

    if (settings.vibrate) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setBoard(nextBoard);

    if (checkSolved(nextBoard)) {
      setVictory(true);
      const prevLevel = wallet.level;
      const finalWallet = await recordGameOutcome({
        difficulty,
        won: true,
        seconds,
        mistakes,
        mistakesLimit,
      });
      if (finalWallet.level > prevLevel) setLeveledUp(true);
      onWalletUpdated(finalWallet);
    }
  };

  const handleCoinExtraLife = async () => {
    if (wallet.coins < EXTRA_LIFE_COST) {
      Alert.alert('Not Enough Coins', `You need ${EXTRA_LIFE_COST} coins to restore a life.`);
      return;
    }
    const updatedWallet = await addCoinsAndXp(-EXTRA_LIFE_COST, 0);
    onWalletUpdated(updatedWallet);
    setMistakes(mistakesLimit - 1);
    setGameOver(false);
  };

  const handleRestartBoard = () => {
    setBoard(generateSudokuBoard(difficulty));
    setSelected(null);
    setMistakes(0);
    setSeconds(0);
    setHistory([]);
    setPaused(false);
    recordGameStarted(difficulty);
  };

  // Count how many instances of each number (1..9) are already solved on the board
  const placedCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
  for (const row of board) {
    for (const c of row) {
      if (c.value === c.solution) placedCounts[c.value] += 1;
    }
  }

  const formattedTime = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      {/* Top Bar with Auto-Save Back & Pause Button */}
      <View style={styles.header}>
        <Pressable onPress={handleSaveAndExit} style={styles.backBtn}>
          <Text style={styles.backText}>← PAUSE & EXIT</Text>
        </Pressable>
        <Text style={styles.modeLabel}>{difficulty}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.coinLabel}>🪙 {wallet.coins}</Text>
          <Pressable
            onPress={() => {
              persistPausedState();
              setPaused(true);
            }}
            style={styles.pauseIconBtn}
          >
            <Ionicons name="pause" size={16} color="#D4AF37" />
          </Pressable>
        </View>
      </View>

      {/* Stats Strip */}
      <View style={styles.statsRow}>
        <Text style={styles.statText}>
          {settings.showTimer ? `⏱ ${formattedTime}` : '⏱ Timer Hidden'}
        </Text>
        <Text style={[styles.statText, mistakes >= mistakesLimit - 1 && { color: '#EF4444' }]}>
          ❤️ {Math.max(0, mistakesLimit - mistakes)}/{mistakesLimit} Lives
        </Text>
      </View>

      {/* 9x9 Sudoku Grid */}
      <SudokuBoard
        board={board}
        selectedCell={selected}
        highlightNotes={settings.highlightNotes}
        onSelectCell={(r, c) => setSelected({ row: r, col: c })}
      />

      {/* Bottom Controls Container — Lifted well above bottom screen edge */}
      <View style={styles.bottomControls}>
        {/* Action Bar */}
        <View style={styles.actionRow}>
          <Pressable onPress={handleUndo} style={styles.toolBtn}>
            <Text style={styles.toolText}>↩ Undo</Text>
          </Pressable>
          <Pressable onPress={handleErase} style={styles.toolBtn}>
            <Text style={styles.toolText}>⌫ Erase</Text>
          </Pressable>
          <Pressable
            onPress={() => setNotesMode((m) => !m)}
            style={[styles.toolBtn, notesMode && styles.activeToolBtn]}
          >
            <Text style={[styles.toolText, notesMode && { color: '#0B0F17' }]}>
              ✎ Notes {notesMode ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
          <Pressable onPress={handleCoinHint} style={styles.hintBtn}>
            <Text style={styles.hintText}>💡 {HINT_COST} 🪙</Text>
          </Pressable>
        </View>

        {/* Colourful Number Pad */}
        <View style={styles.numPad}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
            const theme = NUMBER_COLORS[num];
            const remaining = Math.max(0, 9 - placedCounts[num]);
            const isCompletedDigit = remaining === 0;

            return (
              <Pressable
                key={num}
                onPress={() => handleNumberInput(num)}
                style={[
                  styles.numBtn,
                  {
                    backgroundColor: isCompletedDigit ? '#111622' : theme.bg,
                    borderColor: isCompletedDigit ? '#1E293B' : theme.border,
                    opacity: isCompletedDigit ? 0.45 : 1,
                  },
                ]}
              >
                <Text style={[styles.numText, { color: theme.text }]}>{num}</Text>
                <Text style={styles.remText}>{remaining}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Pause Modal */}
      <Modal visible={paused} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: '#38BDF8' }]}>GAME PAUSED</Text>
            <Text style={styles.modalSub}>
              {difficulty} • {formattedTime} • Progress is saved automatically
            </Text>
            <Pressable onPress={() => setPaused(false)} style={styles.modalGoldBtn}>
              <Text style={styles.modalGoldText}>▶ RESUME GAME</Text>
            </Pressable>
            <Pressable onPress={handleRestartBoard} style={styles.modalSecondaryBtn}>
              <Text style={styles.modalSecondaryText}>↻ Restart New {difficulty} Board</Text>
            </Pressable>
            <Pressable onPress={handleSaveAndExit} style={styles.modalGhostBtn}>
              <Text style={styles.modalGhostText}>Save & Return to Lobby</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Game Over Modal */}
      <Modal visible={gameOver} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{mistakesLimit} MISTAKES!</Text>
            <Text style={styles.modalSub}>
              Spend {EXTRA_LIFE_COST} coins to restore 1 life and finish this puzzle.
            </Text>
            <Pressable onPress={handleCoinExtraLife} style={styles.modalGoldBtn}>
              <Text style={styles.modalGoldText}>❤️ EXTRA LIFE ({EXTRA_LIFE_COST} 🪙)</Text>
            </Pressable>
            <Pressable onPress={onExit} style={styles.modalGhostBtn}>
              <Text style={styles.modalGhostText}>Return to Lobby</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Victory Modal */}
      <Modal visible={victory} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, { color: '#00E676' }]}>PUZZLE SOLVED!</Text>
            <Text style={styles.modalSub}>
              Time: {formattedTime} • Mistakes: {mistakes}/{mistakesLimit}
              {'\n'}Earned +{reward.coins} Coins & +{reward.xp} XP
              {leveledUp ? `\n🎉 LEVEL UP! You reached Level ${wallet.level}!` : ''}
            </Text>
            <Pressable onPress={onExit} style={styles.modalGoldBtn}>
              <Text style={styles.modalGoldText}>COLLECT & BACK TO LOBBY</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F17',
    paddingHorizontal: 12,
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 26, // Lifts controls clear of bottom screen edges/scratches
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backBtn: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    backgroundColor: '#161F30',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#263042',
  },
  backText: {
    color: '#CBD5E1',
    fontWeight: '800',
    fontSize: 11,
  },
  modeLabel: {
    color: '#D4AF37',
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 1,
  },
  coinLabel: {
    color: '#D4AF37',
    fontWeight: '800',
    fontSize: 13,
  },
  pauseIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#161F30',
    borderWidth: 1,
    borderColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  statText: {
    color: '#CBD5E1',
    fontWeight: '700',
    fontSize: 13,
  },
  bottomControls: {
    gap: 14,
    marginBottom: 14, // Extra lift from bottom bezel
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  toolBtn: {
    flex: 1,
    backgroundColor: '#161F30',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#263042',
  },
  activeToolBtn: {
    backgroundColor: '#00E676',
    borderColor: '#00E676',
  },
  toolText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 12,
  },
  hintBtn: {
    flex: 1,
    backgroundColor: '#D4AF37',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  hintText: {
    color: '#0B0F17',
    fontWeight: '900',
    fontSize: 12,
  },
  numPad: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 5,
  },
  numBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: {
    fontSize: 21,
    fontWeight: '900',
  },
  remText: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '700',
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#131A29',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#D4AF37',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#EF4444',
    fontSize: 22,
    fontWeight: '900',
  },
  modalSub: {
    color: '#CBD5E1',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  modalGoldBtn: {
    width: '100%',
    backgroundColor: '#D4AF37',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  modalGoldText: {
    color: '#0B0F17',
    fontWeight: '900',
    fontSize: 13,
  },
  modalSecondaryBtn: {
    width: '100%',
    backgroundColor: '#1E293B',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  modalSecondaryText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 13,
  },
  modalGhostBtn: {
    paddingVertical: 10,
  },
  modalGhostText: {
    color: '#94A3B8',
    fontWeight: '700',
  },
});