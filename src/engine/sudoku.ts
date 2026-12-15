import { CellState, Difficulty } from '../types/sudoku';

class SeededRandom {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }

  next(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailySeed(): number {
  return parseInt(getTodayDateKey().replace(/-/g, ''), 10);
}

export function getDifficultyRewards(difficulty: Difficulty): { coins: number; xp: number } {
  switch (difficulty) {
    case 'DAILY':
      return { coins: 250, xp: 100 };
    case 'EXPERT':
      return { coins: 300, xp: 180 };
    case 'HARD':
      return { coins: 200, xp: 120 };
    case 'MEDIUM':
      return { coins: 120, xp: 80 };
    case 'EASY':
    default:
      return { coins: 75, xp: 50 };
  }
}

function isSafe(grid: number[][], row: number, col: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num || grid[i][col] === num) return false;
  }
  const startRow = row - (row % 3);
  const startCol = col - (col % 3);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (grid[startRow + r][startCol + c] === num) return false;
    }
  }
  return true;
}

function fillGrid(grid: number[][], rng: SeededRandom): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        const nums = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (isSafe(grid, row, col, num)) {
            grid[row][col] = num;
            if (fillGrid(grid, rng)) return true;
            grid[row][col] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(grid: number[][], limit = 2): number {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        let count = 0;
        for (let num = 1; num <= 9; num++) {
          if (isSafe(grid, row, col, num)) {
            grid[row][col] = num;
            count += countSolutions(grid, limit);
            grid[row][col] = 0;
            if (count >= limit) return count;
          }
        }
        return count;
      }
    }
  }
  return 1;
}

export function generateSudokuBoard(difficulty: Difficulty): CellState[][] {
  const seed = difficulty === 'DAILY' ? getDailySeed() : Math.floor(Math.random() * 1_000_000_000);
  const rng = new SeededRandom(seed);

  const solution: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  fillGrid(solution, rng);

  const puzzle: number[][] = solution.map((row) => [...row]);

  const cellsToRemove =
    difficulty === 'EASY' ? 35 :
    difficulty === 'MEDIUM' ? 44 :
    difficulty === 'DAILY' ? 42 :
    difficulty === 'HARD' ? 51 : 56; // EXPERT

  const coords = rng.shuffle(
    Array.from({ length: 81 }, (_, idx) => [Math.floor(idx / 9), idx % 9])
  );

  let removed = 0;
  for (const [r, c] of coords) {
    if (removed >= cellsToRemove) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    const testCopy = puzzle.map((row) => [...row]);
    if (countSolutions(testCopy, 2) !== 1) {
      puzzle[r][c] = backup;
    } else {
      removed++;
    }
  }

  return puzzle.map((row, rIdx) =>
    row.map((val, cIdx) => ({
      row: rIdx,
      col: cIdx,
      value: val,
      solution: solution[rIdx][cIdx],
      given: val !== 0,
      notes: [],
      isError: false,
    }))
  );
}

export function clearPeerNotes(board: CellState[][], row: number, col: number, num: number): void {
  for (let i = 0; i < 9; i++) {
    board[row][i].notes = board[row][i].notes.filter((n) => n !== num);
    board[i][col].notes = board[i][col].notes.filter((n) => n !== num);
  }
  const boxR = row - (row % 3);
  const boxC = col - (col % 3);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      board[boxR + r][boxC + c].notes = board[boxR + r][boxC + c].notes.filter((n) => n !== num);
    }
  }
}

/**
 * Automatically completes any row, column, or 3x3 box that has 8 solved cells
 * and only 1 remaining unsolved cell, cascading until no single-cell units remain.
 */
export function applyAutoComplete(board: CellState[][]): number {
  let autoFilledCount = 0;
  let changed = true;

  while (changed) {
    changed = false;

    // 1. Check rows
    for (let r = 0; r < 9; r++) {
      const unsolved = board[r].filter((c) => c.value !== c.solution);
      if (unsolved.length === 1) {
        const target = unsolved[0];
        target.value = target.solution;
        target.isError = false;
        target.notes = [];
        clearPeerNotes(board, target.row, target.col, target.solution);
        autoFilledCount++;
        changed = true;
      }
    }

    // 2. Check columns
    for (let c = 0; c < 9; c++) {
      const unsolved: CellState[] = [];
      for (let r = 0; r < 9; r++) {
        if (board[r][c].value !== board[r][c].solution) unsolved.push(board[r][c]);
      }
      if (unsolved.length === 1) {
        const target = unsolved[0];
        target.value = target.solution;
        target.isError = false;
        target.notes = [];
        clearPeerNotes(board, target.row, target.col, target.solution);
        autoFilledCount++;
        changed = true;
      }
    }

    // 3. Check 3x3 boxes
    for (let br = 0; br < 9; br += 3) {
      for (let bc = 0; bc < 9; bc += 3) {
        const unsolved: CellState[] = [];
        for (let r = br; r < br + 3; r++) {
          for (let c = bc; c < bc + 3; c++) {
            if (board[r][c].value !== board[r][c].solution) unsolved.push(board[r][c]);
          }
        }
        if (unsolved.length === 1) {
          const target = unsolved[0];
          target.value = target.solution;
          target.isError = false;
          target.notes = [];
          clearPeerNotes(board, target.row, target.col, target.solution);
          autoFilledCount++;
          changed = true;
        }
      }
    }
  }

  return autoFilledCount;
}