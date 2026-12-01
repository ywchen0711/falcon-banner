// The whole game: the title, the nine chapters one after another (their story, the preparations and the battle),
// the party and its wagon carried between them, and the save after each chapter won.
import { ctx, W, H, text } from './gfx.js';
import { input, setupTouch } from './input.js';
import { start, frame, wait, clock, view, pushLayer } from './core.js';
import { playMusic, sfx, stopMusic } from './audio.js';
import { ITEMS, PEOPLE, RACES } from './data.js';
import { newEcon, econOf, addRep, shopScreen } from './shop.js';
import { CHAPTERS } from './story.js';
import { setupBattle, runBattle, battle, centerOn, restore, TACTICS } from './battle.js';
import { initSaves, slotScreen, latest } from './saves.js';
import { saveUnit, makeUnit, growTo } from './rules.js';
import { talk, menu, notice } from './ui.js';
import { storyRecap, peopleBook } from './codex.js';
import { equipScreen } from './equip.js';
import { drawDoll, DIRS, makeDoll } from './doll.js';

setupTouch();
start();

// ---------- the saves: five files (saves.js) ----------
await initSaves();
const fresh = () => ({ ch: 0, party: [], supply: [], econ: newEcon() });
// people who join: kept in the order they came, Kael always first
// (someone who joins late comes at about the party's level, so nobody joins far behind)
function join(state, id) {
  if (state.party.some((p) => p.id === id)) return;
  const lvs = state.party.filter((p) => p.saved).map((p) => p.saved.lv), avg = lvs.length ? Math.round(lvs.reduce((a, b) => a + b, 0) / lvs.length) : 0;
  const u = makeUnit(id, 'player', 0, 0);
  growTo(u, avg - 1);
  state.party.push({ id, saved: lvs.length ? saveUnit(u) : null });
}
// who goes into a battle with more friends than places: Kael always, the rest picked (the latest picks kept)
async function chooseDeploy(state, ch) {
  const max = ch.slots.length, pick = new Set(state.deploy && state.deploy.length ? state.deploy : state.party.slice(0, max).map((p) => p.id));
  pick.add('kael');
  for (;;) {
    const opts = state.party.map((p) => ({ label: (pick.has(p.id) ? '◆ ' : '　 ') + PEOPLE[p.id].name, right: 'Lv ' + (p.saved ? p.saved.lv : PEOPLE[p.id].lv), color: pick.has(p.id) ? '#ffffff' : '#9098b0' }));
    opts.push({ label: '　 決定', color: '#ffe8a8' });
    const i = await menu(opts, W / 2 - 90, 10, { w: 180, title: '選擇出擊（' + pick.size + ' / ' + max + '）', cancel: true });
    if (i < 0 || i === state.party.length) break;
    const id = state.party[i].id;
    if (id === 'kael') { sfx('buzz'); continue; }
    if (pick.has(id)) pick.delete(id); else if (pick.size < max) pick.add(id); else sfx('buzz');
  }
  state.deploy = [...pick];
}
const deployed = (state) => (state.deploy && state.deploy.length ? [...state.party.filter((p) => state.deploy.includes(p.id)), ...state.party.filter((p) => !state.deploy.includes(p.id))] : state.party);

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
  const saved = latest();
  const opts = [{ label: '新遊戲', id: 'new' }];
  if (saved && saved.ch < CHAPTERS.length) opts.push({ label: '繼續　' + CHAPTERS[saved.ch].title.split('　')[0] + (saved.battle ? '（戰鬥中）' : saved.atPrep ? '（出擊準備）' : ''), id: 'go' });
  if (saved) opts.push({ label: '讀取存檔', id: 'load' });
  if (saved && saved.ch > 0) opts.push({ label: '劇情回顧', id: 'story' }, { label: '人物介紹', id: 'people' });
  let i, state = null;
  for (;;) {
    i = await menu(opts, W / 2 - 80, 190, { w: 160, cancel: false, start: saved && saved.ch < CHAPTERS.length ? 1 : 0 });
    const id = opts[i].id;
    if (id === 'story') { await storyRecap(saved.ch); continue; }
    if (id === 'people') { await peopleBook(peopleOf(saved)); continue; }
    if (id === 'load') { const s = await slotScreen('load'); if (!s) continue; if (s.ch >= CHAPTERS.length) { await notice(['這個檔案已經通關了。', '請選擇其他檔案或開始新遊戲。']); continue; } state = s; break; }
    state = id === 'go' ? saved : fresh();
    break;
  }
  const black = await fade(true);
  off();
  return { state, black };
}

// ---------- a chapter ----------
async function chapter(state) {
  const ch = CHAPTERS[state.ch];
  for (const id of ch.join || []) join(state, id);
  // a copy of the wagon, so a lost battle leaves the saved one as it was (the chapter's gifts are in it already when
  // the file was saved during the preparations: giftsFor)
  const supply = [...state.supply, ...(state.giftsFor === state.ch ? [] : ch.supply)].map((it) => (typeof it === 'string' ? { id: it, uses: ITEMS[it].uses } : { ...it }));
  // (the purse too is a copy: what a lost battle spent comes back)
  let B = setupBattle(ch, deployed(state), supply, JSON.parse(JSON.stringify(econOf(state))));
  B.lore = state;
  window.B = B;
  if (state.battle) {
    const S = state.battle; delete state.battle;
    restore(S); B.lore = state; playMusic(ch.music[1]);
    await fade(false, 0.5);
    return fightIt(state, ch, B, true);
  }
  if (SKIP) return fightIt(state, ch, B);
  playMusic(ch.music[0]);
  const k = B.units.find((u) => u.id === 'kael');
  // a file saved during the preparations opens on them again; otherwise the chapter's story first
  if (state.atPrep) {
    delete state.atPrep;
    centerOn(k.x, k.y, true); await fade(false, 0.5);
  } else {
    const black = pushLayer(() => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); });
    await talk(ch.intro, B.units);
    black();
    await fade(false, 0.6);
    centerOn(k.x, k.y, true);
    await chapterCard(ch);
    await talk(ch.opening, B.units);
    // the rules of positioning, once
    if (!state.toldTactics) { state.toldTactics = true; await notice(['戰術說明', ...TACTICS]); }
    // a merchant caught on the field cries out
    const m = B.units.find((u) => u.side === 'npc');
    if (m) { centerOn(m.x, m.y); await talk([['@', m.name, '救命啊！我只是個路過的商人！'], ['@', m.name, '誰能護我到戰鬥結束，我的貨全都便宜賣！（站在旁邊可以「交易」）']], B.units); centerOn(k.x, k.y); }
  }
  // preparations: the paper doll
  for (;;) {
    const many = state.party.length > ch.slots.length;
    const opts = [{ label: '開始戰鬥', id: 'go' }, ...(many ? [{ label: '選擇出擊', id: 'deploy' }] : []), { label: '整理裝備', id: 'gear' }, ...(state.ch >= 1 ? [{ label: '隨軍商隊', id: 'shop' }] : []), { label: '劇情回顧', id: 'story' }, { label: '人物介紹', id: 'people' }, { label: '作戰目標', id: 'goal' }, { label: '存檔', id: 'save' }, { label: '讀取存檔', id: 'load' }];
    const i = await menu(opts, W / 2 - 60, 80, { w: 120, title: '出擊準備', cancel: false }), id = opts[i].id;
    if (id === 'go') break;
    if (id === 'deploy') {
      // the gear changed so far is kept, then the field is set again with the new picks
      for (const u of B.units.filter((v) => v.side === 'player')) { const p = state.party.find((q) => q.id === u.id); if (p) p.saved = saveUnit(u); }
      await chooseDeploy(state, ch);
      B = setupBattle(ch, deployed(state), supply, B.econ); B.lore = state; window.B = B;
      const k2 = B.units.find((u) => u.id === 'kael'); centerOn(k2.x, k2.y, true);
    }
    if (id === 'gear') await equipScreen(B.units.filter((u) => u.side === 'player'), B, 0);
    if (id === 'save') { const s = prepState(state, B); await slotScreen('save', s); if (s.slot) state.slot = s.slot; }
    if (id === 'load') {
      const s = await slotScreen('load');
      if (s && s.ch >= CHAPTERS.length) await notice(['這個檔案已經通關了。', '請選擇其他檔案。']);
      else if (s) { stopMusic(0.4); (await fade(true))(); return { load: s }; }
    }
    if (id === 'shop') {
      if (!state.metCaravan) { state.metCaravan = true; await talk(CARAVAN, B.units); }
      const ours = B.units.filter((u) => u.side === 'player');
      await shopScreen({ E: B.econ, n: state.ch + 1, kind: 'camp', name: '隨軍商隊　金鈴的店', supply: B.supply, units: ours, party: [...ours, ...state.party.map((p) => p.saved).filter(Boolean)] });
    }
    if (id === 'story') await storyRecap(state.ch);
    if (id === 'people') await peopleBook(peopleOf(state));
    if (id === 'goal') await notice([ch.title, '目標：' + ch.goal, '敗北條件：凱爾陣亡', '同伴倒下時會撤退，下一章歸隊。', '', ...TACTICS, ...(B.units.some((u) => u.side === 'npc') ? ['戰場上有行商：保護他到最後，他的種族會更喜歡你。'] : [])]);
  }
  return fightIt(state, ch, B);
}
// the caravan's fox, the first time her stall is opened
const CARAVAN = [
  ['jinling', '哎呀，隼旗的騎士大人！我是金鈴，跑遍七族的狐妖商人，從今天起跟著你們的隊伍走。'],
  ['kael', '跟著軍隊走？不怕危險嗎？'],
  ['jinling', '危險的地方才有生意嘛。刀劍、傷藥、盔甲我都有，用不到的東西也可以賣給我。'],
  ['jinling', '打倒敵人時常會撿到各族的素材——鐵礦、妖骨、龍鱗、鬼火……拿來給我家的鐵匠，能鍛出外面買不到的東西。'],
  ['jinling', '不過啊，七族都記仇。殺多了哪一族的人，那一族的工匠就會漲價，甚至不賣你；交上朋友的話，連傳家的寶貝都肯拿出來。'],
  ['kael', '……我記住了。'],
];
// the file saved during the preparations: the party as dressed now, the wagon with the chapter's gifts in it, the purse
function prepState(state, B) {
  const s = JSON.parse(JSON.stringify(state));
  delete s.battle;
  for (const u of B.units.filter((v) => v.side === 'player' && v.id)) { const p = s.party.find((q) => q.id === u.id); if (p) p.saved = saveUnit(u); }
  s.supply = B.supply.map((it) => ({ ...it })); s.giftsFor = s.ch;
  s.econ = JSON.parse(JSON.stringify(B.econ));
  s.atPrep = true;
  return s;
}
const peopleOf = (state) => state.party.map((p) => ({ id: p.id, lv: p.saved ? p.saved.lv : PEOPLE[p.id].lv }));
async function fightIt(state, ch, B, resume = false) {
  const result = await runBattle(resume);
  stopMusic(0.4);
  if (result === 'load') { (await fade(true))(); return { load: B.loaded }; }
  if (result === 'lose') {
    await wait(0.5);
    await notice(['GAME OVER', '凱爾倒下了……']);
    // try the chapter again, or go back to a saved file
    for (;;) {
      const i = await menu([{ label: '重新挑戰' }, { label: '讀取存檔' }], W / 2 - 60, 150, { w: 120, cancel: false });
      if (i === 0) return 'retry';
      const s = await slotScreen('load');
      if (!s) continue;
      if (s.ch >= CHAPTERS.length) { await notice(['這個檔案已經通關了。', '請選擇其他檔案。']); continue; }
      (await fade(true))();
      return { load: s };
    }
  }
  playMusic('victory');
  await notice(['勝利！', ch.goal + '　達成']);
  playMusic('sad');
  await talk(ch.ending, B.units);
  // the party as it stands now (those carried off the field come back healed), the wagon, and what the story gives
  const units = B.units.filter((u) => u.id && u.side === 'player');
  for (const u of units) { const p = state.party.find((q) => q.id === u.id); if (p) p.saved = saveUnit(u); else state.party.push({ id: u.id, saved: saveUnit(u) }); }
  state.supply = B.supply.map((it) => ({ ...it }));
  const E = B.econ, bonus = 300 + (state.ch + 1) * 40, gains = ['戰後清點', '軍資　+' + bonus + ' G（共 ' + (E.gold + bonus) + ' G）'];
  E.gold += bonus;
  // goodwill drifts back a tenth toward nothing each chapter; then those who fought beside us, and merchants kept alive
  for (const r of Object.keys(E.rep)) E.rep[r] *= 0.9;
  for (const r of new Set(B.units.filter((u) => u.side === 'player' && u.id).map((u) => u.race))) addRep(E, r, 3);
  for (const m of B.units.filter((u) => u.side === 'npc' && !u.dead)) {
    addRep(E, m.race, 15); E.friends = (E.friends || 0) + 1;
    gains.push(m.name + '平安脫險！' + RACES[m.race].name + '的好感大幅上升，', '商隊的價格也會再便宜一些。');
  }
  state.econ = E;
  await notice(gains);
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
  // the save: into a file chosen now (the one last used is offered first); B skips it
  await notice([ch.title.split('　')[0] + '　完', '接下來選擇存檔的位置（按 X 可以不存）。']);
  await slotScreen('save', state);
  const off = await fade(true, 1);
  const last = state.ch >= CHAPTERS.length;
  const card = pushLayer(() => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 110); ctx.scale(2, 2); text(last ? '全劇終' : ch.title.split('　')[0] + '　完', 0, -6, '#ffe8a8', { align: 'center' }); ctx.restore();
    text(last ? '感謝遊玩《隼旗戰記》！' : '下一章　「' + CHAPTERS[state.ch].title.split('　')[1] + '」', W / 2, 160, '#c0c8e0', { align: 'center' });
    text(last ? '七族的隼旗，永遠飄揚。' : state.slot ? '已存入檔案 ' + state.slot : '', W / 2, 196, '#8090a8', { align: 'center' });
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
    growTo(u, Math.round(2 + n * 0.85));
    for (let i = 0; i < n; i++) { const A = CHAPTERS[i].after || {}; for (const sk of (A.skills || {})[p.id] || []) u.skills.push(sk); for (const it of (A.items || {})[p.id] || []) u.items.push({ id: it }); }
    p.saved = saveUnit(u);
  }
  s.ch = n; s.econ.gold = 500 + n * 500;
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
      if (r && r.load) { state = r.load; continue; }
      if (r === 'end') break;
    }
    view.layers.length = 0;
    if (Q.has('ch')) break;
  }
})();
