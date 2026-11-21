// The Phaser scene. It draws the flat from the server's map and renders
// whatever the latest snapshot says. It owns no game rules.
import Phaser from 'phaser';
import { bus } from './bus.js';
import { BASE, DEFAULT_BASE, OVERLAY, TILE, TILE_NAMES, buildTileCanvas } from './tiles.js';
import { buildCharacterCanvas, normalizeLook } from './character.js';
import { DISPENSER_LABELS, FOOD_NAMES } from './food.js';

const EXTERIOR_TILES = 20;
const EXTERIOR_COLOUR = '#3a2c4a';
const FRAME_W = 16;
const FRAME_H = 24;
const FEET_OFFSET = 9; // sprite centre sits this far above the server's feet point
const LABEL_STYLE = {
  fontFamily: 'monospace',
  fontSize: '5px',
  color: '#fff8e7',
  backgroundColor: 'rgba(20, 10, 25, 0.6)',
  padding: { x: 2, y: 1 },
};
const WANT_COLOUR = { pending: '#fff8e7', eating: '#ffd27a', done: '#9fd08a' };

export class FlatScene extends Phaser.Scene {
  constructor() {
    super('Flat');
    this.people = new Map();
    this.guests = [];
    this.stationLabels = new Map();
    this.followed = null;
    this.latest = null;
  }

  create() {
    this.map = this.registry.get('map');
    this.myId = this.registry.get('myId');

    const tex = this.textures.addCanvas('tiles', buildTileCanvas());
    TILE_NAMES.forEach((name, i) => tex.add(name, 0, i * TILE, 0, TILE, TILE));
    this.drawMap();

    // Outside the flat is a plain exterior colour, so any window size has something behind it.
    const pad = EXTERIOR_TILES * TILE;
    const worldW = this.map.width * TILE;
    const worldH = this.map.height * TILE;
    this.cameras.main.setBackgroundColor(EXTERIOR_COLOUR);
    this.cameras.main.setBounds(-pad, -pad, worldW + 2 * pad, worldH + 2 * pad);
    this.applyZoom();
    this.scale.on('resize', () => this.applyZoom());

    this.onState = (e) => { this.latest = e.detail; };
    bus.addEventListener('state', this.onState);
    this.events.once('shutdown', () => bus.removeEventListener('state', this.onState));
  }

  // Narrow screens (phones) get a smaller zoom so more of the flat fits.
  applyZoom() {
    this.cameras.main.setZoom(this.scale.width < 700 ? 2 : 3);
  }

  drawMap() {
    this.map.rows.forEach((row, ty) => {
      [...row].forEach((ch, tx) => {
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        this.add.image(cx, cy, 'tiles', BASE[ch] ?? DEFAULT_BASE).setDepth(0);
        if (OVERLAY[ch]) this.add.image(cx, cy, 'tiles', OVERLAY[ch]).setDepth(1);
        if (DISPENSER_LABELS[ch]) this.label(cx, cy - 10, DISPENSER_LABELS[ch], 5);
      });
    });
  }

  label(x, y, text, depth = 20) {
    return this.add.text(x, y, text, LABEL_STYLE)
      .setOrigin(0.5, 1)
      .setResolution(3)
      .setDepth(depth);
  }

  // One texture per distinct look, shared by everyone who has it.
  charKey(lookIndexes) {
    const look = normalizeLook(lookIndexes);
    const key = `char-${Object.values(look).join('-')}`;
    if (!this.textures.exists(key)) {
      const tex = this.textures.addCanvas(key, buildCharacterCanvas(look));
      for (let i = 0; i < 12; i++) tex.add(String(i), 0, i * FRAME_W, 0, FRAME_W, FRAME_H);
      for (let dir = 0; dir < 4; dir++) {
        this.anims.create({
          key: `${key}-walk-${dir}`,
          frames: [1, 0, 2, 0].map((s) => ({ key, frame: String(dir * 3 + s) })),
          frameRate: 8,
          repeat: -1,
        });
      }
    }
    return key;
  }

  update() {
    if (!this.latest) return;
    this.syncPeople(this.latest);
    this.syncGuests(this.latest);
    this.syncStations(this.latest);
    this.followMe();
    for (const e of this.people.values()) this.animate(e);
  }

  syncPeople(s) {
    const seen = new Set();
    for (const p of s.players) {
      seen.add(p.id);
      let e = this.people.get(p.id);
      if (!e) {
        const key = this.charKey(p.look);
        const sprite = this.add.sprite(p.x, p.y - FEET_OFFSET, key, '0');
        e = {
          key,
          sprite,
          name: this.label(0, 0, p.name, 30),
          hand: this.label(0, 0, '', 30),
        };
        this.people.set(p.id, e);
      }
      e.target = { x: p.x, y: p.y - FEET_OFFSET };
      e.dir = p.dir;
      e.moving = p.moving;
      const handText = p.hand ? `(${FOOD_NAMES[p.hand]})` : '';
      if (e.hand.text !== handText) e.hand.setText(handText);
      const colour = p.id === this.myId ? '#ffd27a' : '#fff8e7';
      if (e.name.style.color !== colour) e.name.setColor(colour);
    }
    for (const [id, e] of this.people) {
      if (seen.has(id)) continue;
      e.sprite.destroy();
      e.name.destroy();
      e.hand.destroy();
      this.people.delete(id);
    }
  }

  animate(e) {
    if (!e.target) return;
    const s = e.sprite;
    s.x += (e.target.x - s.x) * 0.45;
    s.y += (e.target.y - s.y) * 0.45;
    s.setDepth(s.y);
    if (e.moving) {
      s.anims.play(`${e.key}-walk-${e.dir}`, true);
    } else {
      s.anims.stop();
      s.setFrame(String(e.dir * 3));
    }
    e.name.setPosition(s.x, s.y - 12);
    e.hand.setPosition(s.x, s.y - 20);
    e.name.setDepth(s.y + 1);
    e.hand.setDepth(s.y + 1);
  }

  syncGuests(s) {
    if (this.guests.length) return;
    this.guests = s.guests.map((g) => {
      const x = g.x * TILE + TILE / 2;
      const y = g.y * TILE + TILE;
      const sprite = this.add.sprite(x, y, this.charKey(g.look), '0').setOrigin(0.5, 1).setDepth(y);
      const text = this.label(x, y - 26, '', 30);
      return { sprite, text, name: g.name };
    });
  }

  followMe() {
    const me = this.people.get(this.myId);
    if (me && this.followed !== me.sprite) {
      this.followed = me.sprite;
      this.cameras.main.startFollow(me.sprite, true, 0.15, 0.15);
    }
  }

  syncStations(s) {
    this.syncGuestBubbles(s);

    for (const st of s.stations) {
      const key = `${st.x},${st.y}`;
      const text = stationText(st);
      let label = this.stationLabels.get(key);
      if (!text) {
        if (label) label.setText('');
        continue;
      }
      if (!label) {
        label = this.label(st.x * TILE + TILE / 2, st.y * TILE - 2, '', 30);
        this.stationLabels.set(key, label);
      }
      if (label.text !== text) label.setText(text);
    }
  }

  // Each guest's name and what they still want.
  syncGuestBubbles(s) {
    s.guests.forEach((g, i) => {
      const gv = this.guests[i];
      if (!gv) return;
      const lines = [g.name, ...g.wants.map((w) => `${FOOD_NAMES[w.food]}${w.state === 'done' ? ' ✓' : w.state === 'eating' ? ' …' : ''}`)];
      const text = lines.join('\n');
      if (gv.text.text !== text) {
        gv.text.setText(text);
        gv.text.setColor(WANT_COLOUR[g.wants.some((w) => w.state === 'pending') ? 'pending' : 'done']);
      }
    });
  }
}


function stationText(st) {
  const left = Math.ceil(st.left);
  const food = (f) => FOOD_NAMES[f] ?? f;
  switch (st.kind) {
    case 'board':
      if (st.phase === 'busy') return `chopping ${left}s`;
      if (st.phase === 'ready') return `${food(st.items[0])} ready`;
      return '';
    case 'pot':
    case 'oven':
      if (st.phase === 'busy') return `${st.kind === 'pot' ? 'simmering' : 'roasting'} ${left}s`;
      if (st.phase === 'ready') return `${st.kind === 'pot' ? 'soup' : 'roast'} ready`;
      return st.items.length ? `${st.items.length}/3 in` : '';
    case 'bowl':
      if (st.phase === 'ready') return 'salad ready';
      return st.items.length ? `${st.items.length}/2 in` : '';
    default:
      return '';
  }
}
