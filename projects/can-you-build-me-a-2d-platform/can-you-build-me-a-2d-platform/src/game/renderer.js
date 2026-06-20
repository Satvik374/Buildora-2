// ============================================================
//  Renderer - Procedural pixel-art style canvas drawing
// ============================================================

import {
  COLORS, TILE_SIZE, TILES,
  PLAYER_WIDTH, PLAYER_HEIGHT, COIN_SIZE, ENEMY_SIZE,
} from './constants';

// ---- Background layers ----
export function drawBackground(ctx, camera, canvasW, canvasH) {
  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvasH);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.45, COLORS.skyMid);
  grad.addColorStop(1, COLORS.skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Stars (parallax factor 0.1)
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 50; i++) {
    const x = (i * 137 - camera.x * 0.1) % canvasW;
    const xx = x < 0 ? x + canvasW : x;
    const y = ((i * 71) % (canvasH * 0.5));
    const size = (i % 3 === 0) ? 2 : 1;
    ctx.fillRect(xx, y, size, size);
  }

  // Far mountains (parallax 0.2)
  drawMountains(ctx, camera, canvasW, canvasH, 0.2, COLORS.mountainFar, canvasH * 0.52, 140);

  // Near mountains (parallax 0.35)
  drawMountains(ctx, camera, canvasW, canvasH, 0.35, COLORS.mountainNear, canvasH * 0.62, 100);

  // Clouds (parallax 0.15)
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 320 - camera.x * 0.15) % (canvasW + 200)) - 100;
    const xx = cx < -200 ? cx + canvasW + 400 : cx;
    const cy = 40 + (i * 53) % 120;
    drawCloud(ctx, xx, cy);
  }
}

function drawMountains(ctx, camera, canvasW, canvasH, parallax, color, baseY, height) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, canvasH);
  const offset = camera.x * parallax;
  const peakSpacing = 180;
  for (let i = -1; i < canvasW / peakSpacing + 2; i++) {
    const px = i * peakSpacing - (offset % peakSpacing);
    const py = baseY - height + Math.sin(i * 2.3) * 40;
    ctx.lineTo(px, py);
    ctx.lineTo(px + peakSpacing / 2, baseY + 20);
  }
  ctx.lineTo(canvasW, canvasH);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.arc(x + 30, y - 10, 25, 0, Math.PI * 2);
  ctx.arc(x + 55, y, 28, 0, Math.PI * 2);
  ctx.arc(x + 25, y + 8, 22, 0, Math.PI * 2);
  ctx.fill();
}

// ---- Tile rendering ----
export function drawTiles(ctx, parsed, camera, canvasW, canvasH) {
  const startCol = Math.max(0, Math.floor(camera.x / TILE_SIZE));
  const endCol = Math.min(parsed.cols, Math.ceil((camera.x + canvasW) / TILE_SIZE) + 1);

  for (let r = 0; r < parsed.rows; r++) {
    for (let c = startCol; c < endCol; c++) {
      const tile = parsed.tiles[r][c];
      if (tile === TILES.EMPTY) continue;

      const x = c * TILE_SIZE - camera.x;
      const y = r * TILE_SIZE - camera.y;

      switch (tile) {
        case TILES.GROUND:
          drawGroundTile(ctx, x, y);
          break;
        case TILES.DIRT:
          drawDirtTile(ctx, x, y);
          break;
        case TILES.STONE:
          drawStoneTile(ctx, x, y);
          break;
        case TILES.PLATFORM:
          drawPlatformTile(ctx, x, y);
          break;
        case TILES.SPIKE:
          drawSpikeTile(ctx, x, y);
          break;
      }
    }
  }
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawGroundTile(ctx, x, y) {
  // Dirt base
  px(ctx, x, y, TILE_SIZE, TILE_SIZE, COLORS.ground);
  // Grass top
  px(ctx, x, y, TILE_SIZE, 10, COLORS.groundTop);
  px(ctx, x, y + 10, TILE_SIZE, 3, '#5aaa4a');
  // Texture dots
  px(ctx, x + 6, y + 20, 4, 4, COLORS.groundDark);
  px(ctx, x + 30, y + 30, 3, 3, COLORS.groundDark);
  px(ctx, x + 18, y + 38, 4, 3, COLORS.groundDark);
  // Grass blades
  px(ctx, x + 8, y - 3, 3, 4, COLORS.groundTop);
  px(ctx, x + 26, y - 2, 3, 3, COLORS.groundTop);
  // Edge shading
  px(ctx, x, y, 2, TILE_SIZE, 'rgba(0,0,0,0.15)');
  px(ctx, x + TILE_SIZE - 2, y, 2, TILE_SIZE, 'rgba(255,255,255,0.08)');
}

function drawDirtTile(ctx, x, y) {
  px(ctx, x, y, TILE_SIZE, TILE_SIZE, COLORS.ground);
  px(ctx, x, y, TILE_SIZE, 3, COLORS.groundDark);
  px(ctx, x + 6, y + 14, 4, 4, COLORS.groundDark);
  px(ctx, x + 28, y + 8, 3, 3, COLORS.groundDark);
  px(ctx, x + 16, y + 28, 5, 4, COLORS.groundDark);
  px(ctx, x + 36, y + 36, 4, 3, COLORS.groundDark);
  px(ctx, x, y, 2, TILE_SIZE, 'rgba(0,0,0,0.15)');
  px(ctx, x + TILE_SIZE - 2, y, 2, TILE_SIZE, 'rgba(255,255,255,0.06)');
}

function drawStoneTile(ctx, x, y) {
  px(ctx, x, y, TILE_SIZE, TILE_SIZE, COLORS.stone);
  px(ctx, x, y, TILE_SIZE, 3, COLORS.stoneDark);
  // Cracks
  px(ctx, x + 8, y + 10, 2, 14, COLORS.stoneDark);
  px(ctx, x + 24, y + 20, 2, 18, COLORS.stoneDark);
  px(ctx, x + 36, y + 6, 2, 10, COLORS.stoneDark);
  // Highlights
  px(ctx, x + 4, y + 4, 6, 2, 'rgba(255,255,255,0.1)');
  px(ctx, x + 28, y + 30, 8, 2, 'rgba(255,255,255,0.08)');
  px(ctx, x, y, 2, TILE_SIZE, 'rgba(0,0,0,0.15)');
}

function drawPlatformTile(ctx, x, y) {
  px(ctx, x, y, TILE_SIZE, 18, COLORS.ground);
  px(ctx, x, y, TILE_SIZE, 5, COLORS.groundTop);
  px(ctx, x, y + 5, TILE_SIZE, 2, '#5aaa4a');
  // Underside shadow
  px(ctx, x, y + 15, TILE_SIZE, 3, COLORS.groundDark);
  px(ctx, x + 4, y + 9, 3, 3, COLORS.groundDark);
  px(ctx, x + 28, y + 11, 3, 2, COLORS.groundDark);
  // Rounded bottom edge illusion
  px(ctx, x, y + 17, 4, 2, 'rgba(0,0,0,0.2)');
  px(ctx, x + TILE_SIZE - 4, y + 17, 4, 2, 'rgba(0,0,0,0.2)');
}

function drawSpikeTile(ctx, x, y) {
  // Base
  px(ctx, x, y + TILE_SIZE - 8, TILE_SIZE, 8, COLORS.stoneDark);
  // Spikes
  const spikeW = TILE_SIZE / 3;
  for (let i = 0; i < 3; i++) {
    const sx = x + i * spikeW;
    ctx.fillStyle = '#c0c0d0';
    ctx.beginPath();
    ctx.moveTo(sx, y + TILE_SIZE - 8);
    ctx.lineTo(sx + spikeW / 2, y + 6);
    ctx.lineTo(sx + spikeW, y + TILE_SIZE - 8);
    ctx.closePath();
    ctx.fill();
    // Spike highlight
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(sx + 2, y + TILE_SIZE - 8);
    ctx.lineTo(sx + spikeW / 2, y + 10);
    ctx.lineTo(sx + spikeW / 2 - 1, y + TILE_SIZE - 8);
    ctx.closePath();
    ctx.fill();
  }
}

// ---- Coins ----
export function drawCoins(ctx, coins, camera, time) {
  for (const coin of coins) {
    if (coin.collected) continue;
    const x = coin.x - camera.x;
    const y = coin.y - camera.y + Math.sin(time * 0.004 + coin.animOffset) * 4;

    // Spin effect (scale x based on time)
    const spin = Math.abs(Math.cos(time * 0.006 + coin.animOffset));
    const w = COIN_SIZE * spin;
    const halfW = w / 2;
    const halfH = COIN_SIZE / 2;

    // Coin shadow
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y + halfH + 4, halfW, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coin body
    ctx.fillStyle = COLORS.coin;
    ctx.beginPath();
    ctx.ellipse(x, y, halfW, halfH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark edge
    ctx.strokeStyle = COLORS.coinDark;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Shine
    if (spin > 0.3) {
      ctx.fillStyle = COLORS.coinShine;
      ctx.beginPath();
      ctx.ellipse(x - w * 0.15, y - halfH * 0.3, w * 0.15, halfH * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- Enemies ----
export function drawEnemies(ctx, enemies, camera, time) {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const x = enemy.x - camera.x;
    const y = enemy.y - camera.y;
    const bounce = Math.sin(time * 0.005 + enemy.animOffset) * 3;
    const squish = Math.abs(Math.sin(time * 0.005 + enemy.animOffset));
    const w = ENEMY_SIZE + squish * 4;
    const h = ENEMY_SIZE - squish * 4;
    const ox = x + (ENEMY_SIZE - w) / 2;
    const oy = y + bounce + (ENEMY_SIZE - h);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x + ENEMY_SIZE / 2, y + ENEMY_SIZE - 2, w / 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body (rounded slime)
    ctx.fillStyle = COLORS.enemy;
    ctx.beginPath();
    ctx.moveTo(ox, oy + h);
    ctx.quadraticCurveTo(ox, oy + h * 0.2, ox + w / 2, oy + h * 0.1);
    ctx.quadraticCurveTo(ox + w, oy + h * 0.2, ox + w, oy + h);
    ctx.closePath();
    ctx.fill();

    // Dark bottom
    ctx.fillStyle = COLORS.enemyDark;
    ctx.beginPath();
    ctx.moveTo(ox, oy + h);
    ctx.quadraticCurveTo(ox + w / 2, oy + h + 4, ox + w, oy + h);
    ctx.lineTo(ox + w, oy + h - 6);
    ctx.lineTo(ox, oy + h - 6);
    ctx.closePath();
    ctx.fill();

    // Eyes
    const eyeY = oy + h * 0.4;
    const dir = enemy.vx > 0 ? 1 : -1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox + w * 0.35, eyeY, 5, 0, Math.PI * 2);
    ctx.arc(ox + w * 0.65, eyeY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Pupils
    ctx.fillStyle = COLORS.enemyEye;
    ctx.beginPath();
    ctx.arc(ox + w * 0.35 + dir * 1.5, eyeY, 2.5, 0, Math.PI * 2);
    ctx.arc(ox + w * 0.65 + dir * 1.5, eyeY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.strokeStyle = COLORS.enemyDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox + w * 0.38, oy + h * 0.65);
    ctx.lineTo(ox + w * 0.46, oy + h * 0.72);
    ctx.lineTo(ox + w * 0.54, oy + h * 0.65);
    ctx.lineTo(ox + w * 0.62, oy + h * 0.72);
    ctx.stroke();
  }
}

// ---- Flag (goal) ----
export function drawFlag(ctx, flag, camera, time) {
  if (!flag) return;
  const x = flag.x - camera.x;
  const y = flag.y - camera.y;
  const wave = Math.sin(time * 0.005) * 4;

  // Pole
  px(ctx, x + flag.w / 2 - 2, y, 4, flag.h, COLORS.flagPole);
  // Ball on top
  ctx.fillStyle = COLORS.coin;
  ctx.beginPath();
  ctx.arc(x + flag.w / 2, y - 4, 6, 0, Math.PI * 2);
  ctx.fill();

  // Flag fabric
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(x + flag.w / 2 + 2, y + 4);
  ctx.lineTo(x + flag.w / 2 + 36 + wave, y + 12 + wave);
  ctx.lineTo(x + flag.w / 2 + 36 + wave, y + 28 + wave);
  ctx.lineTo(x + flag.w / 2 + 2, y + 32);
  ctx.closePath();
  ctx.fill();

  // Flag outline
  ctx.strokeStyle = COLORS.playerDark;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// ---- Player ----
export function drawPlayer(ctx, player, camera, time) {
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const w = player.w;
  const h = player.h;
  const dir = player.facing >= 0 ? 1 : -1;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + 2, w / 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body (rounded rect) - teal
  ctx.fillStyle = COLORS.player;
  roundRect(ctx, x, y + 10, w, h - 12, 8);
  ctx.fill();

  // Body shading
  ctx.fillStyle = COLORS.playerDark;
  roundRect(ctx, x, y + h - 16, w, 8, 4);
  ctx.fill();

  // Accent stripe (scarf/belt)
  ctx.fillStyle = COLORS.playerAccent;
  px(ctx, x, y + h - 18, w, 3, COLORS.playerAccent);

  // Head (rounded)
  ctx.fillStyle = COLORS.player;
  roundRect(ctx, x + 4, y, w - 8, 18, 6);
  ctx.fill();

  // Visor / face area
  ctx.fillStyle = '#1a1a3e';
  roundRect(ctx, x + 6, y + 4, w - 12, 10, 4);
  ctx.fill();

  // Eyes
  ctx.fillStyle = COLORS.playerEye;
  const eyeX = dir > 0 ? x + w - 14 : x + 8;
  px(ctx, eyeX, y + 7, 4, 4, COLORS.playerEye);
  px(ctx, eyeX + (dir > 0 ? -6 : 6), y + 7, 4, 4, COLORS.playerEye);

  // Eye glints
  px(ctx, eyeX + 1, y + 7, 1, 1, '#a0e8ff');
  px(ctx, eyeX + (dir > 0 ? -5 : 7), y + 7, 1, 1, '#a0e8ff');

  // Legs - animate when running
  if (player.onGround && Math.abs(player.vx) > 0.5) {
    const legPhase = Math.sin(time * 0.02) > 0;
    if (legPhase) {
      px(ctx, x + 6, y + h - 6, 8, 6, COLORS.playerDark);
      px(ctx, x + w - 16, y + h - 3, 8, 3, COLORS.playerDark);
    } else {
      px(ctx, x + 6, y + h - 3, 8, 3, COLORS.playerDark);
      px(ctx, x + w - 16, y + h - 6, 8, 6, COLORS.playerDark);
    }
  } else if (!player.onGround) {
    // Jumping pose
    px(ctx, x + 6, y + h - 4, 8, 4, COLORS.playerDark);
    px(ctx, x + w - 16, y + h - 4, 8, 4, COLORS.playerDark);
  } else {
    px(ctx, x + 6, y + h - 5, 8, 5, COLORS.playerDark);
    px(ctx, x + w - 16, y + h - 5, 8, 5, COLORS.playerDark);
  }

  // Backpack hint
  ctx.fillStyle = COLORS.playerAccent;
  roundRect(ctx, dir > 0 ? x - 2 : x + w - 6, y + 14, 8, 12, 3);
  ctx.fill();
}

// ---- Particles ----
export function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    if (p.life <= 0) continue;
    const x = p.x - camera.x;
    const y = p.y - camera.y;
    const alpha = Math.min(1, p.life / p.maxLife);
    ctx.fillStyle = p.color || COLORS.particle;
    ctx.globalAlpha = alpha;
    ctx.fillRect(x, y, p.size, p.size);
    ctx.globalAlpha = 1;
  }
}

// ---- Helper ----
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
