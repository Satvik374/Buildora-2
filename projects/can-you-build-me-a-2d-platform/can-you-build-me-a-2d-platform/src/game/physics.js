// ============================================================
//  Physics Engine - AABB collision, gravity, movement
// ============================================================

import { GRAVITY, MAX_FALL_SPEED, TILE_SIZE, TILES } from './constants';
import { getTile, isSolidTile } from './levelParser';

// Move entity horizontally and resolve collisions with solid tiles
export function moveX(entity, parsed) {
  entity.x += entity.vx;

  const left = Math.floor(entity.x / TILE_SIZE);
  const right = Math.floor((entity.x + entity.w - 1) / TILE_SIZE);
  const top = Math.floor(entity.y / TILE_SIZE);
  const bottom = Math.floor((entity.y + entity.h - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      const tile = getTile(parsed, c, r);
      if (isSolidTile(tile)) {
        if (entity.vx > 0) {
          entity.x = c * TILE_SIZE - entity.w;
          entity.vx = 0;
          entity.hitWallRight = true;
        } else if (entity.vx < 0) {
          entity.x = (c + 1) * TILE_SIZE;
          entity.vx = 0;
          entity.hitWallLeft = true;
        }
      }
    }
  }
}

// Move entity vertically and resolve collisions with solid tiles
export function moveY(entity, parsed) {
  entity.vy += GRAVITY;
  if (entity.vy > MAX_FALL_SPEED) entity.vy = MAX_FALL_SPEED;
  entity.y += entity.vy;

  entity.onGround = false;
  entity.hitWallLeft = false;
  entity.hitWallRight = false;

  const left = Math.floor(entity.x / TILE_SIZE);
  const right = Math.floor((entity.x + entity.w - 1) / TILE_SIZE);
  const top = Math.floor(entity.y / TILE_SIZE);
  const bottom = Math.floor((entity.y + entity.h - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      const tile = getTile(parsed, c, r);
      if (isSolidTile(tile)) {
        if (entity.vy > 0) {
          entity.y = r * TILE_SIZE - entity.h;
          entity.vy = 0;
          entity.onGround = true;
        } else if (entity.vy < 0) {
          entity.y = (r + 1) * TILE_SIZE;
          entity.vy = 0;
        }
      }
    }
  }
}

// Check AABB overlap between two rectangles
export function aabb(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

// Check if entity hits a spike
export function checkSpikes(entity, spikes) {
  // Use a slightly smaller hitbox for fairness
  const hb = {
    x: entity.x + 4,
    y: entity.y + 4,
    w: entity.w - 8,
    h: entity.h - 8,
  };
  for (const s of spikes) {
    if (aabb(hb, s)) return true;
  }
  return false;
}

// Update enemy AI - patrol and turn at walls/edges
export function updateEnemy(enemy, parsed) {
  if (!enemy.alive) return;

  enemy.hitWallLeft = false;
  enemy.hitWallRight = false;

  // Move horizontally
  enemy.x += enemy.vx;

  let left = Math.floor(enemy.x / TILE_SIZE);
  let right = Math.floor((enemy.x + enemy.w - 1) / TILE_SIZE);
  let top = Math.floor(enemy.y / TILE_SIZE);
  let bottom = Math.floor((enemy.y + enemy.h - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      const tile = getTile(parsed, c, r);
      if (isSolidTile(tile)) {
        if (enemy.vx > 0) {
          enemy.x = c * TILE_SIZE - enemy.w;
          enemy.vx = -enemy.vx;
        } else if (enemy.vx < 0) {
          enemy.x = (c + 1) * TILE_SIZE;
          enemy.vx = -enemy.vx;
        }
      }
    }
  }

  // Apply gravity
  enemy.vy = (enemy.vy || 0) + GRAVITY;
  enemy.y += enemy.vy;

  left = Math.floor(enemy.x / TILE_SIZE);
  right = Math.floor((enemy.x + enemy.w - 1) / TILE_SIZE);
  top = Math.floor(enemy.y / TILE_SIZE);
  bottom = Math.floor((enemy.y + enemy.h - 1) / TILE_SIZE);

  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      const tile = getTile(parsed, c, r);
      if (isSolidTile(tile)) {
        if (enemy.vy > 0) {
          enemy.y = r * TILE_SIZE - enemy.h;
          enemy.vy = 0;
          enemy.onGround = true;
        }
      }
    }
  }

  // Turn at edges - check if there's ground ahead
  if (enemy.onGround) {
    const aheadCol = enemy.vx > 0
      ? Math.floor((enemy.x + enemy.w + 2) / TILE_SIZE)
      : Math.floor((enemy.x - 2) / TILE_SIZE);
    const belowRow = Math.floor((enemy.y + enemy.h + 2) / TILE_SIZE);
    const tileBelow = getTile(parsed, aheadCol, belowRow);
    if (!isSolidTile(tileBelow)) {
      enemy.vx = -enemy.vx;
    }
  }
}
