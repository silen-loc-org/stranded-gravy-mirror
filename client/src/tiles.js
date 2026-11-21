// Map tiles are drawn in code into one canvas, so the client ships no images.
// Each glyph in the server's map maps to a tile name here.

export const TILE = 16;

export const BASE = {
  '#': 'wall',
  w: 'window',
  k: 'kitchen',
  R: 'rug',
};
export const DEFAULT_BASE = 'wood';

export const OVERLAY = {
  C: 'counter', I: 'counter', Z: 'sink', S: 'stove', O: 'oven', F: 'fridge',
  G: 'greens', L: 'loaf', B: 'board', N: 'bowl', T: 'table', c: 'chair',
  K: 'cabinet', p: 'plant', V: 'couch', Q: 'coffee',
};

const r = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const counterBase = (ctx) => {
  r(ctx, 0, 0, 16, 16, '#6b4220');
  r(ctx, 0, 0, 16, 4, '#d9a86c');
  r(ctx, 0, 4, 16, 1, '#b8864a');
  r(ctx, 1, 6, 14, 9, '#8b5a2b');
  r(ctx, 7, 6, 2, 9, '#6b4220');
};

const DRAW = {
  wall(ctx) {
    r(ctx, 0, 0, 16, 16, '#e9d8b4');
    r(ctx, 0, 0, 16, 3, '#c9a677');
    r(ctx, 0, 8, 16, 1, '#d9c39c');
    r(ctx, 0, 15, 16, 1, '#d5bd93');
  },
  window(ctx) {
    DRAW.wall(ctx);
    r(ctx, 2, 3, 12, 9, '#8fd3f4');
    r(ctx, 3, 4, 3, 2, '#c9f0ff');
    r(ctx, 2, 3, 12, 1, '#5b3a1e');
    r(ctx, 2, 11, 12, 1, '#5b3a1e');
    r(ctx, 2, 3, 1, 9, '#5b3a1e');
    r(ctx, 13, 3, 1, 9, '#5b3a1e');
    r(ctx, 7, 3, 2, 9, '#5b3a1e');
  },
  wood(ctx) {
    r(ctx, 0, 0, 16, 16, '#b7834f');
    for (const y of [3, 7, 11, 15]) r(ctx, 0, y, 16, 1, '#9a6a3c');
    r(ctx, 5, 0, 1, 3, '#9a6a3c');
    r(ctx, 12, 4, 1, 3, '#9a6a3c');
    r(ctx, 3, 8, 1, 3, '#9a6a3c');
    r(ctx, 9, 12, 1, 3, '#9a6a3c');
  },
  kitchen(ctx) {
    r(ctx, 0, 0, 16, 16, '#efeadf');
    r(ctx, 0, 0, 8, 8, '#cfc7b5');
    r(ctx, 8, 8, 8, 8, '#cfc7b5');
  },
  rug(ctx) {
    r(ctx, 0, 0, 16, 16, '#7d4a3a');
    r(ctx, 1, 1, 14, 14, '#8f5a48');
    r(ctx, 3, 3, 10, 10, '#7d4a3a');
    r(ctx, 7, 3, 2, 10, '#c9a25a');
    r(ctx, 3, 7, 10, 2, '#c9a25a');
  },
  counter: counterBase,
  sink(ctx) {
    counterBase(ctx);
    r(ctx, 4, 6, 8, 6, '#9aa5b1');
    r(ctx, 5, 7, 6, 4, '#6c7a89');
    r(ctx, 7, 1, 2, 3, '#c0c8d0');
  },
  stove(ctx) {
    counterBase(ctx);
    r(ctx, 2, 6, 12, 9, '#2d2d2d');
    r(ctx, 4, 8, 3, 3, '#777');
    r(ctx, 9, 8, 3, 3, '#777');
    r(ctx, 4, 12, 3, 2, '#777');
    r(ctx, 9, 12, 3, 2, '#777');
  },
  oven(ctx) {
    counterBase(ctx);
    r(ctx, 1, 5, 14, 10, '#c8c8c8');
    r(ctx, 3, 7, 10, 6, '#333');
    r(ctx, 4, 8, 8, 4, '#8a4b22');
    r(ctx, 6, 6, 4, 1, '#222');
  },
  fridge(ctx) {
    r(ctx, 0, 0, 16, 16, '#f4f6f8');
    r(ctx, 0, 0, 16, 1, '#c9d1d8');
    r(ctx, 0, 15, 16, 1, '#c9d1d8');
    r(ctx, 0, 7, 16, 1, '#aab4bd');
    r(ctx, 12, 3, 1, 3, '#8a96a0');
    r(ctx, 12, 9, 1, 4, '#8a96a0');
  },
  board(ctx) {
    counterBase(ctx);
    r(ctx, 3, 5, 10, 7, '#c8985a');
    r(ctx, 3, 5, 10, 1, '#e2b57c');
    r(ctx, 5, 8, 6, 1, '#a8733f');
  },
  bowl(ctx) {
    counterBase(ctx);
    r(ctx, 3, 6, 10, 6, '#f2ede0');
    r(ctx, 4, 11, 8, 1, '#cfc7b5');
    r(ctx, 5, 7, 2, 2, '#5f9b4a');
    r(ctx, 9, 7, 2, 2, '#e07b39');
  },
  greens(ctx) {
    r(ctx, 0, 0, 16, 16, '#7a5230');
    r(ctx, 1, 1, 14, 14, '#8f623b');
    r(ctx, 2, 5, 12, 1, '#5c3a22');
    r(ctx, 3, 2, 4, 4, '#3f9a4a');
    r(ctx, 8, 3, 5, 4, '#56b35f');
    r(ctx, 4, 9, 4, 4, '#2f7d3a');
    r(ctx, 9, 9, 4, 4, '#3f9a4a');
  },
  loaf(ctx) {
    r(ctx, 0, 0, 16, 16, '#7a5230');
    r(ctx, 1, 1, 14, 14, '#8f623b');
    r(ctx, 2, 5, 12, 1, '#5c3a22');
    r(ctx, 2, 9, 12, 1, '#5c3a22');
    r(ctx, 3, 2, 10, 3, '#d9a25b');
    r(ctx, 3, 6, 10, 3, '#c98c46');
    r(ctx, 3, 10, 10, 3, '#d9a25b');
  },
  table(ctx) {
    r(ctx, 0, 0, 16, 16, '#7a4a22');
    r(ctx, 1, 1, 14, 14, '#9a6236');
    r(ctx, 0, 0, 16, 1, '#5c3517');
    r(ctx, 0, 15, 16, 1, '#5c3517');
  },
  chair(ctx) {
    r(ctx, 3, 2, 10, 3, '#6e4020');
    r(ctx, 2, 5, 12, 8, '#b07a45');
    r(ctx, 2, 5, 12, 1, '#8f5d30');
    r(ctx, 3, 13, 2, 3, '#5a3517');
    r(ctx, 11, 13, 2, 3, '#5a3517');
  },
  cabinet(ctx) {
    r(ctx, 0, 0, 16, 16, '#8a5a30');
    r(ctx, 0, 0, 16, 1, '#5c3517');
    r(ctx, 7, 1, 1, 14, '#5a3517');
    r(ctx, 5, 7, 1, 2, '#f0d070');
    r(ctx, 10, 7, 1, 2, '#f0d070');
  },
  plant(ctx) {
    r(ctx, 4, 10, 8, 1, '#c9663b');
    r(ctx, 5, 11, 6, 5, '#b5562f');
    r(ctx, 4, 2, 8, 8, '#3f9a4a');
    r(ctx, 6, 0, 4, 3, '#56b35f');
    r(ctx, 2, 5, 3, 4, '#2f7d3a');
    r(ctx, 11, 5, 3, 4, '#2f7d3a');
  },
  couch(ctx) {
    r(ctx, 0, 1, 16, 15, '#2e6f8e');
    r(ctx, 0, 1, 16, 1, '#1f4d63');
    r(ctx, 1, 2, 14, 4, '#3a86ad');
    r(ctx, 1, 8, 14, 6, '#3a86ad');
    r(ctx, 0, 13, 16, 3, '#24566f');
  },
  coffee(ctx) {
    r(ctx, 1, 3, 14, 11, '#6b4424');
    r(ctx, 1, 3, 14, 1, '#8b5a33');
    r(ctx, 2, 12, 2, 2, '#4a2e18');
    r(ctx, 12, 12, 2, 2, '#4a2e18');
    r(ctx, 5, 6, 6, 4, '#e8dcc0');
  },
};

export const TILE_NAMES = Object.keys(DRAW);

// Returns a canvas with every tile laid out in a row, plus the tile names in order.
export function buildTileCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * TILE_NAMES.length;
  canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  TILE_NAMES.forEach((name, i) => {
    ctx.save();
    ctx.translate(i * TILE, 0);
    DRAW[name](ctx);
    ctx.restore();
  });
  return canvas;
}
