// ============================================================
//  Game Engine - Main loop, state, input, camera, particles
// ============================================================

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, TILE_SIZE,
  GRAVITY, MOVE_SPEED, MAX_RUN_SPEED, JUMP_FORCE, DOUBLE_JUMP_FORCE,
  FRICTION, AIR_FRICTION, MAX_FALL_SPEED,
  PLAYER_WIDTH, PLAYER_HEIGHT, ENEMY_SIZE,
  CAMERA_LERP, CAMERA_OFFSET_X, COLORS, TILES,
} from './constants';
import { parseLevel, getTile, isSolidTile } from './levelParser';
import { moveX, moveY, aabb, checkSpikes, updateEnemy } from './physics';
import {
  drawBackground, drawTiles, drawCoins, drawEnemies,
  drawFlag, drawPlayer, drawParticles,
} from './renderer';
import { LEVELS } from './levels';

export class Game {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.callbacks = callbacks || {};

    this.keys = {};
    this.state = 'menu'; // menu, playing, paused, gameover, levelcomplete, gamecomplete
    this.levelIndex = 0;
    this.score = 0;
    this.lives = 3;
    this.coinsCollected = 0;
    this.totalCoinsAll = 0;

    this.particles = [];
    this.camera = { x: 0, y: 0 };
    this.time = 0;
    this.lastTime = 0;
    this.shakeTime = 0;
    this.shakeAmount = 0;

    this.player = null;
    this.parsed = null;

    this.bindInput();
    this.rafId = null;
  }

  // ---- Input ----
  bindInput() {
    this._keyDown = (e) => {
      this.keys[e.code] = true;
      // Prevent scroll
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      // Jump on keydown (edge-triggered)
      if (this.state === 'playing' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) {
        this.tryJump();
      }
      if (e.code === 'Escape' && this.state === 'playing') {
        this.state = 'paused';
        this.callbacks.onStateChange?.(this.state);
      } else if (e.code === 'Escape' && this.state === 'paused') {
        this.state = 'playing';
        this.callbacks.onStateChange?.(this.state);
      }
    };
    this._keyUp = (e) => {
      this.keys[e.code] = false;
    };
    window.addEventListener('keydown', this._keyDown);
    window.addEventListener('keyup', this._keyUp);
  }

  unbindInput() {
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
  }

  // ---- Level management ----
  startGame() {
    this.levelIndex = 0;
    this.score = 0;
    this.lives = 3;
    this.totalCoinsAll = 0;
    this.loadLevel(0);
    this.state = 'playing';
    this.callbacks.onStateChange?.(this.state);
  }

  loadLevel(index) {
    const levelData = LEVELS[index];
    this.parsed = parseLevel(levelData);
    this.player = {
      x: this.parsed.playerStart.x,
      y: this.parsed.playerStart.y,
      w: PLAYER_WIDTH,
      h: PLAYER_HEIGHT,
      vx: 0,
      vy: 0,
      onGround: false,
      facing: 1,
      canDoubleJump: false,
      usedDoubleJump: false,
      hitWallLeft: false,
      hitWallRight: false,
      invincible: 0,
    };
    this.camera = { x: 0, y: 0 };
    this.particles = [];
    this.coinsCollected = 0;
    this.updateCamera(true);
    this.callbacks.onLevelLoad?.({
      name: this.parsed.name,
      hint: this.parsed.hint,
      totalCoins: this.parsed.totalCoins,
      levelIndex: index,
      totalLevels: LEVELS.length,
    });
  }

  nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) {
      this.levelIndex++;
      this.loadLevel(this.levelIndex);
      this.state = 'playing';
      this.callbacks.onStateChange?.(this.state);
    } else {
      this.state = 'gamecomplete';
      this.callbacks.onStateChange?.(this.state);
    }
  }

  restartLevel() {
    this.loadLevel(this.levelIndex);
    this.state = 'playing';
    this.callbacks.onStateChange?.(this.state);
  }

  // ---- Jump ----
  tryJump() {
    const p = this.player;
    if (p.onGround) {
      p.vy = -JUMP_FORCE;
      p.onGround = false;
      p.canDoubleJump = true;
      p.usedDoubleJump = false;
      this.spawnJumpParticles(p.x + p.w / 2, p.y + p.h);
    } else if (p.canDoubleJump && !p.usedDoubleJump) {
      p.vy = -DOUBLE_JUMP_FORCE;
      p.usedDoubleJump = true;
      this.spawnJumpParticles(p.x + p.w / 2, p.y + p.h);
    }
  }

  // ---- Particles ----
  spawnJumpParticles(x, y) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y - 2,
        vx: (Math.random() - 0.5) * 3,
        vy: Math.random() * 2 + 1,
        size: 3 + Math.random() * 2,
        life: 20,
        maxLife: 20,
        color: 'rgba(200,200,220,0.8)',
      });
    }
  }

  spawnCoinParticles(x, y) {
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * 2 * i) / 10;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * 3,
        vy: Math.sin(angle) * 3 - 1,
        size: 4,
        life: 25,
        maxLife: 25,
        color: COLORS.coin,
      });
    }
  }

  spawnEnemyDeathParticles(x, y) {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6 - 2,
        size: 4 + Math.random() * 3,
        life: 30,
        maxLife: 30,
        color: i % 2 === 0 ? COLORS.enemy : COLORS.enemyDark,
      });
    }
  }

  spawnDeathParticles(x, y) {
    for (let i = 0; i < 20; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8 - 3,
        size: 4 + Math.random() * 4,
        life: 40,
        maxLife: 40,
        color: i % 2 === 0 ? COLORS.player : COLORS.playerAccent,
      });
    }
  }

  // ---- Camera ----
  updateCamera(snap = false) {
    const p = this.player;
    const targetX = p.x + p.w / 2 - CANVAS_WIDTH * CAMERA_OFFSET_X;
    const targetY = p.y + p.h / 2 - CANVAS_HEIGHT / 2;

    if (snap) {
      this.camera.x = targetX;
      this.camera.y = targetY;
    } else {
      this.camera.x += (targetX - this.camera.x) * CAMERA_LERP;
      this.camera.y += (targetY - this.camera.y) * CAMERA_LERP;
    }

    // Clamp camera to level bounds
    const maxX = this.parsed.cols * TILE_SIZE - CANVAS_WIDTH;
    const maxY = this.parsed.rows * TILE_SIZE - CANVAS_HEIGHT;
    this.camera.x = Math.max(0, Math.min(maxX, this.camera.x));
    this.camera.y = Math.max(0, Math.min(maxY, this.camera.y));
  }

  // ---- Update particles ----
  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.3;
      p.life--;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ---- Main update ----
  update(dt) {
    if (this.state !== 'playing') return;
    this.time += dt;

    const p = this.player;
    const parsed = this.parsed;

    // Horizontal input
    let moveDir = 0;
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) moveDir -= 1;
    if (this.keys['ArrowRight'] || this.keys['KeyD']) moveDir += 1;

    if (moveDir !== 0) {
      p.vx += moveDir * MOVE_SPEED * 0.35;
      p.facing = moveDir;
      if (p.vx > MAX_RUN_SPEED) p.vx = MAX_RUN_SPEED;
      if (p.vx < -MAX_RUN_SPEED) p.vx = -MAX_RUN_SPEED;
    } else {
      p.vx *= p.onGround ? FRICTION : AIR_FRICTION;
      if (Math.abs(p.vx) < 0.1) p.vx = 0;
    }

    // Physics movement
    moveX(p, parsed);
    moveY(p, parsed);

    // Reset double jump when grounded
    if (p.onGround) {
      p.usedDoubleJump = false;
    }

    // Invincibility timer
    if (p.invincible > 0) p.invincible--;

    // Check fall death
    if (p.y > parsed.rows * TILE_SIZE + 100) {
      this.handleDeath();
      return;
    }

    // Spikes
    if (checkSpikes(p, parsed.spikes)) {
      this.handleDeath();
      return;
    }

    // Coin collection
    const playerBox = { x: p.x, y: p.y, w: p.w, h: p.h };
    for (const coin of parsed.coins) {
      if (coin.collected) continue;
      const coinBox = {
        x: coin.x - 14, y: coin.y - 14, w: 28, h: 28,
      };
      if (aabb(playerBox, coinBox)) {
        coin.collected = true;
        this.coinsCollected++;
        this.score += 100;
        this.spawnCoinParticles(coin.x, coin.y);
        this.callbacks.onScoreChange?.(this.score, this.coinsCollected);
      }
    }

    // Enemy collisions
    for (const enemy of parsed.enemies) {
      if (!enemy.alive) continue;
      const enemyBox = { x: enemy.x, y: enemy.y, w: enemy.w, h: enemy.h };
      if (aabb(playerBox, enemyBox)) {
        // If falling onto enemy, stomp it
        if (p.vy > 0 && p.y + p.h - enemy.y < 24) {
          enemy.alive = false;
          p.vy = -JUMP_FORCE * 0.6;
          this.score += 200;
          this.spawnEnemyDeathParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2);
          this.callbacks.onScoreChange?.(this.score, this.coinsCollected);
        } else if (p.invincible <= 0) {
          this.handleDeath();
          return;
        }
      }
    }

    // Update enemies
    for (const enemy of parsed.enemies) {
      if (enemy.alive) updateEnemy(enemy, parsed);
    }

    // Flag / level complete
    if (parsed.flag) {
      const flagBox = { x: parsed.flag.x, y: parsed.flag.y, w: parsed.flag.w, h: parsed.flag.h };
      if (aabb(playerBox, flagBox)) {
        this.state = 'levelcomplete';
        this.score += this.coinsCollected * 50; // bonus
        this.score += 500; // completion bonus
        this.totalCoinsAll += this.coinsCollected;
        this.callbacks.onScoreChange?.(this.score, this.coinsCollected);
        this.callbacks.onStateChange?.(this.state);
        return;
      }
    }

    // Particles
    this.updateParticles();

    // Camera
    this.updateCamera();

    // Screen shake
    if (this.shakeTime > 0) this.shakeTime--;
  }

  handleDeath() {
    this.lives--;
    this.spawnDeathParticles(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2);
    this.shakeTime = 20;
    this.shakeAmount = 8;
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.callbacks.onLivesChange?.(this.lives);
      this.callbacks.onStateChange?.(this.state);
    } else {
      // Respawn at start
      this.player.x = this.parsed.playerStart.x;
      this.player.y = this.parsed.playerStart.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.invincible = 60;
      this.camera.x = 0;
      this.camera.y = 0;
      this.updateCamera(true);
      this.callbacks.onLivesChange?.(this.lives);
    }
  }

  // ---- Render ----
  render() {
    const ctx = this.ctx;
    const cw = CANVAS_WIDTH;
    const ch = CANVAS_HEIGHT;

    // Screen shake offset
    let shakeX = 0, shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * this.shakeAmount;
      shakeY = (Math.random() - 0.5) * this.shakeAmount;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    drawBackground(ctx, this.camera, cw, ch);
    drawTiles(ctx, this.parsed, this.camera, cw, ch);
    drawCoins(ctx, this.parsed.coins, this.camera, this.time);
    drawFlag(ctx, this.parsed.flag, this.camera, this.time);
    drawEnemies(ctx, this.parsed.enemies, this.camera, this.time);

    // Player blink when invincible
    if (this.player.invincible <= 0 || Math.floor(this.time / 60) % 2 === 0) {
      drawPlayer(ctx, this.player, this.camera, this.time);
    }

    drawParticles(ctx, this.particles, this.camera);

    ctx.restore();
  }

  // ---- Main loop ----
  loop = (timestamp) => {
    if (this.lastTime === 0) this.lastTime = timestamp;
    const dt = Math.min(timestamp - this.lastTime, 33);
    this.lastTime = timestamp;

    this.update(dt);
    if (this.parsed) this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  start() {
    if (this.rafId) return;
    this.lastTime = 0;
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  // ---- State helpers for UI ----
  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.callbacks.onStateChange?.(this.state);
    }
  }

  resume() {
    if (this.state === 'paused') {
      this.state = 'playing';
      this.callbacks.onStateChange?.(this.state);
    }
  }
}
