
export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD',
  INSANE = 'INSANE'
}

export interface GameSettings {
  min: number;
  max: number;
  maxAttempts: number;
}

export interface GuessRecord {
  value: number;
  timestamp: number;
  feedback: 'too-high' | 'too-low' | 'correct';
}

export interface GameState {
  targetNumber: number;
  guesses: GuessRecord[];
  status: 'playing' | 'won' | 'lost';
  difficulty: Difficulty;
  settings: GameSettings;
}

export interface ScoreEntry {
  playerName: string;
  attempts: number;
  difficulty: Difficulty;
  date: number;
}
