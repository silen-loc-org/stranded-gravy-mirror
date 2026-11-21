// The "come in" screen: name, look, and a preview. Works with touch and keyboard.
import { OPTIONS, ORDER, DEFAULT_LOOK, normalizeLook, buildCharacterCanvas } from './character.js';

const NAMES = ['Alex', 'Bea', 'Jun', 'Rafa', 'Sol', 'Dani', 'Noor', 'Lena'];

export function showJoin(root, onJoin) {
  root.hidden = false;
  root.innerHTML = `
    <div class="card">
      <h1>Gravy</h1>
      <p class="muted">Cook together, serve the table, keep everyone fed.</p>
      <div class="preview"><canvas width="96" height="144"></canvas></div>
      <label class="row"><span>Name</span>
        <input name="name" maxlength="12" autocomplete="off" value="${NAMES[Math.floor(Math.random() * NAMES.length)]}" />
      </label>
      <div class="options"></div>
      <button class="primary" type="button">Come in</button>
      <p class="error" hidden></p>
    </div>`;

  const look = { ...DEFAULT_LOOK };
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const options = root.querySelector('.options');
  const error = root.querySelector('.error');

  const preview = () => {
    const sheet = buildCharacterCanvas(look);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Frame 0 of the facing direction, scaled 4x.
    ctx.drawImage(sheet, 0, 0, 16, 24, 0, 0, 64, 96);
  };

  for (const key of ORDER) {
    const row = document.createElement('div');
    row.className = 'row option';
    row.innerHTML = `
      <span>${OPTIONS[key].label}</span>
      <button type="button" aria-label="Previous">&lsaquo;</button>
      <b></b>
      <button type="button" aria-label="Next">&rsaquo;</button>`;
    const [prev, , value, next] = row.children;
    const update = () => {
      value.textContent = OPTIONS[key].items[look[key]].name;
      preview();
    };
    const step = (d) => {
      const n = OPTIONS[key].items.length;
      look[key] = (look[key] + d + n) % n;
      update();
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    options.appendChild(row);
    update();
  }

  const button = root.querySelector('button.primary');
  button.addEventListener('click', async () => {
    button.disabled = true;
    error.hidden = true;
    const name = root.querySelector('input[name=name]').value.trim() || 'Friend';
    try {
      await onJoin(name, normalizeLook(look));
    } catch (err) {
      error.textContent = err.message || 'Could not come in. Try again.';
      error.hidden = false;
      button.disabled = false;
    }
  });
  preview();
}

export function hideJoin(root) {
  root.hidden = true;
  root.innerHTML = '';
}
