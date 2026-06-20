// ============================================================
//  Level Parser - converts ASCII rows into game objects
// ============================================================

import { TILES, TILE_SIZE } from './constants';

export function parseLevel(levelData) {
  const rows = levelData.rows;
  const tileRows = [];
  const coins = [];
  const enemies = [];
  const spikes = [];
  let flag = null;
  let playerStart = levelData.playerStart
    ? { x: levelData.playerStart.x * TILE_SIZE, y: levelData.playerStart.y * TILE_SIZE }
    : { x: 2 * TILE_SIZE, y: 15 * TILE_SIZE };

  for (let r = 0; r < rows.length; r++) {
    const row = [];
    for (let c = 0; c < rows[r].length; c++) {
      const ch = rows[r][c];
      const worldX = c * TILE_SIZE;
      const worldY = r * TILE_SIZE;

      switch (ch) {
        case 'G':
          row.push(TILES.GROUND);
          break;
        case 'D':
          row.push(TILES.DIRT);
          break;
        case 'S':
          row.push(TILES.STONE);
          break;
        case 'P':
          row.push(TILES.PLATFORM);
          break;
        case '^':
          row.push(TILES.SPIKE);
          spikes.push({ x: worldX, y: worldY, w: TILE_SIZE, h: TILE_SIZE });
          break;
        case 'C':
          row.push(TILES.EMPTY);
          coins.push({
            x: worldX + TILE_SIZE / 2,
            y: worldY + TILE_SIZE / 2,
            collected: false,
            animOffset: Math.random() * Math.PI * 2,
          });
          break;
        case 'E':
          row.push(TILES.EMPTY);
          enemies.push({
            x: worldX,
            y: worldY,
            w: TILE_SIZE,
            h: TILE_SIZE,
            vx: -1.4,
            animOffset: Math.random() * Math.PI * 2,
            alive: true,
          });
          break;
        case 'F':
          row.push(TILES.EMPTY);
          flag = { x: worldX, y: worldY - TILE_SIZE * 2, w: TILE_SIZE, h: TILE_SIZE * 3, animOffset: 0 };
          break;
        case '@':
          row.push(TILES.EMPTY);
          playerStart = { x: worldX, y: worldY };
          break;
        default:
          row.push(TILES.EMPTY);
      }
    }
    tileRows.push(row);
  }

  const cols = tileRows.length > 0 ? tileRows[0].length : 0;

  return {
    tiles: tileRows,
    cols,
    rows: tileRows.length,
    coins,
    enemies,
    spikes,
    flag,
    playerStart,
    name: levelData.name,
    hint: levelData.hint,
    totalCoins: coins.length,
  };
}

export function getTile(parsed, col, row) {
  if (row < 0 || row >= parsed.rows) return TILES.EMPTY;
  if (col < 0 || col >= parsed.cols) return TILES.EMPTY;
  return parsed.tiles[row][col];
}

export function isSolidTile(tile) {
  return tile === TILES.GROUND || tile === TILES.DIRT || tile === TILES.STONE || tile === TILES.PLATFORM;
}
