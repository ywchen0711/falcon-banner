// Windows over the map: talk, menus, banners and the small panels.
import { ctx, W, H, text, textW, windowBox, HAND, bar } from './gfx.js';
import { input } from './input.js';
import { frame, clock, pushLayer } from './core.js';
import { sfx } from './audio.js';
import { PEOPLE } from './data.js';
import { makeDoll, portrait } from './doll.js';

// ---------- talk ----------
// lines: [speaker id, text] | ['#', narration] | ['@', name, text]; faces: who's who on the map (for portraits)
const faceCache = {};
export function faceOf(id, units = []) {
  const u = units.find((v) => v.id === id);
  if (u && u.doll) return portrait(u.doll, 48);
  if (!faceCache[id] && PEOPLE[id]) faceCache[id] = portrait(makeDoll(PEOPLE[id].base), 48);
  return faceCache[id] || null;
}
// breaks a line of Chinese (or mixed) text to a width
export function wrap(s, w) {
  const out = []; let cur = '';
  for (const ch of s) {
    if (textW(cur + ch) > w) { out.push(cur); cur = ch === ' ' ? '' : ch; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
// ?fast in the address shows each line at once (for testing)
const FAST = typeof location !== 'undefined' && location.search.includes('fast');
export async function talk(lines, units = []) {
  for (const L of lines) {
    const narr = L[0] === '#', anon = L[0] === '@';
    const name = narr ? '' : anon ? L[1] : (PEOPLE[L[0]] || { name: L[0] }).name, str = anon ? L[2] : L[1];
    const face = narr || anon ? null : faceOf(L[0], units), rows = wrap(str, face ? 330 : 400);
    let shown = FAST ? str.length : 0;
    const off = pushLayer(() => {
      if (narr) {
        ctx.fillStyle = 'rgba(4,6,14,0.82)'; ctx.fillRect(0, 0, W, H);
        let n = Math.floor(shown);
        rows.forEach((r, i) => { const part = r.slice(0, Math.max(0, n)); n -= r.length; text(part, W / 2 - textW(r) / 2, 140 + i * 18 - rows.length * 9, '#e8dcc0'); });
        return;
      }
      const y = H - 92;
      windowBox(8, y, W - 16, 84);
      if (face) { ctx.fillStyle = '#0c1020'; ctx.fillRect(18, y + 14, 56, 56); ctx.drawImage(face, 22, y + 18); }
      const tx = face ? 86 : 22;
      if (name) { windowBox(tx - 6, y - 16, textW(name) + 20, 22); text(name, tx + 4, y - 11, '#ffe8a8'); }
      let n = Math.floor(shown);
      rows.forEach((r, i) => { const part = r.slice(0, Math.max(0, n)); n -= r.length; text(part, tx, y + 14 + i * 16); });
      if (shown >= str.length && Math.floor(clock.t * 3) % 2) text('▼', W - 30, y + 64, '#ffd870');
    });
    await frame();
    while (shown < str.length) {
      shown += clock.dt * 40;
      if (input.pressed('a') || input.pressed('b')) shown = str.length;
      if (Math.floor(shown) % 3 === 0) sfx('text');
      await frame();
    }
    while (!input.pressed('a') && !input.pressed('b')) await frame();
    sfx('cursor');
    off();
  }
}

// ---------- menus ----------
// options: [{ label, disabled? }]; returns the index chosen, or -1 for back
export async function menu(options, x, y, { w = 0, title = '', start = 0, onMove = null, cancel = true } = {}) {
  let i = start;
  const width = w || Math.max(...options.map((o) => textW(o.label))) + 40, h = options.length * 16 + 14 + (title ? 16 : 0);
  if (x + width > W - 4) x = W - 4 - width;
  if (y + h > H - 4) y = H - 4 - h;
  const off = pushLayer(() => {
    windowBox(x, y, width, h);
    let yy = y + 8;
    if (title) { text(title, x + 12, yy, '#ffe8a8'); yy += 16; }
    options.forEach((o, k) => {
      text(o.label, x + 22, yy + k * 16, o.disabled ? '#707080' : o.color || '#f8f8f8');
      if (o.right) text(o.right, x + width - 12, yy + k * 16, o.disabled ? '#707080' : '#c8d0ff', { align: 'right' });
    });
    ctx.drawImage(HAND, x + 6 + Math.round(Math.sin(clock.t * 8)), yy + i * 16 + 1);
  });
  if (onMove) onMove(i);
  await frame();
  for (;;) {
    if (input.repeat('down')) { i = (i + 1) % options.length; sfx('cursor'); if (onMove) onMove(i); }
    if (input.repeat('up')) { i = (i + options.length - 1) % options.length; sfx('cursor'); if (onMove) onMove(i); }
    if (input.pressed('a')) { if (options[i].disabled) sfx('buzz'); else { sfx('ok'); off(); return i; } }
    if (cancel && input.pressed('b')) { sfx('cancel'); off(); return -1; }
    await frame();
  }
}

// ---------- a big band of words across the middle ("玩家回合") ----------
export async function banner(s, col = '#7ab0ff', sub = '') {
  const t0 = clock.t, len = 1.4;
  const off = pushLayer(() => {
    const k = (clock.t - t0) / len, slide = k < 0.2 ? (1 - k / 0.2) : k > 0.8 ? -(k - 0.8) / 0.2 : 0;
    ctx.globalAlpha = Math.max(0, Math.min(1, k < 0.2 ? k / 0.2 : k > 0.8 ? (1 - k) / 0.2 : 1));
    ctx.fillStyle = 'rgba(5,8,20,0.75)'; ctx.fillRect(0, H / 2 - 24, W, 48);
    ctx.fillStyle = col; ctx.fillRect(0, H / 2 - 24, W, 2); ctx.fillRect(0, H / 2 + 22, W, 2);
    ctx.save(); ctx.translate(W / 2 + slide * W * 0.6, H / 2 - (sub ? 14 : 8)); ctx.scale(2, 2); text(s, 0, -2, '#ffffff', { align: 'center' }); ctx.restore();
    if (sub) text(sub, W / 2 + slide * W * 0.6, H / 2 + 10, '#d0d8ff', { align: 'center' });
    ctx.globalAlpha = 1;
  });
  while (clock.t - t0 < len) await frame();
  off();
}

// a note in the middle until A is pressed
export async function notice(lines, col = '#ffe8a8') {
  const w = Math.max(...lines.map((l) => textW(l))) + 40, h = lines.length * 16 + 20;
  const off = pushLayer(() => { windowBox(W / 2 - w / 2, H / 2 - h / 2, w, h); lines.forEach((l, i) => text(l, W / 2, H / 2 - h / 2 + 10 + i * 16, i ? '#f8f8f8' : col, { align: 'center' })); });
  await frame();
  while (!input.pressed('a') && !input.pressed('b')) await frame();
  sfx('ok'); off();
}

export { bar };
