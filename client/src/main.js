import { fetchMap, connectEvents, join, sendLeave } from './net.js';
import { showJoin, hideJoin } from './join.js';
import { startHud } from './hud.js';
import { startControls } from './controls.js';
import { createGame } from './game.js';

const joinRoot = document.getElementById('join');
const hud = document.getElementById('hud');
const controls = document.getElementById('controls');

let started = false;

async function start() {
  const map = await fetchMap();
  connectEvents();
  showJoin(joinRoot, async (name, look) => {
    const id = await join(name, look);
    hideJoin(joinRoot);
    hud.hidden = false;
    controls.hidden = false;
    if (!started) {
      started = true;
      startHud(document);
      startControls(controls, map);
      createGame({ map, myId: id });
    }
  });
  window.addEventListener('pagehide', sendLeave);
}

start().catch((err) => {
  joinRoot.hidden = false;
  joinRoot.textContent = `Could not reach the flat: ${err.message}`;
});
