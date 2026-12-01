// The whole game: the title, the nine chapters one after another (their story, the preparations and the battle),
// the party and its wagon carried between them, and the save after each chapter won.
import { ctx, W, H, text } from './gfx.js';
import { input, setupTouch } from './input.js';
import { start, frame, wait, clock, view, pushLayer } from './core.js';
import { playMusic, sfx, stopMusic } from './audio.js';
import { ITEMS, PEOPLE } from './data.js';
import { CHAPTERS } from './story.js';
import { setupBattle, runBattle, battle, centerOn } from './battle.js';
import { saveUnit, makeUnit, levelUp } from './rules.js';
import { talk, menu, notice } from './ui.js';
import { equipScreen } from './equip.js';
import { drawDoll, DIRS, makeDoll } from './doll.js';

setupTouch();
start();

// ---------- the save ----------
const SAVE = 'falconbanner-save-v2';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (e) { return null; } };
// the lobby's cloud saves (Pixel Playground, /save.js): pulled once at the start, pushed after every save
let cloud = null;
try { cloud = await import('/save.js'); await Promise.race([cloud.pull('falcon-banner', SAVE), new Promise((r) => setTimeout(r, 3000))]); } catch (e) { cloud = null; }
const store = (s) => { try { localStorage.setItem(SAVE, JSON.stringify(s)); if (cloud) cloud.touch('falcon-banner', SAVE); } catch (e) { /* private mode */ } };
const fresh = () => ({ ch: 0, party: [], supply: [] });
// people who join: kept in the order they came, Kael always first
function join(state, id) { if (!state.party.some((p) => p.id === id)) state.party.push({ id, saved: null }); }

async function fade(out, sec = 0.5) {
  let k = 0;
  const off = pushLayer(() => { ctx.fillStyle = `rgba(0,0,0,${out ? k : 1 - k})`; ctx.fillRect(0, 0, W, H); });
  while (k < 1) { k = Math.min(1, k + clock.dt / sec); await frame(); }
  if (!out) off();
  return off;
}

// ---------- the title ----------
async function title() {
  setupBattle(CHAPTERS[0], [], []);
  const B = battle();
  playMusic('title');
  const heroes = ['kael', 'nora', 'hizuki', 'mei', 'aolin', 'ishia', 'zeros'].map((id) => makeDoll(PEOPLE[id].base));
  const off = pushLayer(() => {
    B.cam.x = (Math.sin(clock.t * 0.08) * 0.5 + 0.5) * (B.MW * 32 - W); B.camT = null;
    ctx.fillStyle = 'rgba(6,10,24,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 74); ctx.scale(3, 3); text('隼旗戰記', 0, -6, '#ffe8a8', { align: 'center', shadow: '#301800' }); ctx.restore();
    text('FALCON BANNER　－　七族之誓', W / 2, 100, '#c0a060', { align: 'center' });
    heroes.forEach((d, i) => drawDoll(ctx, d, 'walk', DIRS.right, 1 + Math.floor(clock.t * 9 + i * 2) % 8, W / 2 - 132 + i * 44, 182));
    text('LPC 素材角色・CC-BY-SA 3.0（見 CREDITS）', W / 2, H - 18, '#707890', { align: 'center' });
  });
  await frame();
  const saved = load();
  const opts = [{ label: '新遊戲' }];
  if (saved && saved.ch < CHAPTERS.length) opts.push({ label: '繼續　' + CHAPTERS[saved.ch].title.split('　')[0] });
  const i = await menu(opts, W / 2 - 70, 204, { w: 140, cancel: false, start: opts.length - 1 });
  const black = await fade(true);
  off();
  return { state: i === 1 ? saved : fresh(), black };
}

// ---------- a chapter ----------
async function chapter(state) {
  const ch = CHAPTERS[state.ch];
  for (const id of ch.join || []) join(state, id);
  // a copy of the wagon, so a lost battle leaves the saved one as it was
  const supply = [...state.supply, ...ch.supply].map((it) => (typeof it === 'string' ? { id: it, uses: ITEMS[it].uses } : { ...it }));
  const B = setupBattle(ch, state.party, supply);
  window.B = B;
  if (SKIP) return fightIt(state, ch, B);
  playMusic(ch.music[0]);
  const black = pushLayer(() => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); });
  await talk(ch.intro, B.units);
  black();
  await fade(false, 0.6);
  const k = B.units.find((u) => u.id === 'kael'); centerOn(k.x, k.y, true);
  await chapterCard(ch);
  await talk(ch.opening, B.units);
  // preparations: the paper doll
  for (;;) {
    const i = await menu([{ label: '開始戰鬥' }, { label: '整理裝備' }, { label: '作戰目標' }], W / 2 - 60, 110, { w: 120, title: '出擊準備', cancel: false });
    if (i === 0) break;
    if (i === 1) await equipScreen(B.units.filter((u) => u.side === 'player'), B, 0);
    if (i === 2) await notice([ch.title, '目標：' + ch.goal, '敗北條件：凱爾陣亡', '同伴倒下時會撤退，下一章歸隊。']);
  }
  return fightIt(state, ch, B);
}
async function fightIt(state, ch, B) {
  const result = await runBattle();
  stopMusic(0.4);
  if (result === 'lose') {
    await wait(0.5);
    await notice(['GAME OVER', '凱爾倒下了……', '按 Z 重新挑戰這一章']);
    return 'retry';
  }
  playMusic('victory');
  await notice(['勝利！', ch.goal + '　達成']);
  playMusic('sad');
  await talk(ch.ending, B.units);
  // the party as it stands now (those carried off the field come back healed), the wagon, and what the story gives
  const units = B.units.filter((u) => u.id && u.side === 'player');
  for (const u of units) { const p = state.party.find((q) => q.id === u.id); if (p) p.saved = saveUnit(u); else state.party.push({ id: u.id, saved: saveUnit(u) }); }
  state.supply = B.supply.map((it) => ({ ...it }));
  const A = ch.after || {};
  for (const id of A.join || []) join(state, id);
  for (const [id, list] of Object.entries(A.items || {})) {
    const p = state.party.find((q) => q.id === id); if (!p) continue;
    if (!p.saved) p.saved = saveUnit(makeUnit(id, 'player', 0, 0));
    for (const it of list) (p.saved.items.length < 5 ? p.saved.items : state.supply).push({ id: it, uses: ITEMS[it].uses });
  }
  for (const [id, list] of Object.entries(A.skills || {})) {
    const p = state.party.find((q) => q.id === id); if (!p) continue;
    if (!p.saved) p.saved = saveUnit(makeUnit(id, 'player', 0, 0));
    for (const s of list) if (!p.saved.skills.includes(s)) p.saved.skills.push(s);
  }
  for (const it of A.supply || []) state.supply.push({ id: it, uses: ITEMS[it].uses });
  state.ch++;
  store(state);
  const off = await fade(true, 1);
  const last = state.ch >= CHAPTERS.length;
  const card = pushLayer(() => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 110); ctx.scale(2, 2); text(last ? '全劇終' : ch.title.split('　')[0] + '　完', 0, -6, '#ffe8a8', { align: 'center' }); ctx.restore();
    text(last ? '感謝遊玩《隼旗戰記》！' : '下一章　「' + CHAPTERS[state.ch].title.split('　')[1] + '」', W / 2, 160, '#c0c8e0', { align: 'center' });
    text(last ? '七族的隼旗，永遠飄揚。' : '進度已自動存檔', W / 2, 196, '#8090a8', { align: 'center' });
    text('按 Z 繼續', W / 2, 250, '#ffffff', { align: 'center' });
  });
  off();
  await wait(1);
  while (!input.pressed('a')) await frame();
  card();
  return last ? 'end' : 'next';
}
async function chapterCard(ch) {
  const t0 = clock.t;
  const off = pushLayer(() => {
    const k = clock.t - t0, a = Math.min(1, k * 2, Math.max(0, (2.6 - k) * 2));
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,6,14,0.8)'; ctx.fillRect(0, H / 2 - 30, W, 60);
    ctx.save(); ctx.translate(W / 2, H / 2 - 10); ctx.scale(2, 2); text(ch.title, 0, -4, '#ffe8a8', { align: 'center' }); ctx.restore();
    text('目標：' + ch.goal, W / 2, H / 2 + 14, '#d0d8ff', { align: 'center' }); ctx.globalAlpha = 1;
  });
  await wait(2.8);
  off();
}

// ---------- testing: ?battle goes straight to the fight; ?ch=N starts at chapter N with the party it would have ----------
const Q = new URLSearchParams(location.search), SKIP = Q.has('battle');
function testState(n) {
  const s = fresh();
  for (let i = 0; i < n; i++) { for (const id of CHAPTERS[i].join || []) join(s, id); for (const id of (CHAPTERS[i].after || {}).join || []) join(s, id); }
  for (const p of s.party) {
    const u = makeUnit(p.id, 'player', 0, 0);
    while (u.lv < n * 2 + 2) levelUp(u, () => 0.45);
    for (let i = 0; i < n; i++) { const A = CHAPTERS[i].after || {}; for (const sk of (A.skills || {})[p.id] || []) u.skills.push(sk); for (const it of (A.items || {})[p.id] || []) u.items.push({ id: it }); }
    p.saved = saveUnit(u);
  }
  s.ch = n;
  return s;
}

(async () => {
  for (;;) {
    let state;
    if (Q.has('ch')) state = testState(+Q.get('ch') - 1);
    else { const t = await title(); state = t.state; t.black(); }
    for (;;) {
      const r = await chapter(state);
      // (the party only changes when a chapter is won, so a retry starts from the same state)
      if (r === 'retry') continue;
      if (r === 'end') break;
    }
    view.layers.length = 0;
    if (Q.has('ch')) break;
  }
})();
