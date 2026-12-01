// The paper doll. A person is a list of LPC pieces (body, head, hair, clothes, and whatever armour, helmet, cape
// and weapon they have on), each built by tools/lpc_build.py with every animation in the same rows. The pieces'
// layers are stacked by depth into one sheet per look, so changing gear is only a new list. Sheets are shared by
// everyone who looks the same (a band of brigands in the same gear is one sheet).
import { PIECES, piece } from './assets.js';
import { canvas } from './gfx.js';

// rows: up, left, down, right (hurt, the fall, has only the one row)
export const DIRS = { up: 0, left: 1, down: 2, right: 3 };
export const FRAMES = { walk: 9, slash: 6, thrust: 8, shoot: 13, spellcast: 7, hurt: 6 };

// a piece shown in another metal: a weapon's better grade (keeps the light and dark of each pixel)
const TINT = {
  steel: (r, g, b) => [r * 0.82, g * 0.9, b * 1.12],
  silver: (r, g, b) => [r * 1.08 + 18, g * 1.1 + 20, b * 1.18 + 26],
  dark: (r, g, b) => [r * 0.6, g * 0.55, b * 0.7],
};
const tinted = new Map();
function pieceImage(key, tint) {
  const img = piece(key);
  if (!tint || !img) return img;
  const id = key + '|' + tint;
  if (tinted.has(id)) return tinted.get(id);
  const c = canvas(img.width, img.height); c.x.drawImage(img, 0, 0);
  const d = c.x.getImageData(0, 0, c.width, c.height), p = d.data, f = TINT[tint];
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const r = p[i], g = p[i + 1], b = p[i + 2];
    // only the greys of the metal, not the wood of a handle or the gold of a hilt
    if (Math.max(r, g, b) - Math.min(r, g, b) > 28) continue;
    const [R, G, B] = f(r, g, b); p[i] = Math.min(255, R); p[i + 1] = Math.min(255, G); p[i + 2] = Math.min(255, B);
  }
  c.x.putImageData(d, 0, 0);
  tinted.set(id, c);
  return c;
}

const sheets = new Map();
// list: piece keys, each 'key' or 'key:tint'; anims: the animations wanted (walk and hurt always)
export function makeDoll(list, anims = []) {
  const want = [...new Set(['walk', 'hurt', ...anims])];
  const id = list.join(',') + '|' + want.join(',');
  if (sheets.has(id)) return sheets.get(id);
  const layers = [];
  for (const it of list) {
    const [key, tint] = it.split(':'), P = PIECES[key];
    if (!P) { console.warn('no piece', key); continue; }
    for (const L of P.layers) layers.push({ z: L.z, a: L.a, img: pieceImage(key, tint) });
  }
  layers.sort((a, b) => a.z - b.z);
  // each animation as big as its biggest layer (a swung axe needs 192 pixels, a walk 64)
  const A = {}; let y = 0, w = 0;
  for (const an of want) {
    const sizes = layers.filter((L) => L.a[an]).map((L) => L.a[an][1]);
    if (!sizes.length) continue;
    const fs = Math.max(...sizes), rows = an === 'hurt' ? 1 : 4, n = FRAMES[an];
    A[an] = { y, fs, n, rows }; y += fs * rows; w = Math.max(w, fs * n);
  }
  const c = canvas(w, y);
  for (const an of Object.keys(A)) {
    const { y: y0, fs: FS, n, rows } = A[an];
    for (const L of layers) {
      const a = L.a[an]; if (!a) continue;
      const [ly, fs, ln, lrows] = a, o = (FS - fs) / 2;
      for (let r = 0; r < rows; r++) for (let f = 0; f < n; f++) {
        const sr = Math.min(r, lrows - 1), sf = Math.min(f, ln - 1);
        c.x.drawImage(L.img, sf * fs, ly + sr * fs, fs, fs, f * FS + o, y0 + r * FS + o, fs, fs);
      }
    }
  }
  const doll = { c, A, grey: null };
  sheets.set(id, doll);
  return doll;
}
function greyOf(doll) {
  if (doll.grey) return doll.grey;
  const g = canvas(doll.c.width, doll.c.height); g.x.filter = 'grayscale(1) brightness(0.75)'; g.x.drawImage(doll.c, 0, 0);
  return (doll.grey = g);
}
// draws one frame with the feet at x, y (in a 64-pixel frame the feet are 30 below its middle)
export function drawDoll(g, doll, anim, dir, frame, x, y, { grey = false, alpha = 1, flash = 0 } = {}) {
  const a = doll.A[anim] || doll.A.walk, r = Math.min(dir, a.rows - 1), f = Math.max(0, Math.min(a.n - 1, frame | 0));
  const src = grey ? greyOf(doll) : doll.c, dx = Math.round(x - a.fs / 2), dy = Math.round(y - 30 - a.fs / 2);
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(src, f * a.fs, a.y + r * a.fs, a.fs, a.fs, dx, dy, a.fs, a.fs);
  if (flash > 0) {
    const t = flashCanvas(a.fs); t.x.clearRect(0, 0, a.fs, a.fs); t.x.globalCompositeOperation = 'source-over';
    t.x.drawImage(src, f * a.fs, a.y + r * a.fs, a.fs, a.fs, 0, 0, a.fs, a.fs);
    t.x.globalCompositeOperation = 'source-atop'; t.x.fillStyle = '#fff'; t.x.fillRect(0, 0, a.fs, a.fs);
    g.globalAlpha = alpha * Math.min(1, flash); g.drawImage(t, 0, 0, a.fs, a.fs, dx, dy, a.fs, a.fs);
  }
  g.globalAlpha = 1;
}
const flashes = {};
const flashCanvas = (fs) => flashes[fs] || (flashes[fs] = canvas(fs, fs));
// the head and shoulders, for the talk window and the unit windows: walk, facing down, standing
export function portrait(doll, size = 48) {
  const id = 'face' + size;
  if (doll[id]) return doll[id];
  const a = doll.A.walk, c = canvas(size, size), k = size / 36, o = (a.fs - 64) / 2;
  c.x.drawImage(doll.c, o + 14, a.y + 2 * a.fs + o + 6, 36, 36, 0, 0, 36 * k, 36 * k);
  return (doll[id] = c);
}
