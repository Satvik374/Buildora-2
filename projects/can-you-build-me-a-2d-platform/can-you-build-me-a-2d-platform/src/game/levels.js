// ============================================================
//  Level Data - Tile-based level definitions
//  Each level is a 2D grid. See constants.js for TILES enum.
// ============================================================

import { TILES } from './constants';

// Tile legend:
//  . = empty
//  G = ground (grass top)
//  D = dirt
//  S = stone
//  P = platform (floating, solid)
//  ^ = spike (hazard)
//  C = coin
//  E = enemy spawn (slime)
//  F = flag (goal / level end)
//  @ = player spawn

export const LEVEL_1 = {
  name: 'Sunrise Plains',
  hint: 'Use Arrow Keys / WASD to move • Space to jump • Collect coins & reach the flag!',
  rows: [
    '....................................................................................................',
    '....................................................................................................',
    '....................................................................................................',
    '....................................................................................................',
    '..........................C.C.C....................................................................F',
    '....................................................................................................',
    '............................P.P.P...................C.C.C.........................................',
    '....................................................................................................',
    '......C.C.....................E............P.P.P.......................C.C.C.......................',
    '.....................P.P.P..............................E.............................P.P.P.........',
    '....................................................................................................',
    '.......E..............C......................E..........C.......E...................C..............',
    '....P.P.P....................................................................................P.P.P.',
    '.................P.P.P..............................P.P.P..........................P.P.P...........',
    '............................E...............C.C.C................................E..................',
    '....................................................................................................',
    'GGGGGGGGGGGGGGG..GGGGGGGGGGGGGGG..GGGGGGGGGGGGGGGGG..GGGGGGGGGGGGGGGGG..GGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  ],
  playerStart: { x: 2, y: 15 },
};

export const LEVEL_2 = {
  name: 'Crystal Caverns',
  hint: 'Watch out for spikes! Double-jump to reach high platforms.',
  rows: [
    '....................................................................................................',
    '....................................................................................................',
    '....................................................................................................',
    '..........C.C..........................C.C.C.......................................................',
    '....................................................................................................',
    '.....P.P.P..........P.P.P..........P.P.P..........P.P.P..........P.P.P.............................',
    '....................................................................................................',
    '................C.C.......................C.C........................C.C...................C.C.....',
    '......E..............................E........................E......................E.............',
    '....P.P.P..........P.P.P..........P.P.P..........P.P.P..........P.P.P..........P.P.P................',
    '....................................................................................................',
    '..........................C.C.C............................................C.C.C..................F',
    '........E..............E..............E..............E..............E.............................',
    '....P.P.P..........P.P.P..........P.P.P..........P.P.P..........P.P.P..........P.P.P................',
    '....................................................................................................',
    'GGGGGGG..GGGGGGG^^GGGGGGGGG..GGGGGGGGG^^GGGGGGGGG..GGGGGGGGG^^GGGGGGGGG..GGGGGGGGG..GGGGGGGGGGGGGGGGGGG',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  ],
  playerStart: { x: 2, y: 14 },
};

export const LEVEL_3 = {
  name: 'Sky Fortress',
  hint: 'Final level! Long jumps and tricky enemies ahead. Good luck!',
  rows: [
    '....................................................................................................',
    '....................................................................................................',
    '....................................................................................................',
    '......C.C.................C.C.C..............................C.C.........................C.C.C.......',
    '....................................................................................................',
    '...P.P.P........P.P.P............P.P.P............P.P.P............P.P.P............P.P.P...........',
    '....................................................................................................',
    '..........C.C.................C.C..........E.................C.C..........E.........................',
    '....P.P.P........P.P.P............P.P.P............P.P.P............P.P.P............P.P.P...........',
    '....................................................................................................',
    '..........E.................E..............E..................E..............E.....................F',
    '....P.P.P........P.P.P............P.P.P............P.P.P............P.P.P............P.P.P...........',
    '....................................................................................................',
    '..........C.C.................C.C........................C.C....................C.C.................',
    '....P.P.P........P.P.P............P.P.P............P.P.P............P.P.P............P.P.P...........',
    'GGGGGG^^^GGGGG..GGGGGGG^^^GGG..GGGGGGGG^^^GGGGG..GGGGGGGGG^^^GGG..GGGGGGGGG^^^GGGGG..GGGGGGGGGGGGGGGGGGG',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
    'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
  ],
  playerStart: { x: 2, y: 14 },
};

export const LEVELS = [LEVEL_1, LEVEL_2, LEVEL_3];
