
import { Difficulty, GameSettings } from './types';

export const DIFFICULTY_CONFIG: Record<Difficulty, GameSettings> = {
  [Difficulty.EASY]: { min: 1, max: 50, maxAttempts: 10 },
  [Difficulty.MEDIUM]: { min: 1, max: 100, maxAttempts: 8 },
  [Difficulty.HARD]: { min: 1, max: 250, maxAttempts: 7 },
  [Difficulty.INSANE]: { min: 1, max: 1000, maxAttempts: 10 },
};

export const STORAGE_KEY = 'number_guesser_high_scores';
