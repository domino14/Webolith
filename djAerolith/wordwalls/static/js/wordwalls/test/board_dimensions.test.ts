import {
  calculateBoardDimensions,
  QUESTION_HEIGHT,
  QUESTION_WIDTH,
} from '../board_dimensions';

describe('calculateBoardDimensions', () => {
  it('keeps the classic 5x10 layout on wide windows', () => {
    expect(calculateBoardDimensions(1440, 900)).toEqual({
      boardGridWidth: 5,
      boardGridHeight: 10,
      boardWidth: 5 * QUESTION_WIDTH,
      boardHeight: 10 * QUESTION_HEIGHT,
    });
  });

  it('keeps the 4x13 layout on medium windows', () => {
    expect(calculateBoardDimensions(1100, 900)).toEqual({
      boardGridWidth: 4,
      boardGridHeight: 13,
      boardWidth: 4 * QUESTION_WIDTH,
      boardHeight: 13 * QUESTION_HEIGHT,
    });
  });

  it('expands vertically to 3x17 on tall narrow-medium windows to show all 50 questions', () => {
    const dims = calculateBoardDimensions(850, 900);
    expect(dims.boardGridWidth).toBe(3);
    expect(dims.boardGridHeight).toBe(17);
    expect(dims.boardGridWidth * dims.boardGridHeight).toBeGreaterThanOrEqual(50);
  });

  it('expands vertically to 2x25 on tall narrow windows to show all 50 questions', () => {
    const dims = calculateBoardDimensions(450, 1000);
    expect(dims.boardGridWidth).toBe(2);
    expect(dims.boardGridHeight).toBe(25);
    expect(dims.boardGridWidth * dims.boardGridHeight).toBe(50);
  });

  it('caps vertical expansion to available viewport height', () => {
    // 700px height leaves (700 - 220) / 30 = 16 rows.
    const dims = calculateBoardDimensions(450, 700);
    expect(dims.boardGridWidth).toBe(2);
    expect(dims.boardGridHeight).toBe(16);
  });

  it('never shrinks below 13 rows on short narrow windows', () => {
    const dims = calculateBoardDimensions(850, 500);
    expect(dims.boardGridWidth).toBe(3);
    expect(dims.boardGridHeight).toBe(13);
  });
});
