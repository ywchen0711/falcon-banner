// Five save files. Each holds the party between chapters (state) and, when saved in the middle of a battle, the
// battle itself (state.battle). They live in localStorage and travel with the lobby's cloud saves.
import { ctx, W, H, text, windowBox, HAND } from './gfx.js';
import { input } from './input.js';
import { frame, clock, pushLayer } from './core.js';
import { sfx } from './audio.js';
import { CHAPTERS } from './story.js';

export const SLOTS = 5;
const KEY = (i) => 'falconbanner-slot-' + i, OLD = 'falconbanner-save-v3';
let cloud = null;
// the lobby's cloud saves (Pixel Playground, /save.js): every file pulled once at the start (three seconds at most)
export async function initSaves() {
  try {
    cloud = await import('/save.js');
    await Promise.race([Promise.all([...Array(SLOTS)].map((_, i) => cloud.pull('falcon-banner-' + (i + 1), KEY(i + 1)))), new Promise((r) => setTimeout(r, 3000))]);
  } catch (e) { cloud = null; }
  // the single save of the earlier version becomes file 1
  try { if (!localStorage.getItem(KEY(1)) && localStorage.getItem(OLD)) localStorage.setItem(KEY(1), localStorage.getItem(OLD)); } catch (e) { /* private mode */ }
}
export function readSlot(i) { try { return JSON.parse(localStorage.getItem(KEY(i))); } catch (e) { return null; } }
export function writeSlot(i, state) {
  try {
    localStorage.setItem(KEY(i), JSON.stringify({ ...state, slot: i, when: Date.now() }));
    if (cloud) cloud.touch('falcon-banner-' + i, KEY(i));
    return true;
  } catch (e) { return false; }
}
// the most recently written file
export function latest() {
  let best = null;
  for (let i = 1; i <= SLOTS; i++) { const s = readSlot(i); if (s && (!best || (s.when || 0) > (best.when || 0))) best = s; }
  return best;
}
function describe(s) {
  if (!s) return ['（空白）', ''];
  const ch = CHAPTERS[Math.min(s.ch, CHAPTERS.length - 1)], k = (s.party || []).find((p) => p.id === 'kael');
  const lv = k && k.saved ? '凱爾 Lv ' + k.saved.lv : '';
  const where = s.ch >= CHAPTERS.length ? '全劇終' : ch.title + (s.battle ? '　戰鬥中 第 ' + s.battle.turn + ' 回合' : s.atPrep ? '　出擊準備' : '');
  const d = new Date(s.when || 0), when = s.when ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
  return [where, [lv, when].filter(Boolean).join('　')];
}
// the five files: mode 'save' (writes state; asks before writing over a file) or 'load' (returns the state read)
export async function slotScreen(mode, state = null) {
  let i = Math.max(0, ((state && state.slot) || 1) - 1);
  const off = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.9)'; ctx.fillRect(0, 0, W, H);
    windowBox(20, 12, W - 40, 26); text(mode === 'save' ? '存檔　選擇要存入的檔案' : '讀取存檔　選擇檔案', 34, 18, '#ffd070');
    for (let k = 0; k < SLOTS; k++) {
      const [a, b] = describe(readSlot(k + 1)), y = 46 + k * 52;
      windowBox(20, y, W - 40, 48);
      text('檔案 ' + (k + 1), 46, y + 8, k === i ? '#ffffff' : '#a0a8c0');
      text(a, 120, y + 8, readSlot(k + 1) ? '#ffe8a8' : '#707080'); text(b, 120, y + 26, '#c0c8e0');
      if (k === i) ctx.drawImage(HAND, 28 + Math.round(Math.sin(clock.t * 8)), y + 9);
    }
  });
  await frame();
  let result = -1;
  for (;;) {
    if (input.repeat('down')) { i = (i + 1) % SLOTS; sfx('cursor'); }
    if (input.repeat('up')) { i = (i + SLOTS - 1) % SLOTS; sfx('cursor'); }
    if (input.pressed('b')) { sfx('cancel'); break; }
    if (input.pressed('a')) {
      const s = readSlot(i + 1);
      if (mode === 'load') { if (!s) { sfx('buzz'); } else { sfx('ok'); result = s; break; } }
      else {
        if (s && !(await confirm('要覆蓋檔案 ' + (i + 1) + ' 嗎？'))) continue;
        sfx('save'); writeSlot(i + 1, state); state.slot = i + 1; result = i + 1;
        await confirmNote('已存入檔案 ' + (i + 1) + '。');
        break;
      }
    }
    await frame();
  }
  off();
  return result;
}
async function confirm(q) {
  let yes = false;
  const off = pushLayer(() => { windowBox(W / 2 - 100, H / 2 - 30, 200, 60); text(q, W / 2, H / 2 - 22, '#ffffff', { align: 'center' }); text((yes ? '▶' : '　') + '是　　' + (yes ? '　' : '▶') + '否', W / 2, H / 2 + 2, '#ffe8a8', { align: 'center' }); });
  await frame();
  for (;;) {
    if (input.pressed('left') || input.pressed('right')) { yes = !yes; sfx('cursor'); }
    if (input.pressed('a')) { off(); sfx(yes ? 'ok' : 'cancel'); return yes; }
    if (input.pressed('b')) { off(); sfx('cancel'); return false; }
    await frame();
  }
}
async function confirmNote(s) {
  const off = pushLayer(() => { windowBox(W / 2 - 90, H / 2 - 16, 180, 32); text(s, W / 2, H / 2 - 8, '#ffffff', { align: 'center' }); });
  const t0 = clock.t; await frame();
  while (clock.t - t0 < 1.2 && !input.pressed('a')) await frame();
  off();
}
