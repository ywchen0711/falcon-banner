// The economy: 軍資 (gold), the seven races' materials and goodwill, and the places to buy, sell and forge —
// the caravan in camp, a village's market, and the travelling merchants met on the field.
// E (the purse): { gold, mats: { race: n }, rep: { race: -100..100 }, friends: merchants saved }
import { ctx, W, H, text, windowBox, HAND } from './gfx.js';
import { input } from './input.js';
import { frame, clock, pushLayer } from './core.js';
import { sfx } from './audio.js';
import { ITEMS, RACES, RANKS, WTYPE_NAMES, PEOPLE, GENERICS } from './data.js';
import { rankOf, refreshLook } from './rules.js';
import { menu, notice } from './ui.js';

export const newEcon = () => ({ gold: 500, mats: {}, rep: { human: 10 }, friends: 0 });
export const econOf = (state) => (state.econ ||= newEcon());

// ---------- prices, and where each thing comes from ----------
export const PRICE = {
  ironSword: 300, steelSword: 700, silverSword: 1600, ironDagger: 250, steelDagger: 600, rapier: 900, ironLance: 350, steelLance: 800,
  dragonLance: 1500, trident: 1100, halberd: 1400, ironAxe: 330, steelAxe: 750, scythe: 1300, mace: 1000, ironBow: 320, longbow: 700,
  silverBow: 1400, fire: 400, thunder: 900, foxfire: 500, darkness: 1100, holy: 1000, breath: 900, healStaff: 600, vulnerary: 150, elixir: 800,
  leather: 200, chain: 600, plate: 1100, darkPlate: 1600, goldPlate: 2200, cap: 150, ironHelm: 200, legionHelm: 450, wizardHat: 450,
  hornHelm: 500, barbHelm: 220, darkHelm: 800, goldHelm: 1200, tiara: 1000, crown: 1300, redCape: 300, blueCape: 400, whiteCape: 900,
  blackCape: 500, raggedCape: 150, royalCape: 1500,
  demonbane: 2000, dragonbane: 2000, soulAxe: 2000, boneBow: 1600, hellfire: 1800, scaleMail: 1800, featherCape: 1600,
};
// whose craft a thing is (its price follows that race's goodwill; anything not named is the human folk's)
const ORIGIN = {
  thunder: 'immortal', elixir: 'immortal', wizardHat: 'immortal', foxfire: 'yokai', hornHelm: 'yokai', whiteCape: 'yokai',
  dragonLance: 'dragon', breath: 'dragon', scythe: 'ghost', blackCape: 'ghost', holy: 'celestial', goldPlate: 'celestial',
  goldHelm: 'celestial', tiara: 'celestial', silverBow: 'celestial', trident: 'demon', darkness: 'demon', darkPlate: 'demon', darkHelm: 'demon',
};
export const originOf = (id) => ORIGIN[id] || 'human';
// what a race sells only to friends (goodwill 25 or more), from chapter 10 on
const EXCLUSIVE = {
  human: ['silverSword', 'crown', 'royalCape'], immortal: ['thunder', 'elixir'], yokai: ['foxfire', 'whiteCape'], dragon: ['dragonLance', 'breath'],
  ghost: ['scythe', 'blackCape'], celestial: ['holy', 'silverBow', 'goldPlate', 'goldHelm', 'tiara'], demon: ['trident', 'darkness', 'darkPlate', 'darkHelm'],
};
// the common stock, wider as the story goes on (from chapter n)
const TIERS = [
  [1, ['ironSword', 'ironDagger', 'ironLance', 'ironAxe', 'ironBow', 'fire', 'healStaff', 'vulnerary', 'leather', 'cap', 'ironHelm', 'redCape']],
  [8, ['steelSword', 'steelDagger', 'steelLance', 'steelAxe', 'longbow', 'chain', 'legionHelm', 'blueCape', 'barbHelm', 'wizardHat']],
  [16, ['rapier', 'mace', 'halberd', 'plate', 'hornHelm', 'raggedCape']],
];
export const LIKED = 25, HATED = -40;

// ---------- goodwill ----------
export const repOf = (E, r) => Math.round((E.rep && E.rep[r]) || 0);
export function addRep(E, r, d) { if (!RACES[r]) return; E.rep[r] = Math.max(-100, Math.min(100, (E.rep[r] || 0) + d)); }
const MAT = { human: '鐵礦', immortal: '仙露', yokai: '妖骨', dragon: '龍鱗', ghost: '鬼火', celestial: '神羽', demon: '魔晶' };
export const matName = (r) => MAT[r];
// the race most of a chapter's foes belong to: its land's folk (the merchant met there, the village's people)
export function localRace(ch) {
  const n = {};
  for (const [id] of ch.enemies) { const r = (PEOPLE[id] || GENERICS[id] || {}).race; if (r) n[r] = (n[r] || 0) + 1; }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'human';
}
// a race's price: up to 30% off for friends, 30% dearer for foes; each merchant saved takes 3% more off (15% at most)
export function buyPrice(E, id, off = 0) {
  const m = Math.max(0.7, Math.min(1.3, 1 - repOf(E, originOf(id)) / 200)) * (1 - Math.min(0.15, 0.03 * (E.friends || 0))) * (1 - off);
  return Math.round(PRICE[id] * m / 10) * 10;
}
export function sellPrice(it) {
  const I = ITEMS[it.id], p = PRICE[it.id] || 0;
  return Math.floor(p / 2 * (I.uses ? (it.uses ?? I.uses) / I.uses : 1) / 5) * 5;
}
const refuses = (E, id) => repOf(E, originOf(id)) <= HATED;

// what is on sale: kind 'camp' (the caravan), 'village' (arms and medicine), 'merchant' (with his race's own goods)
export function stockFor(n, E, kind, race = null) {
  let list = TIERS.filter(([from]) => n >= from).flatMap(([, l]) => l);
  if (kind === 'village') list = list.filter((id) => ITEMS[id].kind === 'weapon' || ITEMS[id].kind === 'use' || ITEMS[id].kind === 'staff');
  if (kind === 'camp' && n >= 10) for (const r of Object.keys(EXCLUSIVE)) if (repOf(E, r) >= LIKED) list.push(...EXCLUSIVE[r]);
  if (kind === 'merchant' && race) list.unshift(...EXCLUSIVE[race]);
  return [...new Set(list)];
}

// ---------- the forge: a thing, some materials and some gold make a better thing ----------
// rank: the party's best mastery of the weapon's kind it needs (E 0 ... S 5)
export const RECIPES = [
  { out: 'steelSword', base: 'ironSword', mats: { human: 2 }, gold: 100 },
  { out: 'steelLance', base: 'ironLance', mats: { human: 2 }, gold: 100 },
  { out: 'steelAxe', base: 'ironAxe', mats: { human: 2 }, gold: 100 },
  { out: 'steelDagger', base: 'ironDagger', mats: { human: 2 }, gold: 80 },
  { out: 'longbow', base: 'ironBow', mats: { yokai: 1, human: 1 }, gold: 100 },
  { out: 'chain', base: 'leather', mats: { human: 2 }, gold: 80 },
  { out: 'plate', base: 'chain', mats: { human: 3 }, gold: 200 },
  { out: 'elixir', base: 'vulnerary', mats: { immortal: 2 }, gold: 0 },
  { out: 'silverSword', base: 'steelSword', mats: { human: 3, immortal: 1 }, gold: 400, rank: 2 },
  { out: 'thunder', base: 'fire', mats: { immortal: 2 }, gold: 200, rank: 2 },
  { out: 'boneBow', base: 'longbow', mats: { yokai: 3 }, gold: 250, rank: 2 },
  { out: 'scaleMail', base: 'chain', mats: { dragon: 3 }, gold: 300 },
  { out: 'featherCape', base: 'redCape', mats: { celestial: 3 }, gold: 200 },
  { out: 'demonbane', base: 'steelSword', mats: { celestial: 2, demon: 1 }, gold: 300, rank: 3 },
  { out: 'dragonbane', base: 'steelLance', mats: { demon: 2, dragon: 1 }, gold: 300, rank: 3 },
  { out: 'soulAxe', base: 'steelAxe', mats: { immortal: 2, ghost: 1 }, gold: 300, rank: 3 },
  { out: 'hellfire', base: 'fire', mats: { ghost: 3 }, gold: 250, rank: 3 },
];

// ---------- the screens ----------
// a list with a cursor (scrolling) and a few lines about the row picked; returns the row, or -1
async function pick(title, rows, info, start = 0) {
  const N = 11;
  let i = Math.min(start, Math.max(0, rows.length - 1)), top = Math.max(0, i - N + 1);
  const off = pushLayer(() => {
    windowBox(16, 34, W - 32, N * 16 + 24); text(title, 28, 40, '#ffe8a8');
    if (!rows.length) text('（沒有東西）', 44, 58, '#808898');
    for (let k = 0; k < N && top + k < rows.length; k++) {
      const r = rows[top + k], y = 58 + k * 16;
      text(r.label, 44, y, r.disabled ? '#707080' : r.color || '#f8f8f8');
      if (r.right) text(r.right, W - 30, y, r.disabled ? '#707080' : '#ffe08a', { align: 'right' });
    }
    text((top > 0 ? '▲' : '') + (top + N < rows.length ? '▼' : ''), W - 30, 40, '#a0a8c0', { align: 'right' });
    if (rows.length) ctx.drawImage(HAND, 26 + Math.round(Math.sin(clock.t * 8)), 59 + (i - top) * 16);
    windowBox(16, H - 64, W - 32, 58);
    (rows.length && info ? info(i) : []).slice(0, 3).forEach((l, k) => text(l, 28, H - 58 + k * 16, k ? '#c0c8e0' : '#ffffff'));
  });
  await frame();
  for (;;) {
    if (rows.length && input.repeat('down')) { i = (i + 1) % rows.length; sfx('cursor'); }
    if (rows.length && input.repeat('up')) { i = (i + rows.length - 1) % rows.length; sfx('cursor'); }
    top = Math.min(Math.max(top, i - N + 1), i);
    if (input.pressed('a') && rows.length) { if (rows[i].disabled) sfx('buzz'); else { off(); return i; } }
    if (input.pressed('b')) { sfx('cancel'); off(); return -1; }
    await frame();
  }
}
const itemInfo = (id) => { const I = ITEMS[id]; return [I.name + (I.kind === 'weapon' ? '　' + WTYPE_NAMES[I.type] + '　威力 ' + I.mt + '　命中 ' + I.hit + (I.crit ? '　必殺 ' + I.crit : '') : ''), I.desc || '']; };
const matsText = (E) => Object.keys(MAT).map((r) => MAT[r] + ' ' + (E.mats[r] || 0)).join('　');

// the seven races' goodwill, and what it does
async function repScreen(E) {
  const off = pushLayer(() => {
    windowBox(16, 34, W - 32, 196); text('七族好感　（影響價格；好感高會賣專屬品，太低會拒絕交易）', 28, 40, '#ffe8a8');
    Object.keys(RACES).forEach((r, k) => {
      const v = repOf(E, r), y = 62 + k * 22, x0 = 84, w = 200, mid = x0 + w / 2;
      text(RACES[r].name, 34, y, RACES[r].col);
      ctx.fillStyle = '#1a2038'; ctx.fillRect(x0, y + 2, w, 8);
      ctx.fillStyle = v >= 0 ? '#60d080' : '#e06060'; ctx.fillRect(v >= 0 ? mid : mid + v, y + 2, Math.abs(v), 8);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(mid, y, 1, 12);
      text(String(v), x0 + w + 34, y, '#ffffff', { align: 'right' });
      const m = Math.max(0.7, Math.min(1.3, 1 - v / 200));
      text(v <= HATED ? '拒絕交易' : (v >= LIKED ? '專屬品　' : '') + '價格 ×' + m.toFixed(2), x0 + w + 40, y, v <= HATED ? '#ff8080' : v >= LIKED ? '#80ff90' : '#c0c8e0');
    });
    text('素材：' + matsText(E), 28, 62 + 7 * 22, '#c0c8e0');
    windowBox(16, H - 64, W - 32, 58);
    text('打倒某族的士兵，該族好感會下降；帶同族的同伴出擊、', 28, H - 58, '#c0c8e0');
    text('招降、拜訪村莊、救下行商會上升。每章結束會稍微淡忘。', 28, H - 42, '#c0c8e0');
    text('救下的行商：' + (E.friends || 0) + ' 位（每位讓價格再便宜 3%，最多 15%）', 28, H - 26, '#c0c8e0');
  });
  await frame();
  while (!input.pressed('a') && !input.pressed('b')) await frame();
  sfx('cancel'); off();
}

// where a thing could come from for selling or forging: the wagon, then each soldier's own bag
function holdings(supply, units) {
  const out = supply.map((it, i) => ({ it, list: supply, i, who: null }));
  for (const u of units) u.items.forEach((it, i) => out.push({ it, list: u.items, i, who: u }));
  return out;
}

// a shop. o: { E, n (chapter number), kind, race, name (whose shop), supply, units (whose bags may be sold from),
// buyer (who carries what is bought; else the wagon), party (soldiers or saved sheets, for the forge's ranks), off }
// returns true when anything changed hands
export async function shopScreen(o) {
  const { E, supply } = o;
  let dealt = false;
  const bg = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.9)'; ctx.fillRect(0, 0, W, H);
    windowBox(16, 6, W - 32, 26); text(o.name, 28, 12, '#ffe8a8'); text('軍資　' + E.gold + ' G', W - 30, 12, '#ffe060', { align: 'right' });
  });
  const opts = [{ label: '購買', id: 'buy' }, { label: '出售', id: 'sell' }];
  if (o.kind === 'camp') opts.push({ label: '鍛造', id: 'forge' });
  opts.push({ label: '七族好感', id: 'rep' }, { label: '離開', id: 'leave' });
  let at = 0;
  for (;;) {
    const i = await menu(opts, 28, 44, { w: 120, start: at });
    if (i < 0 || opts[i].id === 'leave') break;
    at = i;
    const id = opts[i].id;
    if (id === 'rep') await repScreen(E);
    if (id === 'buy') {
      let k = 0;
      for (;;) {
        const list = stockFor(o.n, E, o.kind, o.race);
        const rows = list.map((it) => { const p = buyPrice(E, it, o.off || 0), no = refuses(E, it) && o.kind !== 'merchant'; return { label: ITEMS[it].name, right: no ? '不賣' : p + ' G', disabled: no || p > E.gold }; });
        k = await pick('購買　（買下的東西' + (o.buyer ? '交給' + o.buyer.name + '，拿不下就' : '') + '送到輸送隊）', rows, (j) => [...itemInfo(list[j]), RACES[originOf(list[j])].name + '的工藝　' + (refuses(E, list[j]) && o.kind !== 'merchant' ? '（' + RACES[originOf(list[j])].name + '不肯賣給你）' : '')], k);
        if (k < 0) break;
        const it = list[k], p = buyPrice(E, it, o.off || 0);
        E.gold -= p; dealt = true;
        const where = o.buyer && o.buyer.items.length < 5 ? o.buyer.items : supply;
        where.push({ id: it, uses: ITEMS[it].uses });
        if (where !== supply) refreshLook(o.buyer);
        sfx('chest');
      }
    }
    if (id === 'sell') {
      let k = 0;
      for (;;) {
        const all = holdings(supply, o.units || []);
        const rows = all.map(({ it, who }) => { const I = ITEMS[it.id], no = !!I.only || !PRICE[it.id]; return { label: (who ? who.name + '・' : '輸送隊・') + I.name + (it.uses != null ? ' ×' + it.uses : ''), right: no ? '不可賣' : sellPrice(it) + ' G', disabled: no }; });
        k = await pick('出售', rows, (j) => itemInfo(all[j].it.id), k);
        if (k < 0) break;
        const h = all[k];
        E.gold += sellPrice(h.it); h.list.splice(h.i, 1); dealt = true;
        if (h.who) refreshLook(h.who);
        sfx('chest');
      }
    }
    if (id === 'forge') {
      let k = 0;
      for (;;) {
        const best = (t) => Math.max(0, ...(o.party || []).map((u) => rankOf(u, t)));
        const rows = RECIPES.map((R) => {
          const I = ITEMS[R.out], t = I.kind === 'weapon' ? I.type : null;
          const has = holdings(supply, o.units || []).some((h) => h.it.id === R.base);
          const mats = Object.entries(R.mats).every(([r, n]) => (E.mats[r] || 0) >= n);
          const rank = !R.rank || (t && best(t) >= R.rank);
          return { label: I.name, right: R.gold + ' G', disabled: !has || !mats || !rank || E.gold < R.gold };
        });
        k = await pick('鍛造', rows, (j) => {
          const R = RECIPES[j], I = ITEMS[R.out], t = I.kind === 'weapon' ? I.type : null;
          const need = '需要：' + ITEMS[R.base].name + '＋' + Object.entries(R.mats).map(([r, n]) => MAT[r] + '×' + n + '（有 ' + (E.mats[r] || 0) + '）').join('＋');
          const rank = R.rank ? '　隊上要有人' + WTYPE_NAMES[t] + '熟練度 ' + RANKS[R.rank][0] + ' 以上（目前最高 ' + RANKS[best(t)][0] + '）' : '';
          return [I.name + '　' + (I.desc || ''), need, rank.trim()];
        }, k);
        if (k < 0) break;
        const R = RECIPES[k], h = holdings(supply, o.units || []).find((x) => x.it.id === R.base);
        h.list.splice(h.i, 1); if (h.who) refreshLook(h.who);
        for (const [r, n] of Object.entries(R.mats)) E.mats[r] -= n;
        E.gold -= R.gold; dealt = true;
        supply.push({ id: R.out, uses: ITEMS[R.out].uses });
        sfx('level');
        await notice(['鍛造完成！', ITEMS[R.out].name + '送到了輸送隊。']);
      }
    }
  }
  bg();
  return dealt;
}
