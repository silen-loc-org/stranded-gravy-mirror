// Keyboard, an on-screen stick, and a use button. Input is sent to the server
// as a direction vector; use is a separate POST.
import { bus, emit } from './bus.js';
import { DIRS, FLAVOR } from './food.js';
import { myId, sendAction, sendInput } from './net.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const USE_KEYS = new Set(['Space', 'Enter', 'KeyE']);
const DEADZONE = 0.2;

export function startControls(root, map) {
  const stick = root.querySelector('#stick');
  const knob = root.querySelector('#knob');
  const useButton = root.querySelector('#use');
  const held = new Set();
  let stickVec = [0, 0];
  let stickPointer = null;
  let latest = null;
  let lastSent = { dx: 9, dy: 9, at: 0 };

  bus.addEventListener('state', (e) => { latest = e.detail; });

  const typing = () => document.activeElement?.tagName === 'INPUT';

  const keyVec = () => {
    let dx = 0;
    let dy = 0;
    for (const code of held) {
      const d = KEY_DIRS[code];
      if (d) { dx += d[0]; dy += d[1]; }
    }
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };

  const updateStick = (e) => {
    const rect = stick.getBoundingClientRect();
    const max = rect.width / 2;
    let dx = (e.clientX - (rect.left + max)) / max;
    let dy = (e.clientY - (rect.top + max)) / max;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    knob.style.transform = `translate(${dx * max * 0.6}px, ${dy * max * 0.6}px)`;
    stickVec = Math.hypot(dx, dy) < DEADZONE ? [0, 0] : [dx, dy];
  };

  stick.addEventListener('pointerdown', (e) => {
    stickPointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    updateStick(e);
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickPointer) updateStick(e);
  });
  const releaseStick = (e) => {
    if (e.pointerId !== stickPointer) return;
    stickPointer = null;
    stickVec = [0, 0];
    knob.style.transform = '';
  };
  stick.addEventListener('pointerup', releaseStick);
  stick.addEventListener('pointercancel', releaseStick);

  // Facing tile for the local player, mirroring the server's rule, so we can
  // show a short note on decor the server doesn't act on.
  const useNow = () => {
    const me = latest?.players.find((p) => p.id === myId());
    if (me && map) {
      const [fx, fy] = DIRS[me.dir];
      const tx = Math.floor(me.x / 16) + fx;
      const ty = Math.floor(me.y / 16) + fy;
      const ch = map.rows[ty]?.[tx];
      if (FLAVOR[ch]) emit('toast', FLAVOR[ch]);
    }
    sendAction();
  };

  useButton.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    useNow();
  });

  window.addEventListener('keydown', (e) => {
    if (typing()) return;
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      held.add(e.code);
    }
    if (USE_KEYS.has(e.code) && !e.repeat) {
      e.preventDefault();
      useNow();
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  // Send the current direction when it changes, plus a heartbeat once a second.
  setInterval(() => {
    if (!myId()) return;
    const [dx, dy] = stickVec[0] || stickVec[1] ? stickVec : keyVec();
    const now = Date.now();
    const changed = dx !== lastSent.dx || dy !== lastSent.dy;
    if (changed || now - lastSent.at > 1000) {
      lastSent = { dx, dy, at: now };
      sendInput(dx, dy);
    }
  }, 60);
}
