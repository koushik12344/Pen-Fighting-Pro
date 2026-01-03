
export type Vector2D = {
  x: number;
  y: number;
};

export enum GameMode {
  MENU = 'MENU',
  SINGLE_PLAYER = 'SINGLE_PLAYER',
  TWO_PLAYER = 'TWO_PLAYER',
  GAME_OVER = 'GAME_OVER'
}

export enum Difficulty {
  EASY = 'EASY',
  MEDIUM = 'MEDIUM',
  HARD = 'HARD'
}

export type PenState = {
  id: number;
  pos: Vector2D;
  vel: Vector2D;
  angle: number;
  angularVel: number;
  width: number;
  height: number;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  color: string;
  isAttacking: boolean;
  attackCooldown: number;
  score: number;
  isFalling: boolean;
  skin: string;
};

export type GameSettings = {
  tableWidth: number;
  tableHeight: number;
  friction: number;
  elasticity: number;
  gravity: number;
};

export type AppState = {
  mode: GameMode;
  winnerId: number | null;
  commentary: string;
  difficulty: Difficulty;
};
