// The DOM overlay: round status, the guests' orders, what you're carrying,
// and a short log of what's happening in the flat.
import { bus } from './bus.js';
import { FOOD_NAMES } from './food.js';
import { myId } from './net.js';

const LOG_LINES = 4;
const WANT_LABEL = { pending: '', eating: ' (eating)', done: ' (done)' };

export function startHud(root) {
  const round = root.querySelector('#round');
  const guests = root.querySelector('#guests');
  const hand = root.querySelector('#hand');
  const log = root.querySelector('#log');
  const lines = [];

  const pushLine = (text, kind = 'log') => {
    lines.push({ text, kind });
    while (lines.length > LOG_LINES) lines.shift();
    log.replaceChildren(
      ...lines.map((l) => {
        const el = document.createElement('div');
        el.className = l.kind;
        el.textContent = l.text;
        return el;
      }),
    );
  };

  const renderState = (s) => {
    const mins = Math.floor(s.round.time_left / 60);
    const secs = String(Math.floor(s.round.time_left % 60)).padStart(2, '0');
    const status = {
      playing: `${mins}:${secs} left`,
      won: 'Everyone has eaten.',
      lost: 'The food went cold.',
    }[s.round.state];
    round.textContent = `Dinner ${s.round.number} · ${status} · ${s.round.served} served`;

    guests.replaceChildren(
      ...s.guests.map((g) => {
        const row = document.createElement('div');
        row.className = 'guest';
        const wants = g.wants
          .map((w) => `${FOOD_NAMES[w.food]}${WANT_LABEL[w.state]}`)
          .join(', ');
        row.innerHTML = `<b></b><span></span>`;
        row.firstChild.textContent = g.name;
        row.lastChild.textContent = wants;
        return row;
      }),
    );

    const me = s.players.find((p) => p.id === myId());
    hand.textContent = me?.hand ? `Holding: ${FOOD_NAMES[me.hand]}` : 'Hands free';
  };

  bus.addEventListener('state', (e) => renderState(e.detail));
  bus.addEventListener('log', (e) => pushLine(e.detail.text));
  bus.addEventListener('toast', (e) => pushLine(e.detail, 'toast'));
  bus.addEventListener('lost', () => {
    pushLine('You were away too long. Coming back in…', 'toast');
    setTimeout(() => location.reload(), 1500);
  });
}
