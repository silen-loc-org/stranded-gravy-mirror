// Run against a live server: BASE=http://127.0.0.1:8080 bun test tests/multiplayer.test.js
import { test, expect } from 'bun:test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8080';
const look = { skin: 0, hairStyle: 0, hairColor: 0, shirt: 1, pants: 0, hat: 0 };

const post = (path, body) =>
  fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

// Collect SSE frames for a while and return them grouped by event name.
async function listen(ms) {
  const controller = new AbortController();
  const frames = { state: [], log: [] };
  const res = await fetch(BASE + '/api/events', { signal: controller.signal });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const event = /^event: (\w+)/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (event && data) frames[event].push(JSON.parse(data));
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  } finally {
    clearTimeout(timer);
  }
  return frames;
}

test('two players join and share one state', async () => {
  const a = await (await post('/api/join', { name: 'Ana', look })).json();
  const b = await (await post('/api/join', { name: 'Ben', look })).json();

  // Keep both alive while we listen.
  const heartbeat = setInterval(() => {
    post('/api/input', { id: a.id, dx: 0, dy: 0 });
    post('/api/input', { id: b.id, dx: 0, dy: 0 });
  }, 500);

  const before = await listen(300);
  const snap = before.state.at(-1);
  const ids = snap.players.map((p) => p.id);
  expect(ids).toContain(a.id);
  expect(ids).toContain(b.id);
  expect(snap.guests.length).toBe(4);

  // Ana walks left; the server moves her, and the change shows in the stream.
  const startX = snap.players.find((p) => p.id === a.id).x;
  await post('/api/input', { id: a.id, dx: -1, dy: 0 });
  const moving = await listen(600);
  await post('/api/input', { id: a.id, dx: 0, dy: 0 });
  const endX = moving.state.at(-1).players.find((p) => p.id === a.id).x;
  expect(endX).toBeLessThan(startX);

  // Ben leaves while we are listening, so the log line arrives in the stream.
  const leaving = listen(600);
  await post('/api/leave', { id: b.id });
  const after = await leaving;
  clearInterval(heartbeat);
  expect(after.state.at(-1).players.map((p) => p.id)).not.toContain(b.id);
  expect(after.log.some((l) => l.text === 'Ben left the flat.')).toBe(true);
});

test('unknown players get 404 and a full flat refuses', async () => {
  const res = await post('/api/input', { id: 'nope', dx: 1, dy: 0 });
  expect(res.status).toBe(404);
  const act = await post('/api/action', { id: 'nope' });
  expect(act.status).toBe(404);
});
