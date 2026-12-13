// Question tile dimensions in pixels.
export const QUESTION_WIDTH = 176;
export const QUESTION_HEIGHT = 30;

// Keep at least 13 rows on narrow viewports to preserve existing minimum height.
const MIN_NARROW_GRID_HEIGHT = 13;

// Standard Wordwalls quizzes have 50 alphagrams; grow rows up to fit all 50.
const TARGET_ON_SCREEN_QUESTIONS = 50;

// Reserve vertical space for the navbar, top controls, guess box, and chat box.
const VERTICAL_CHROME_PX = 220;

export interface BoardDimensions {
  boardWidth: number;
  boardHeight: number;
  boardGridWidth: number;
  boardGridHeight: number;
}

/**
 * Calculates the Wordwalls SVG board dimensions from the current viewport size.
 * On narrow windows with enough vertical space, increases the row count so up
 * to 50 questions can remain visible instead of being hidden past 13 rows.
 */
export function calculateBoardDimensions(
  windowWidth: number,
  windowHeight: number,
): BoardDimensions {
  let boardGridWidth: number;
  let boardGridHeight: number;

  if (windowWidth >= 1200) {
    boardGridWidth = 5;
    boardGridHeight = 10;
  } else {
    if (windowWidth < 768) {
      // Take up 100% of the available width on narrow viewports.
      boardGridWidth = Math.max(Math.floor(windowWidth / QUESTION_WIDTH), 1);
    } else if (windowWidth < 992) {
      // Leave room for the UserBox component beside the board.
      boardGridWidth = 3;
    } else {
      boardGridWidth = 4;
    }

    const targetRows = Math.ceil(TARGET_ON_SCREEN_QUESTIONS / boardGridWidth);
    const availableRows = Math.floor(
      (windowHeight - VERTICAL_CHROME_PX) / QUESTION_HEIGHT,
    );
    boardGridHeight = Math.max(
      MIN_NARROW_GRID_HEIGHT,
      Math.min(targetRows, availableRows),
    );
  }

  return {
    boardWidth: QUESTION_WIDTH * boardGridWidth,
    boardHeight: QUESTION_HEIGHT * boardGridHeight,
    boardGridWidth,
    boardGridHeight,
  };
}
