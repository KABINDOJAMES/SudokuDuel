import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CellState } from '../types/sudoku';

interface Props {
  board: CellState[][];
  selectedCell: { row: number; col: number } | null;
  highlightNotes: boolean;
  onSelectCell: (row: number, col: number) => void;
}

export const SudokuBoard: React.FC<Props> = ({
  board,
  selectedCell,
  highlightNotes,
  onSelectCell,
}) => {
  const { width } = useWindowDimensions();
  const boardSize = Math.min(width - 24, 410);
  const cellSize = Math.floor(boardSize / 9);

  const selectedValue =
    selectedCell ? board[selectedCell.row][selectedCell.col].value : 0;

  return (
    <View style={[styles.boardContainer, { width: cellSize * 9 + 4, height: cellSize * 9 + 4 }]}>
      {board.map((row, rIdx) => (
        <View key={rIdx} style={styles.row}>
          {row.map((cell, cIdx) => {
            const isSelected = selectedCell?.row === rIdx && selectedCell?.col === cIdx;
            const isPeer =
              selectedCell &&
              !isSelected &&
              (selectedCell.row === rIdx ||
                selectedCell.col === cIdx ||
                (Math.floor(selectedCell.row / 3) === Math.floor(rIdx / 3) &&
                  Math.floor(selectedCell.col / 3) === Math.floor(cIdx / 3)));
            const isSameNumber =
              selectedValue !== 0 && cell.value === selectedValue && !isSelected;

            const thickRight = cIdx === 2 || cIdx === 5;
            const thickBottom = rIdx === 2 || rIdx === 5;

            return (
              <Pressable
                key={cIdx}
                onPress={() => onSelectCell(rIdx, cIdx)}
                style={[
                  styles.cell,
                  {
                    width: cellSize,
                    height: cellSize,
                    borderRightWidth: thickRight ? 2 : 0.5,
                    borderBottomWidth: thickBottom ? 2 : 0.5,
                    borderRightColor: thickRight ? '#D4AF37' : '#263042',
                    borderBottomColor: thickBottom ? '#D4AF37' : '#263042',
                  },
                  isPeer && styles.peerCell,
                  isSameNumber && styles.sameNumberCell,
                  isSelected && styles.selectedCell,
                  cell.isError && styles.errorCell,
                ]}
              >
                {cell.value !== 0 ? (
                  <Text
                    style={[
                      styles.cellText,
                      { fontSize: Math.floor(cellSize * 0.56) },
                      cell.given ? styles.givenText : styles.userText,
                      isSameNumber && styles.sameNumberText,
                      cell.isError && styles.errorText,
                    ]}
                  >
                    {cell.value}
                  </Text>
                ) : cell.notes.length > 0 ? (
                  <View style={styles.notesGrid}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
                      const isHighlightedNote =
                        highlightNotes && selectedValue !== 0 && n === selectedValue;
                      return (
                        <Text
                          key={n}
                          style={[
                            styles.noteDigit,
                            isHighlightedNote && styles.highlightedNoteDigit,
                          ]}
                        >
                          {cell.notes.includes(n) ? n : ''}
                        </Text>
                      );
                    })}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  boardContainer: {
    borderWidth: 2,
    borderColor: '#D4AF37',
    backgroundColor: '#111827',
    borderRadius: 10,
    overflow: 'hidden',
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
  },
  peerCell: {
    backgroundColor: '#192234',
  },
  sameNumberCell: {
    backgroundColor: '#243552',
  },
  selectedCell: {
    backgroundColor: 'rgba(212, 175, 55, 0.34)',
  },
  errorCell: {
    backgroundColor: 'rgba(220, 38, 38, 0.38)',
  },
  cellText: {
    fontWeight: '800',
  },
  givenText: {
    color: '#F8FAFC',
  },
  userText: {
    color: '#00E676',
  },
  sameNumberText: {
    color: '#FDE047',
  },
  errorText: {
    color: '#FCA5A5',
  },
  notesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '90%',
    height: '90%',
  },
  noteDigit: {
    width: '33.33%',
    height: '33.33%',
    fontSize: 8,
    color: '#94A3B8',
    textAlign: 'center',
    fontWeight: '600',
  },
  highlightedNoteDigit: {
    color: '#FACC15',
    fontWeight: '900',
    backgroundColor: 'rgba(250, 204, 21, 0.2)',
    borderRadius: 2,
  },
});