// ============================================================
//  Game Constants - Physics, sizing, and visual configuration
// ============================================================

export const TILE_SIZE = 48;

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 540;

// Player physics
export const GRAVITY = 0.7;
export const MOVE_SPEED = 4.2;
export const MAX_RUN_SPEED = 5.5;
export const JUMP_FORCE = 13.5;
export const DOUBLE_JUMP_FORCE = 11;
export const FRICTION = 0.82;
export const AIR_FRICTION = 0.94;
export const MAX_FALL_SPEED = 16;

// Player dimensions
export const PLAYER_WIDTH = 36;
export const PLAYER_HEIGHT = 44;

// Enemy
export const ENEMY_SIZE = 40;
export const ENEMY_SPEED = 1.4;

// Coin
export const COIN_SIZE = 28;

// Camera
export const CAMERA_LERP = 0.08;
export const CAMERA_OFFSET_X = 0.35; // player at 35% from left

// Colors palette
export const COLORS = {
  skyTop: '#1a1a3e',
  skyMid: '#3d2c6e',
  skyBot: '#e85d75',
  mountainFar: '#2a1f4e',
  mountainNear: '#3d2f5e',
  ground: '#5a3a28',
  groundTop: '#6ec45b',
  groundDark: '#3d2818',
  stone: '#6b6b80',
  stoneDark: '#4a4a5c',
  player: '#4ecdc4',
  playerDark: '#3aa89f',
  playerAccent: '#ff6b6b',
  playerEye: '#ffffff',
  coin: '#ffd93d',
  coinDark: '#e0a800',
  coinShine: '#fff8c4',
  enemy: '#b56eff',
  enemyDark: '#8b3fd0',
  enemyEye: '#ff4444',
  flag: '#4ecdc4',
  flagPole: '#8b6914',
  particle: '#ffd93d',
};

// Tile type enum
export const TILES = {
  EMPTY: 0,
  GROUND: 1,    // grass-topped dirt
  DIRT: 2,      // plain dirt
  STONE: 3,     // stone block
  PLATFORM: 4,  // floating platform (one-way or solid)
  SPIKE: 5,     // hazard
};
