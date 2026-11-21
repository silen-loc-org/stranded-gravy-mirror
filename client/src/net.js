// Thin wrappers around the server API. Actions are POSTs; state and log
// messages come back over one Server-Sent Events stream.
import { emit } from './bus.js';

let playerId = null;

export const myId = () => playerId;

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 404) emit('lost');
  return res;
}

export async function fetchMap() {
  const res = await fetch('/api/map');
  return res.json();
}

export async function join(name, look) {
  const res = await post('/api/join', { name, look });
  if (!res.ok) throw new Error(await res.text());
  playerId = (await res.json()).id;
  return playerId;
}

export function sendInput(dx, dy) {
  return post('/api/input', { id: playerId, dx, dy });
}

export function sendAction() {
  return post('/api/action', { id: playerId });
}

// Used on page hide: sendBeacon survives the page going away.
export function sendLeave() {
  if (!playerId) return;
  navigator.sendBeacon('/api/leave', new Blob([JSON.stringify({ id: playerId })], { type: 'application/json' }));
}

export function connectEvents() {
  const source = new EventSource('/api/events');
  source.addEventListener('state', (e) => emit('state', JSON.parse(e.data)));
  source.addEventListener('log', (e) => emit('log', JSON.parse(e.data)));
  return source;
}
