// Procedural 16x24 pixel-art characters. One canvas holds every frame:
// 4 directions (down, left, up, right) x 3 frames (0 = idle, 1 and 2 = step).
// Frame index = dir * 3 + step.
//
// Looks are stored as option indexes (the same shape the server uses), so the
// server never needs to know colors.

export const FRAME_W = 16;
export const FRAME_H = 24;
export const FRAME_COUNT = 12;

const OUTLINE = '#2b1d14';
const EYE = '#1b1b1b';
const SHOE = '#3b2415';

export const ORDER = ['skin', 'hairStyle', 'hairColor', 'shirt', 'pants', 'hat'];

export const OPTIONS = {
  skin: {
    label: 'Skin',
    items: ['#ffdbb4', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e']
      .map((color, i) => ({ name: `Tone ${i + 1}`, color })),
  },
  hairStyle: {
    label: 'Hair',
    items: ['Short', 'Bowl', 'Bun', 'Spiky', 'Long'].map((name) => ({ name })),
  },
  hairColor: {
    label: 'Hair colour',
    items: [
      ['Brown', '#5a3418'],
      ['Black', '#1f1a17'],
      ['Blonde', '#e0b050'],
      ['Red', '#a83a1e'],
      ['Silver', '#c4c4c8'],
      ['Blue', '#2e5aac'],
    ].map(([name, color]) => ({ name, color })),
  },
  shirt: {
    label: 'Shirt',
    items: [
      ['Brick', '#c0392b'],
      ['Ochre', '#e67e22'],
      ['Mustard', '#f1c40f'],
      ['Sage', '#27ae60'],
      ['Teal', '#16a085'],
      ['Plum', '#8e44ad'],
      ['Cream', '#ecf0e1'],
    ].map(([name, color]) => ({ name, color })),
  },
  pants: {
    label: 'Pants',
    items: [
      ['Navy', '#34495e'],
      ['Brown', '#6d4c41'],
      ['Charcoal', '#2c3e50'],
      ['Khaki', '#c8a96a'],
      ['Denim', '#4a6fa5'],
    ].map(([name, color]) => ({ name, color })),
  },
  hat: {
    label: 'Hat',
    items: ['None', 'Beanie', 'Chef', 'Sun hat'].map((name) => ({ name })),
  },
};

export const DEFAULT_LOOK = { skin: 0, hairStyle: 0, hairColor: 0, shirt: 0, pants: 0, hat: 0 };

export function normalizeLook(look) {
  const out = { ...DEFAULT_LOOK };
  for (const key of ORDER) {
    const n = OPTIONS[key].items.length;
    const v = Number.isInteger(look?.[key]) ? look[key] : 0;
    out[key] = ((v % n) + n) % n;
  }
  return out;
}

// Turns option indexes into the colors the drawing code needs.
function resolve(look) {
  return {
    skin: OPTIONS.skin.items[look.skin].color,
    hairStyle: look.hairStyle,
    hairColor: OPTIONS.hairColor.items[look.hairColor].color,
    shirt: OPTIONS.shirt.items[look.shirt].color,
    pants: OPTIONS.pants.items[look.pants].color,
    hat: look.hat,
  };
}

export function buildCharacterCanvas(lookIndexes) {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W * FRAME_COUNT;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d');
  const look = resolve(normalizeLook(lookIndexes));
  for (let dir = 0; dir < 4; dir++) {
    for (let step = 0; step < 3; step++) {
      drawFrame(ctx, (dir * 3 + step) * FRAME_W, dir, step, look);
    }
  }
  return canvas;
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(v * factor);
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function drawFrame(ctx, ox, dir, step, look) {
  const p = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x, y, w, h);
  };
  const side = dir === 1 || dir === 3;
  const back = dir === 2;
  const shirtDark = shade(look.shirt, 0.8);
  const pantsDark = shade(look.pants, 0.7);

  // Legs. Step 1 lifts the left leg, step 2 lifts the right one.
  const legs = side
    ? [[5, pantsDark], [7, look.pants]]
    : [[4, look.pants], [8, look.pants]];
  legs.forEach(([x, color], i) => {
    const lift = (step === 1 && i === 0) || (step === 2 && i === 1) ? 1 : 0;
    p(x, 18 - lift, 4, 4, color);
    p(x, 22 - lift, 4, 2, SHOE);
  });

  // Torso and arms.
  p(side ? 5 : 4, 11, side ? 6 : 8, 7, look.shirt);
  p(side ? 5 : 4, 17, side ? 6 : 8, 1, shirtDark);
  if (side) {
    p(7, 11, 3, 5, shirtDark);
    p(7, 16, 3, 2, look.skin);
  } else {
    p(2, 11, 2, 6, look.shirt);
    p(2, 16, 2, 2, look.skin);
    p(12, 11, 2, 6, look.shirt);
    p(12, 16, 2, 2, look.skin);
  }

  // Head.
  p(3, 2, 10, 9, OUTLINE);
  p(4, 3, 8, 7, look.skin);

  // Hair. 0 Short, 1 Bowl, 2 Bun, 3 Spiky, 4 Long.
  const hc = look.hairColor;
  const style = look.hairStyle;
  const longHair = style === 4;
  if (back) {
    p(3, 2, 10, 9, hc);
  } else {
    p(3, 1, 10, 3, hc);
    if (side) {
      p(dir === 1 ? 9 : 4, 4, 3, longHair ? 7 : 3, hc);
    } else if (style === 1) {
      p(3, 4, 10, 1, hc);
      p(3, 5, 1, 4, hc);
      p(12, 5, 1, 4, hc);
    } else {
      p(3, 4, 2, longHair ? 7 : 2, hc);
      p(11, 4, 2, longHair ? 7 : 2, hc);
    }
  }
  if (style === 2) p(6, 0, 4, 2, hc);
  if (style === 3) {
    p(4, 0, 2, 2, hc);
    p(7, 0, 2, 2, hc);
    p(10, 0, 2, 2, hc);
  }

  // Face.
  if (!back) {
    if (side) {
      p(dir === 1 ? 5 : 10, 6, 1, 2, EYE);
    } else {
      p(5, 6, 1, 2, EYE);
      p(10, 6, 1, 2, EYE);
    }
  }

  // Hats sit on top of everything.
  switch (look.hat) {
    case 1: // Beanie
      p(3, 0, 10, 3, '#c0392b');
      p(3, 3, 10, 1, '#8a2a20');
      break;
    case 2: // Chef
      p(3, 0, 10, 3, '#ffffff');
      p(2, 1, 1, 2, '#ffffff');
      p(13, 1, 1, 2, '#ffffff');
      p(3, 3, 10, 1, '#dcdcdc');
      break;
    case 3: // Sun hat
      p(0, 2, 16, 2, '#e8c27a');
      p(4, 0, 8, 2, '#e8c27a');
      p(4, 2, 8, 1, '#b07a2a');
      break;
    default:
      break;
  }
}
