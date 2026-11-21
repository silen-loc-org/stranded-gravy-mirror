// Names and shared rules the client needs for display. The server owns the
// actual rules; these only label things and give the local flavour text.

export const FOOD_NAMES = {
  veg: 'vegetables',
  greens: 'greens',
  loaf: 'bread loaf',
  chopped_veg: 'chopped vegetables',
  chopped_greens: 'chopped greens',
  soup: 'soup',
  roast: 'roasted vegetables',
  bread: 'bread',
  salad: 'salad',
};

export const DISPENSER_LABELS = { F: 'vegetables', G: 'greens', L: 'bread' };

// Facing index -> tile step. Matches the server.
export const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]];

// Shown as a short note when you use these tiles.
export const FLAVOR = {
  C: 'A counter with a stack of clean towels on it.',
  I: 'The island is dusted with flour, with a few open jars.',
  Z: 'The sink. The tap is running, nobody is in a hurry.',
  K: 'Plates, glasses and a pile of napkins.',
  p: 'A plant somebody keeps meaning to repot.',
  V: 'The couch. Coats are piled on one end.',
  Q: 'Coffee table: a board game, a candle and two mugs.',
  w: 'The window looks out on a grey afternoon.',
  T: 'The table. Chairs fill up as people arrive.',
};
