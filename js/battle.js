// A battle on the map: the ground (with its heights), the soldiers, the cursor and the turns. Fights happen right
// where the soldiers stand: the attacker turns to the foe and swings, thrusts, shoots or casts with the LPC
// animation of the weapon in hand, and spells fly across the squares.
import { ctx, W, H, T, text, windowBox, bar, canvas } from './gfx.js';
import { input } from './input.js';
import { frame, wait, clock, view, pushLayer } from './core.js';
import { sfx, playMusic } from './audio.js';
import { renderGround } from './tiles.js';
import { atlas } from './assets.js';
import { ITEMS, CLASSES, STAT_NAMES, PEOPLE, TRAITS, ARTS, GUARDS, RANKS, WTYPE_NAMES } from './data.js';
import { trait, rankOf, maxWp, artDamage, makeUnit, refreshLook, weaponOf, reach, pathTo, threat, terrain, dist, inRange, forecast, resolve, foeOf, stat, maxHp, expFor, levelUp, canWield, equipWeapon, has, height, setHeights, staffOf, healAmount } from './rules.js';
import { drawDoll, DIRS, FRAMES, portrait } from './doll.js';
import { talk, menu, banner, notice } from './ui.js';
import { equipScreen, statusScreen } from './equip.js';
import { storyRecap, peopleBook } from './codex.js';
import { slotScreen } from './saves.js';
import { CHAPTERS } from './story.js';
import { newEcon, addRep, matName, localRace, shopScreen } from './shop.js';

const VW = Math.floor(W / T), VH = Math.floor(H / T), E = 10;   // E: pixels a level of height lifts the ground
const key = (x, y) => x + ',' + y;
let B = null;

// ---------- setting up ----------
// party: the soldiers who go in ({ id, saved } in the order they are deployed); supply: the wagon's things
// econ: the purse (shop.js), a copy the battle may spend from; kept only if the battle is won
export function setupBattle(ch, party, supply, econ = null) {
  const map = ch.map, MW = map[0].length, MH = map.length;
  for (const r of map) if (r.length !== MW) throw new Error('ragged map row ' + r);
  setHeights(ch.hm);
  B = { ch, map, MW, MH, units: [], turn: 1, phase: 'player', cam: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, move: null, atk: null, path: null, fx: [], pops: [], visited: new Set(), shake: 0, flash: 0, supply, over: false, gone: [], usedTalks: new Set(), doneWaves: new Set(), econ: econ || newEcon() };
  party.slice(0, ch.slots.length).forEach((p, i) => B.units.push(makeUnit(p.id, 'player', ch.slots[i][0], ch.slots[i][1], null, null, p.saved)));
  for (const [id, x, y, lv, ai, extra] of ch.enemies) B.units.push(makeUnit(id, 'enemy', x, y, lv + (ch.lvAdd || 0), ai, null, extra));
  if (ch.merchant) placeMerchant();
  for (const u of B.units) { refreshLook(u); u.px = u.x; u.py = u.y; faceFoe(u); }
  B.rot = 0; B.grounds = [];
  B.ground = groundFor(0);
  const k = B.units.find((u) => u.id === 'kael') || { x: MW >> 1, y: MH >> 1 };
  B.cur = { x: k.x, y: k.y }; centerOn(k.x, k.y, true);
  view.scene = drawBattle;
  return B;
}
export const battle = () => B;
const chN = () => CHAPTERS.indexOf(B.ch) + 1;
// turning to the nearest foe: whoever ends a turn without striking faces the danger, so a back is open only to those
// who get round it (one draws the foe's eye from the front, another strikes from behind)
function faceFoe(u) {
  let best = null;
  for (const o of B.units) if (!o.dead && foeOf(u, o) && (!best || dist(o, u) < dist(best, u))) best = o;
  if (best) face(u, best);
}

// the rules of positioning, as told to the player
export const TACTICS = ['背擊（從背後）：威力+3、命中+20、必殺+10、無反擊', '側擊（從側面）：威力+1、命中+10',
  '挾擊（夥伴在敵人另一側）：威力+2、命中+10', '敵人身旁的格子會擋下移動（穿影、瞬移除外）',
  '被攻擊的人轉身面向攻擊者；沒出手的人面向最近的敵人', '先由一人正面吸引，再由另一人繞到背後。敵人也會這麼做！'];

// ---------- the travelling merchants (shop.js) ----------
// one of the land's folk, caught between the party and the foes: a foe to the enemy, a shop to whoever stands by
const MERCHANTS = {
  human: { name: '行商　阿福' },
  immortal: { name: '仙商　雲鶴', base: ['body_male_light', 'head_m_elder_light', 'ears_elf_m_light', 'hair_messy1_white', 'beard_white', 'shirt_m_white', 'pants_m_white', 'boots_m_brown'] },
  yokai: { name: '狸商　胡三', base: ['tail_fox_orange', 'body_male_taupe', 'head_m_taupe_brown', 'hair_bedhead_ginger', 'ears_fox_orange', 'vest_m_brown', 'pants_m_tan', 'boots_m_brown'] },
  dragon: { name: '龍商　敖青', base: ['tail_lizard_green', 'body_male_green', 'head_lizard_green', 'vest_m_brown', 'pants_m_brown', 'boots_m_brown'] },
  ghost: { name: '鬼市　夜婆', body: 'f', ghost: true, base: ['body_female_pale', 'head_f_pale', 'hair_long_white', 'robe_f_black', 'shoes_f_black'] },
  celestial: { name: '天商　晨星', base: ['wings_white', 'body_male_light', 'head_m_light_blue', 'hair_bedhead_platinum', 'shirt_m_white', 'pants_m_white', 'boots_m_black'] },
  demon: { name: '魔商　卡爾薩', base: ['body_male_lavender', 'head_m_lavender', 'horns_black', 'vest_m_maroon', 'pants_m_black', 'boots_m_black'] },
};
function placeMerchant() {
  const k = B.units.find((u) => u.id === 'kael'), foes = B.units.filter((u) => u.side === 'enemy');
  if (!k || !foes.length) return;
  // a plain square some seven steps out, not within four squares of a foe
  let best = null;
  for (const n of reach(k, B.units, B.map, 99).values()) {
    if (n.taken || B.units.some((u) => u.x === n.x && u.y === n.y) || !'.,fksgc'.includes(B.map[n.y][n.x])) continue;
    const near = Math.min(...foes.map((e) => dist(e, n)));
    if (near < 4) continue;
    const s = -Math.abs(n.cost - 7) + Math.min(near, 8) * 0.3;
    if (!best || s > best.s) best = { s, n };
  }
  if (!best) return;
  const race = localRace(B.ch), L = MERCHANTS[race], lv = Math.round(foes.reduce((a, e) => a + e.lv, 0) / foes.length);
  const extra = { name: L.name, race, ...(L.base ? { base: L.base, body: L.body || 'm', ghost: !!L.ghost } : {}) };
  B.units.push(makeUnit('merchant', 'npc', best.n.x, best.n.y, lv, null, null, extra));
}
// after the foes have moved: each merchant shies away from them, staying near the party
async function merchantsMove() {
  for (const m of alive().filter((u) => u.side === 'npc')) {
    const foes = enemies(), ours = players();
    if (!foes.length) continue;
    const R = reach(m, B.units, B.map);
    let best = null;
    for (const n of R.values()) {
      if (n.taken && !(n.x === m.x && n.y === m.y)) continue;
      const s = Math.min(6, ...foes.map((e) => dist(e, n))) * 10 - (ours.length ? Math.min(...ours.map((p) => dist(p, n))) : 0) * 3 - n.cost;
      if (!best || s > best.s) best = { s, n };
    }
    if (best && (best.n.x !== m.x || best.n.y !== m.y)) { follow(m.x, m.y); await wait(0.1); await walk(m, pathTo(R, best.n.x, best.n.y)); faceFoe(m); }
  }
}

// the colour over a chapter's ground (night in the fox forest, mist on the river of the dead...)
const TINTS = {
  night: (r, g, b) => [r * 0.55, g * 0.62, b * 0.85 + 18],
  mist: (r, g, b) => { const l = r * 0.3 + g * 0.55 + b * 0.15; return [l * 0.55 + r * 0.25, l * 0.6 + g * 0.25, l * 0.75 + b * 0.3 + 10]; },
  dusk: (r, g, b) => [r * 1.08 + 8, g * 0.88, b * 0.7],
  sky: (r, g, b) => [r * 0.95 + 16, g * 0.97 + 18, b + 26],
  abyss: (r, g, b) => [r * 0.85 + 14, g * 0.55, b * 0.8 + 10],
  // snow lies on the green; everything else only cools a little
  snow: (r, g, b) => { const l = r * 0.3 + g * 0.55 + b * 0.15; if (g > r + 8 && g > b) return [l * 0.4 + 150, l * 0.4 + 156, l * 0.35 + 175]; return [r * 0.9 + 6, g * 0.92 + 8, b * 0.98 + 16]; },
};
function tint(c, kind) {
  const f = TINTS[kind]; if (!f) return;
  const d = c.x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const [r, g, b] = f(p[i], p[i + 1], p[i + 2]); p[i] = Math.min(255, r); p[i + 1] = Math.min(255, g); p[i + 2] = Math.min(255, b); }
  c.x.putImageData(d, 0, 0);
}
// the ground for a quarter turn of the view: the map's rows turned, then painted (so the soft edges still fit)
function groundFor(r) {
  if (B.grounds[r]) return B.grounds[r];
  const [vw, vh] = r % 2 ? [B.MH, B.MW] : [B.MW, B.MH], rows = [];
  for (let vy = 0; vy < vh; vy++) { let row = ''; for (let vx = 0; vx < vw; vx++) { const [x, y] = M(vx, vy, r); row += B.map[y][x]; } rows.push(row); }
  return (B.grounds[r] = drawGround({ ...B.ch, map: rows }, r));
}
// how each kind of place paints its ground: the terrain or floor for each part, and a colour over everything
const LOOKS = {
  village: { ground: 'grass', road: 'dirt', floor: 'floor:stone', wall: 'wall:stone', water: 'water', rock: 'dirt', sand: 'sand' },
  forest: { ground: 'grass', road: 'dirt', floor: 'floor:stone', wall: 'wall:stone', water: 'water', rock: 'dirt', sand: 'sand', tint: 'night' },
  mountain: { ground: 'grass', road: 'dirt', floor: 'floor:slab', wall: 'wall:white', water: 'water', rock: 'dirt', sand: 'sand', tint: 'snow' },
  nether: { ground: 'darkdirt', road: 'dirt', floor: 'floor:stone', wall: 'wall:stone', water: 'murk', rock: 'darkdirt', sand: 'dirt', lava: 'lava', void: 'hole', tint: 'mist' },
  canyon: { ground: 'sand', road: 'dirt', floor: 'floor:flag', wall: 'wall:cave', water: 'water', rock: 'rock', sand: 'sand', lava: 'lava', void: 'hole', tint: 'dusk' },
  capital: { ground: 'grass', road: 'floor:cobble', floor: 'floor:tiles', wall: 'wall:stone', water: 'water', rock: 'dirt', sand: 'sand' },
  sky: { ground: 'floor:slab', road: 'floor:flag', floor: 'floor:flag', wall: 'wall:white', water: 'water', rock: 'floor:slab', cloud: 'floor:slab', bridge: 'floor:plank', void: 'void', tint: 'sky' },
  abyss: { ground: 'darkdirt', road: 'dirt', floor: 'floor:slate', wall: 'wall:cave', water: 'murk', rock: 'rock', sand: 'dirt', lava: 'lava', void: 'hole', bridge: 'floor:plank', cloud: 'floor:slate', tint: 'abyss' },
  cave: { ground: 'darkdirt', road: 'dirt', floor: 'floor:stone', wall: 'wall:cave', water: 'murk', rock: 'rock', sand: 'dirt', lava: 'lava', void: 'hole', tint: 'night' },
  desert: { ground: 'sand', road: 'dirt', floor: 'floor:flag', wall: 'wall:cave', water: 'water', rock: 'rock', sand: 'sand', lava: 'lava', void: 'hole', tint: 'dusk' },
};
const PART = { M: 'ground', '.': 'ground', f: 'ground', g: 'ground', C: 'ground', H: 'ground', ',': 'road', V: 'road', X: 'road', k: 'floor', T: 'floor', p: 'floor', F: 'floor', '#': 'wall', w: 'water', b: 'water', m: 'rock', s: 'sand', l: 'lava', v: 'void', c: 'cloud' };
// a theme by name: the legend renderGround needs (every letter), the order its layers go down in, and the tint
function themeOf(t) {
  if (typeof t !== 'string') return t;
  const L = LOOKS[t], sky = L.tint === 'sky', legend = {};
  for (const [ch, part] of Object.entries(PART)) legend[ch] = ch === 'b' && L.bridge ? L.bridge : L[part] || L.ground;
  if (sky) delete legend.v;
  const order = [...new Set(Object.values(legend))].filter((n) => (sky || n !== L.ground) && !n.startsWith('wall:')).sort((a, b) => a.startsWith('floor:') - b.startsWith('floor:'));
  order.push(L.wall);
  return { base: sky ? null : L.ground, legend, order, tint: L.tint };
}
function drawGround(ch, r = 0) {
  const th = themeOf(ch.theme), A = atlas('terrain'), MW = ch.map[0].length, MH = ch.map.length;

  const sky = th.tint === 'sky';
  const c = renderGround(ch.map, th.legend, th.order, sky ? null : th.base);
  // the sky: clouds drifting under the floating islands (drawn under everything)
  if (sky) {
    const s = canvas(c.width, c.height), g = s.x, gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, '#7ab8f0'); gr.addColorStop(1, '#c8e4ff'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 40; i++) { const x = (i * 97) % c.width, y = (i * 53) % c.height; g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x, y, 30 + (i % 5) * 8, 10 + (i % 3) * 4, 0, 0, 7); g.fill(); }
    g.drawImage(c, 0, 0); c.x.clearRect(0, 0, c.width, c.height); c.x.drawImage(s, 0, 0);
  }
  const g = c.x;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const ch0 = ch.map[y][x], v = (x * 7 + y * 13) % 4;
    // forests: a thicket of bushes on each square
    if (ch0 === 'f') g.drawImage(A, (8 + v) * T, 17 * T, T, T, x * T, y * T, T, T);
    // the bridges: planks across the water
    if (ch0 === 'b' && !sky && th.tint !== 'abyss') {
      g.fillStyle = '#5a3a1e'; g.fillRect(x * T, y * T + 2, T, T - 4);
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#a0703a' : '#8a5e30'; g.fillRect(x * T + i * 8 + 1, y * T + 4, 6, T - 8); }
      g.fillStyle = '#3a2412'; g.fillRect(x * T, y * T + 2, T, 2); g.fillRect(x * T, y * T + T - 4, T, 2);
    }
    if (ch0 === 'g') g.drawImage(atlas('misc'), v % 2 ? 704 : 736, 800, 32, 32, x * T, y * T, T, T);
    if (ch0 === 'C') { g.drawImage(A, 672, 576, 32, 32, x * T, y * T, T, T); }
    // a market stall: a striped awning on two posts over a counter of goods
    if (ch0 === 'M') {
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x * T + 4, y * T + 25, 26, 5);
      g.fillStyle = '#5a3a20'; g.fillRect(x * T + 5, y * T + 6, 2, 20); g.fillRect(x * T + 25, y * T + 6, 2, 20);
      g.fillStyle = '#8a5a30'; g.fillRect(x * T + 4, y * T + 17, 24, 9); g.fillStyle = '#a87040'; g.fillRect(x * T + 4, y * T + 17, 24, 2);
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f4eedc' : '#c83838'; g.fillRect(x * T + 3 + i * 7, y * T + 3, 7, 7); }
      g.fillStyle = '#e0b040'; g.fillRect(x * T + 8, y * T + 14, 4, 3); g.fillStyle = '#60a0e0'; g.fillRect(x * T + 15, y * T + 14, 4, 3); g.fillStyle = '#80d060'; g.fillRect(x * T + 21, y * T + 14, 3, 3);
    }
    // the way out: a ring of pale light
    if (ch0 === 'X') { g.strokeStyle = 'rgba(160,230,255,0.9)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x * T + 16, y * T + 16, 12, 8, 0, 0, 7); g.stroke(); g.fillStyle = 'rgba(160,230,255,0.25)'; g.fill(); }
    // a stone column, seen from above: its round top and its shadow
    if (ch0 === 'p') { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x * T + 19, y * T + 20, 12, 9, 0, 0, 7); g.fill(); g.fillStyle = '#a8a0b0'; g.beginPath(); g.arc(x * T + 16, y * T + 15, 11, 0, 7); g.fill(); g.fillStyle = '#d8d0e0'; g.beginPath(); g.arc(x * T + 14, y * T + 13, 6, 0, 7); g.fill(); }
    if (ch0 === 'T') {
      // a throne or an altar: a gold seat on a red carpet
      g.fillStyle = '#7a1820'; g.fillRect(x * T + 4, y * T, T - 8, T); g.fillStyle = '#c8a040'; g.fillRect(x * T + 8, y * T + 4, T - 16, T - 10);
      g.fillStyle = '#f0d070'; g.fillRect(x * T + 10, y * T + 6, T - 20, 4); g.fillStyle = '#5a1018'; g.fillRect(x * T + 10, y * T + 14, T - 20, T - 22);
    }
  }
  tint(c, th.tint === 'sky' ? null : th.tint);
  return c;
}

// ---------- the view, turned in quarter turns ----------
// V: where a map square (or a point between squares) is drawn; M: which map square a drawn square shows.
// Turning the view shows the far side of a cliff and whoever stands behind it.
function V(x, y, r = B.rot) { return r === 0 ? [x, y] : r === 1 ? [B.MH - 1 - y, x] : r === 2 ? [B.MW - 1 - x, B.MH - 1 - y] : [y, B.MW - 1 - x]; }
function M(vx, vy, r = B.rot) { return r === 0 ? [vx, vy] : r === 1 ? [vy, B.MH - 1 - vx] : r === 2 ? [B.MW - 1 - vx, B.MH - 1 - vy] : [B.MW - 1 - vy, vx]; }
const viewSize = () => (B.rot % 2 ? [B.MH, B.MW] : [B.MW, B.MH]);
// a direction on the map as it points on screen, and back
const turnVec = (dx, dy, r = B.rot) => (r === 0 ? [dx, dy] : r === 1 ? [-dy, dx] : r === 2 ? [-dx, -dy] : [dy, -dx]);
const unturn = (dx, dy) => turnVec(dx, dy, (4 - B.rot) % 4);
const DIRV = [[0, -1], [-1, 0], [0, 1], [1, 0]];
const screenDir = (d) => { const [x, y] = turnVec(...DIRV[d]); return DIRV.findIndex(([a, b]) => a === x && b === y); };
// the old picture turns away and fades while the new one shows, so it is clear which way the view went
function turnView(q) {
  const snap = canvas(ctx.canvas.width, ctx.canvas.height); snap.x.drawImage(ctx.canvas, 0, 0);
  B.turnAnim = { snap, dir: q === 1 ? 1 : -1, t: 0 };
  B.rot = (B.rot + q) % 4; B.ground = groundFor(B.rot); sfx('cursor');
  centerOn(B.cur.x, B.cur.y, true);
}
// a view narrower or shorter than the screen (a turned map) sits in the middle of it
const margin = () => { const [vw, vh] = viewSize(); return [Math.max(0, (VW - vw) * T / 2), Math.max(0, (VH - vh) * T / 2)]; };

// ---------- houses, from whichever side the view is turned to ----------
// A house stands on its squares (h.w wide, six deep, its door on the bottom row). Turned, its squares make a
// different shape on screen, so the house is built again from the tile atlas for that shape: walls toward the
// viewer, the roof above, and the door and windows only when the door's side faces the viewer.
const houseCache = new Map();
function makeHouse(w, h, door) {
  const id = w + '|' + h + '|' + door;
  if (houseCache.has(id)) return houseCache.get(id);
  // four rows of roof; the walls below it (three rows for a deep house, two for a shallow one, whose roof rises
  // two squares above its squares)
  const P = h >= 6 ? h : h + 2, walls = P - 3, A = atlas('base'), c = canvas(w * T, P * T), g = c.x;
  const cc = (x) => (x === 0 ? 0 : x === w - 1 ? 2 : 1), put = (col, row, x, y) => g.drawImage(A, col * T, row * T, T, T, x * T, y * T, T, T);
  for (let j = 0; j < walls; j++) for (let x = 0; x < w; x++) put(cc(x), 9 + (walls === 3 ? j : j + 1), x, 3 + j);
  for (let i = 0; i < 4; i++) for (let x = 0; x < w; x++) {
    const col = cc(x); let row = 12 + i;
    if (row === 13 && col === 1 && x !== Math.floor(w / 2)) row = 14;
    if (row === 15 && col === 1) continue;
    put(col, row, x, i);
  }
  if (door != null) { put(3, 9, door, P - 2); put(3, 10, door, P - 1); }
  for (let x = 1; x < w - 1; x++) if (x !== door && (door == null || (x - door) % 2 === 0 || w <= 5)) put(7, 9, x, P - 2);
  houseCache.set(id, c);
  return c;
}
// where a house stands on screen (its squares' corners turned), and its picture for that side
function houseView(h) {
  const corners = [[h.x, h.y], [h.x + h.w - 1, h.y + 5]].map(([x, y]) => V(x, y));
  const x0 = Math.min(corners[0][0], corners[1][0]), x1 = Math.max(corners[0][0], corners[1][0]);
  const y0 = Math.min(corners[0][1], corners[1][1]), y1 = Math.max(corners[0][1], corners[1][1]);
  // the door: the house's V square, drawn only if it lands on the row facing the viewer
  let door = null;
  for (let x = h.x; x < h.x + h.w; x++) for (let y = h.y; y < h.y + 6; y++) if (B.map[y][x] === 'V') { const [dx, dy] = V(x, y); if (dy === y1) door = dx - x0; }
  return { x0, y1, pic: makeHouse(x1 - x0 + 1, y1 - y0 + 1, door) };
}

// ---------- camera ----------
function centerOn(x, y, now = false) {
  const [vx, vy] = V(x, y), [vw, vh] = viewSize();
  const tx = Math.max(0, Math.min(vw - VW, vx - Math.floor(VW / 2))) * T, ty = Math.max(0, Math.min(vh - VH, vy - Math.floor(VH / 2))) * T;
  B.camT = { x: tx, y: ty };
  if (now) B.cam = { x: tx, y: ty };
}
// keep the cursor two squares inside the edge of the view
function follow(x, y) {
  const [vx, vy] = V(x, y), [vw, vh] = viewSize();
  const cx = B.camT ? B.camT.x / T : 0, cy = B.camT ? B.camT.y / T : 0;
  let nx = cx, ny = cy;
  if (vx < cx + 2) nx = vx - 2; if (vx > cx + VW - 3) nx = vx - VW + 3;
  if (vy < cy + 2) ny = vy - 2; if (vy > cy + VH - 3) ny = vy - VH + 3;
  nx = Math.max(0, Math.min(vw - VW, nx)); ny = Math.max(0, Math.min(vh - VH, ny));
  B.camT = { x: nx * T, y: ny * T };
}
function stepCamera() {
  if (!B.camT) return;
  const k = Math.min(1, clock.dt * 10);
  B.cam.x += (B.camT.x - B.cam.x) * k; B.cam.y += (B.camT.y - B.cam.y) * k;
  if (Math.abs(B.camT.x - B.cam.x) < 0.5) B.cam.x = B.camT.x;
  if (Math.abs(B.camT.y - B.cam.y) < 0.5) B.cam.y = B.camT.y;
}

// ---------- drawing ----------
const alive = () => B.units.filter((u) => !u.dead);
const lift = (x, y) => height(Math.round(x), Math.round(y)) * E;
// a soldier's height as drawn: between the squares while walking
const liftOf = (u) => { const x0 = Math.floor(u.px), y0 = Math.floor(u.py), fx = u.px - x0, fy = u.py - y0; const a = height(x0, y0), b = height(x0 + (fx > 0 ? 1 : 0), y0 + (fy > 0 ? 1 : 0)); return (a + (b - a) * Math.max(fx, fy)) * E; };
// the side of a raised square: rock darkening toward its foot
function cliff(x, top, bottom) {
  const h = bottom - top; if (h <= 0) return;
  const A = atlas('terrain');
  for (let yy = top; yy < bottom; yy += T) ctx.drawImage(A, 19 * T, 9 * T, T, Math.min(T, bottom - yy), x, yy, T, Math.min(T, bottom - yy));
  const gr = ctx.createLinearGradient(0, top, 0, bottom); gr.addColorStop(0, 'rgba(255,240,210,0.12)'); gr.addColorStop(1, 'rgba(20,10,0,0.42)');
  ctx.fillStyle = gr; ctx.fillRect(x, top, T, h);
  ctx.fillStyle = 'rgba(30,20,10,0.6)'; ctx.fillRect(x, bottom - 1, T, 1);
}
function drawBattle() {
  stepCamera();
  const [mx, my] = margin();
  const ox = -Math.round(B.cam.x) + mx + (B.shake ? Math.round((Math.random() - 0.5) * B.shake) : 0), oy = -Math.round(B.cam.y) + my;
  if (B.shake) B.shake = Math.max(0, B.shake - clock.dt * 40);
  ctx.save(); ctx.translate(ox, oy);
  const pulse = 0.5 + Math.sin(clock.t * 4) * 0.12, [vw, vh] = viewSize();
  const marks = [[B.atk, `rgba(230,60,50,${0.38 * pulse + 0.1})`], [B.move, `rgba(60,120,250,${0.4 * pulse + 0.12})`], [B.mark, `rgba(255,230,90,${0.45 * pulse})`], [B.heal, `rgba(80,230,120,${0.4 * pulse + 0.1})`]];
  const hAt = (vx, vy) => (vx < 0 || vy < 0 || vx >= vw || vy >= vh ? 0 : height(...M(vx, vy))) * E;
  // what stands on each drawn row, drawn after that row's ground, so a higher row in front hides what is behind it
  const rows = Array.from({ length: vh }, () => []);
  for (const h of B.ch.houses || []) { const v = houseView(h); rows[Math.min(vh - 1, v.y1)].push({ x: v.x0, draw: () => ctx.drawImage(v.pic, v.x0 * T, (v.y1 + 1) * T - v.pic.height - lift(h.x, h.y + 5)) }); }
  for (const u of alive()) { const [ux, uy] = V(u.px, u.py); rows[Math.max(0, Math.min(vh - 1, Math.round(uy)))].push({ x: ux, draw: () => drawUnit(u) }); }
  for (let vy = 0; vy < vh; vy++) {
    for (let vx = 0; vx < vw; vx++) {
      const h = hAt(vx, vy), below = vy + 1 < vh ? hAt(vx, vy + 1) : 0;
      ctx.drawImage(B.ground, vx * T, vy * T, T, T, vx * T, vy * T - h, T, T);
      if (h > below) cliff(vx * T, (vy + 1) * T - h, (vy + 1) * T - below);
      // a ledge's edges: dark where it drops to the side, light along its top
      if (h) {
        if (vx > 0 && hAt(vx - 1, vy) < h) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(vx * T, vy * T - h, 2, T); }
        if (vx + 1 < vw && hAt(vx + 1, vy) < h) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(vx * T + T - 2, vy * T - h, 2, T); }
        if (vy > 0 && hAt(vx, vy - 1) < h) { ctx.fillStyle = 'rgba(255,255,220,0.3)'; ctx.fillRect(vx * T, vy * T - h, T, 2); }
      }
      const k = key(...M(vx, vy));
      for (const [set, col] of marks) if (set && set.has(k)) { ctx.fillStyle = col; ctx.fillRect(vx * T + 1, vy * T + 1 - h, T - 2, T - 2); }
    }
    for (const t of rows[vy].sort((a, b) => a.x - b.x)) t.draw();
  }
  if (B.path && B.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,150,0.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    B.path.forEach(([x, y], i) => { const [vx, vy] = V(x, y); (i ? ctx.lineTo : ctx.moveTo).call(ctx, vx * T + 16, vy * T + 16 - lift(x, y)); }); ctx.stroke();
  }
  for (const f of B.fx) f.draw();
  B.fx = B.fx.filter((f) => !f.done);
  for (const p of B.pops) {
    p.t += clock.dt; const k = Math.min(1, p.t / 0.3);
    ctx.save(); ctx.translate(p.x, p.y - 24 - k * 10); if (p.big) ctx.scale(1.5, 1.5); text(p.s, 0, 0, p.col, { align: 'center', shadow: '#000' }); ctx.restore();
  }
  B.pops = B.pops.filter((p) => p.t < 1.1);
  // the cursor
  if (B.showCur) {
    const c = B.cur, [cx, cy] = V(c.x, c.y), b = Math.round(Math.sin(clock.t * 6) * 1.5), l = lift(c.x, c.y);
    ctx.strokeStyle = '#fff4b0'; ctx.lineWidth = 2;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x0 = cx * T + (sx ? T - 1 + b : 1 - b), y0 = cy * T - l + (sy ? T - 1 + b : 1 - b), dx = sx ? -8 : 8, dy = sy ? -8 : 8;
      ctx.beginPath(); ctx.moveTo(x0 + dx, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + dy); ctx.stroke();
    }
  }
  ctx.restore();
  if (B.flash) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, B.flash)})`; ctx.fillRect(0, 0, W, H); B.flash = Math.max(0, B.flash - clock.dt * 4); }
  if (B.turnAnim) {
    const A = B.turnAnim; A.t += clock.dt * 3.5; const k = Math.min(1, A.t), e = k * k * (3 - 2 * k);
    ctx.save(); ctx.globalAlpha = 1 - e; ctx.translate(W / 2, H / 2); ctx.rotate(A.dir * e * Math.PI / 2); ctx.scale(1 - e * 0.25, 1 - e * 0.25);
    ctx.drawImage(A.snap, -W / 2, -H / 2, W, H); ctx.restore();
    if (k >= 1) B.turnAnim = null;
  }
  if (B.dark) { ctx.fillStyle = `rgba(30,0,40,${B.dark})`; ctx.fillRect(0, 0, W, H); }
  if (B.showCur && !B.busy) hud();
}
const RING = { player: '#4a8cff', enemy: '#ff4a4a', npc: '#50e070' };
function drawUnit(u) {
  const fly = has(u, 'fly'), hover = fly ? 7 + Math.sin(clock.t * 3 + u.uid) * 2 : 0;
  const [vx, vy] = V(u.px, u.py), [lx, ly] = turnVec(u.ox || 0, u.oy || 0);
  const x = vx * T + 16 + lx, y = vy * T + 29 + ly - liftOf(u);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y - 1, fly ? 8 : 10, fly ? 3 : 4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.acted && u.side === 'player' ? '#707070' : RING[u.side]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y - 1, 11, 4.5, 0, 0, 7); ctx.stroke();
  // standing: the first walk frame; walking or picked: the walk cycle
  const A = u.anim;
  let an = 'walk', fr = 0;
  if (A) { an = A.name; fr = Math.min(FRAMES[an] - 1, Math.floor(A.t * A.fps)); }
  else if (u.moving || u === B.sel || fly) fr = 1 + Math.floor(clock.t * (fly && !u.moving && u !== B.sel ? 5 : 9)) % 8;
  // the dead walk half seen
  const alpha = (u.fade ?? 1) * (u.ghost ? 0.72 : 1);
  drawDoll(ctx, u.doll, an, an === 'hurt' ? 0 : screenDir(u.dir), fr, x, y - hover, { grey: u.acted && u.side === 'player' && B.phase === 'player', alpha, flash: u.flash || 0 });
  if (u.flash) u.flash = Math.max(0, u.flash - clock.dt * 5);
  if (u.boss) text('♛', x + 8, y - 50 - hover, '#ffd040', { shadow: '#000' });
  if (u.stun) text('ZZ', x + 6, y - 44 - hover, '#ffa0ff', { shadow: '#000' });
}

// the panels: who is under the cursor, and the ground
function hud() {
  const c = B.cur, u = unitAt(c.x, c.y), right = V(c.x, c.y)[0] - B.cam.x / T + margin()[0] / T < VW / 2;
  // (on the right it sits below the music button)
  const px = right ? W - 132 : 4, py = right ? 28 : 4;
  if (u) {
    windowBox(px, py, 128, 48);
    const f = portrait(u.doll, 32); ctx.drawImage(f, px + 8, py + 8);
    text(u.name, px + 46, py + 6, u.side === 'enemy' ? '#ffa0a0' : u.side === 'npc' ? '#a0ffb0' : '#c8dcff');
    text('HP ' + u.hp + '/' + maxHp(u), px + 46, py + 22);
    bar(px + 46, py + 38, 72, u.hp, maxHp(u));
    // the two traits, under the panel
    windowBox(px, py + 48, 128, 22); text(u.traits.map((t) => TRAITS[t].name).join('・'), px + 64, py + 52, '#ffd070', { align: 'center' });
  }
  const t = terrain(B.map, c.x, c.y), h = height(c.x, c.y);
  windowBox(px, H - 58, 80, 54);
  text(t.name, px + 40, H - 52, '#ffe8a8', { align: 'center' });
  text('防' + t.def + ' 避' + t.avo, px + 40, H - 36, '#f0f0f0', { align: 'center' });
  text('高度 ' + h, px + 40, H - 20, h ? '#a0e0ff' : '#909090', { align: 'center' });
  if (B.turnTag) {
    windowBox(right ? 4 : W - 112, H - 40, 108, 36);
    text('第 ' + B.turn + ' 回合', right ? 58 : W - 58, H - 35, '#f0f0f0', { align: 'center' });
    text('Q/E 旋轉視角', right ? 58 : W - 58, H - 20, '#8090b0', { align: 'center' });
  }
}
const unitAt = (x, y) => alive().find((u) => u.x === x && u.y === y);
const tileTop = (x, y) => { const [vx, vy] = V(x, y); return { x: vx * T + 16, y: vy * T + 8 - lift(x, y) }; };

// ---------- motion ----------
async function walk(u, path) {
  centerOnUnit(u);
  // a blink: gone in a flash, there in a flash
  if (has(u, 'blink') && path.length > 1) {
    sfx('warp');
    for (let k = 1; k > 0; k -= clock.dt * 5) { u.fade = k; await frame(); }
    const [lx, ly] = path[path.length - 1]; u.x = lx; u.y = ly; u.px = lx; u.py = ly; follow(lx, ly);
    sparkle(u, '#c0f0ff');
    for (let k = 0; k < 1; k += clock.dt * 5) { u.fade = k; await frame(); }
    u.fade = 1; return;
  }
  u.moving = true;
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    u.dir = x1 > x0 ? DIRS.right : x1 < x0 ? DIRS.left : y1 > y0 ? DIRS.down : DIRS.up;
    let k = 0;
    while (k < 1) { k = Math.min(1, k + clock.dt * 7); u.px = x0 + (x1 - x0) * k; u.py = y0 + (y1 - y0) * k; if (i % 2 && k > 0.5 && !u.stepped) { sfx('step'); u.stepped = true; } await frame(); }
    u.stepped = false; follow(x1, y1);
  }
  const [lx, ly] = path[path.length - 1];
  u.x = lx; u.y = ly; u.px = lx; u.py = ly; u.moving = false;
}
function centerOnUnit(u) { follow(u.x, u.y); }
const face = (u, to) => { const dx = to.x - u.x, dy = to.y - u.y; u.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? DIRS.right : DIRS.left) : (dy > 0 ? DIRS.down : DIRS.up); };
const pop = (u, s, col = '#ffffff', big = false) => { const [vx, vy] = V(u.px, u.py); B.pops.push({ x: vx * T + 16, y: vy * T - liftOf(u), s, col, big, t: 0 }); };

// ---------- spells and sparks ----------
// a spell from one to the other, drawn by its element; resolves when it lands
async function shot(a, d, w) {
  const elem = w.type === 'bow' ? 'arrow' : w.elem || 'fire';
  const A = tileTop(a.x, a.y), D = tileTop(d.x, d.y), x0 = A.x, y0 = A.y - 2, x1 = D.x, y1 = D.y - 2, len = Math.hypot(x1 - x0, y1 - y0);
  const dur = elem === 'arrow' ? Math.max(0.15, len / 420) : elem === 'thunder' || elem === 'light' ? 0.35 : Math.max(0.2, len / 240);
  let t = 0;
  const fx = { draw() {
    const k = Math.min(1, t / dur);
    if (elem === 'arrow') {
      const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * len * 0.12;
      const ang = Math.atan2(y1 - y0 - Math.cos(k * Math.PI) * len * 0.12 * Math.PI, x1 - x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = '#e8d8b0'; ctx.fillRect(-9, -1, 16, 2); ctx.fillStyle = '#c0c8d8'; ctx.fillRect(7, -2, 4, 4); ctx.fillStyle = '#d04040'; ctx.fillRect(-11, -2, 3, 4); ctx.restore();
    } else if (elem === 'thunder') {
      // a bolt out of the sky onto the foe
      ctx.strokeStyle = `rgba(230,240,255,${1 - k * 0.5})`; ctx.lineWidth = 3; ctx.beginPath(); let yy = y1 - 120, xx = x1;
      ctx.moveTo(xx, yy); while (yy < y1) { yy += 14; xx = x1 + (Math.random() - 0.5) * 16; ctx.lineTo(xx, Math.min(yy, y1)); } ctx.stroke();
      ctx.strokeStyle = 'rgba(140,180,255,0.6)'; ctx.lineWidth = 7; ctx.stroke();
    } else if (elem === 'light') {
      // a pillar of light from above
      const gr = ctx.createLinearGradient(x1 - 14, 0, x1 + 14, 0); gr.addColorStop(0, 'rgba(255,240,160,0)'); gr.addColorStop(0.5, `rgba(255,250,210,${0.9 - k * 0.4})`); gr.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = gr; ctx.fillRect(x1 - 14, y1 - 160, 28, 170);
    } else if (elem === 'breath') {
      // a cone of dragon fire
      for (let i = 0; i < 14; i++) { const q = Math.max(0, k - i * 0.03), xx = x0 + (x1 - x0) * q, yy = y0 + (y1 - y0) * q; ctx.fillStyle = `rgba(255,${200 - i * 10},${40},${0.85 - i * 0.05})`; ctx.beginPath(); ctx.arc(xx + (Math.random() - 0.5) * 6, yy + (Math.random() - 0.5) * 6, 4 + i * 0.8, 0, 7); ctx.fill(); }
    } else {
      // an orb: fire (orange), foxfire (blue-white), darkness (violet)
      const col = elem === 'foxfire' ? [120, 200, 255] : elem === 'dark' ? [170, 60, 220] : [255, 150, 40];
      for (let i = 0; i < 5; i++) { const q = Math.max(0, k - i * 0.05); const xx = x0 + (x1 - x0) * q, yy = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 6; ctx.fillStyle = `rgba(${col[0]},${col[1] - i * 12},${col[2]},${0.9 - i * 0.16})`; ctx.beginPath(); ctx.arc(xx, yy, 7 - i, 0, 7); ctx.fill(); }
      const xx = x0 + (x1 - x0) * k, yy = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 6; ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(xx, yy, 3, 0, 7); ctx.fill();
    }
  } };
  B.fx.push(fx);
  while (t < dur) { t += clock.dt; await frame(); }
  fx.done = true;
}
// sparks where a blow lands
function burst(d, col, n = 10, fire = false) {
  const P = tileTop(d.x, d.y), x = P.x, y = P.y, parts = Array.from({ length: n }, () => ({ a: Math.random() * 7, v: 40 + Math.random() * 90, s: 1 + Math.random() * 2 }));
  let t = 0;
  const fx = { draw() {
    t += clock.dt; if (t > 0.4) { fx.done = true; return; }
    for (const p of parts) { ctx.fillStyle = fire ? `rgba(255,${120 + Math.random() * 100},40,${1 - t / 0.4})` : col; ctx.fillRect(x + Math.cos(p.a) * p.v * t, y + Math.sin(p.a) * p.v * t, p.s + 1, p.s + 1); }
    if (fire) { ctx.fillStyle = `rgba(255,140,40,${0.5 * (1 - t / 0.4)})`; ctx.beginPath(); ctx.arc(x, y, 6 + t * 50, 0, 7); ctx.fill(); }
  } };
  B.fx.push(fx);
}
// rising motes: healing, blinking, joining
function sparkle(u, col) {
  const P = tileTop(u.x, u.y); let t = 0;
  const motes = Array.from({ length: 14 }, (_, i) => ({ x: (Math.random() - 0.5) * 24, d: Math.random() * 0.4, s: 20 + Math.random() * 30, i }));
  const fx = { draw() { t += clock.dt; if (t > 0.9) { fx.done = true; return; } for (const m of motes) { const k = Math.max(0, t - m.d); ctx.fillStyle = col; ctx.globalAlpha = Math.max(0, 1 - k / 0.6); ctx.fillRect(P.x + m.x, P.y + 14 - k * m.s * 2, 2, 2); } ctx.globalAlpha = 1; } };
  B.fx.push(fx);
}

// ---------- a fight ----------
// both lines of HP at the top while blows trade
function fightHud(a, d) {
  return pushLayer(() => {
    for (const [u, x] of [[a, 4], [d, W / 2 + 2]]) {
      windowBox(x, 4, W / 2 - 6, 40);
      ctx.drawImage(portrait(u.doll, 32), x + 8, 8);
      text(u.name, x + 46, 9, u.side === 'enemy' ? '#ffa0a0' : '#c8dcff');
      const w = weaponOf(u); if (w) text(w.name, x + W / 2 - 16, 9, '#e0e0c0', { align: 'right' });
      const shown = u.hpShown ?? u.hp; u.hpShown = shown + (u.hp - shown) * Math.min(1, clock.dt * 8);
      text(String(Math.round(u.hpShown)), x + 60, 24, '#fff', { align: 'right' });
      bar(x + 66, 28, W / 2 - 84, u.hpShown, maxHp(u), u.side === 'enemy' ? '#ff7060' : '#58e070');
    }
  });
}
// a light over the head and the name of the art across the top: a spark (閃き)
async function sparkFx(u, label, col) {
  sfx('special'); B.flash = 0.35;
  const P = tileTop(u.x, u.y); let t = 0;
  const fx = { draw() {
    t += clock.dt; if (t > 1.1) { fx.done = true; return; }
    const y = P.y - 46 - Math.min(1, t * 4) * 8, a = Math.min(1, (1.1 - t) * 3);
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,240,120,0.35)'; ctx.beginPath(); ctx.arc(P.x, y, 13 + Math.sin(t * 20) * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6a0'; ctx.beginPath(); ctx.arc(P.x, y, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#c0a040'; ctx.fillRect(P.x - 3, y + 6, 6, 4);
    ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(an) * 10, y + Math.sin(an) * 10); ctx.lineTo(P.x + Math.cos(an) * 15, y + Math.sin(an) * 15); ctx.stroke(); }
    ctx.globalAlpha = 1;
  } };
  B.fx.push(fx);
  const off = pushLayer(() => { windowBox(W / 2 - 90, 50, 180, 30); text('閃！　' + label, W / 2, 58, col, { align: 'center' }); });
  await wait(0.9); off();
}
// art: the art the attacker chose (its WP is paid here)
export async function fight(a, d, art = null) {
  B.busy = true; a.struck = true;
  if (art) a.wp -= ARTS[art].wp;
  const from = { x: a.x, y: a.y }, seq = resolve(a, d, B.map, from, B.units, art);
  face(a, d); face(d, a);
  a.hpShown = a.hp; d.hpShown = d.hp;
  const off = fightHud(a, d);
  centerOnUnit(d); await wait(0.25);
  const dealt = { a: false, d: false };
  for (const s of seq) {
    const att = s.who === 'a' ? a : d, def = s.who === 'a' ? d : a, w = weaponOf(att);
    // a spark: a new art, learned on the spot; a chosen art: its name over the attacker
    if (s.spark) { att.arts.push(s.spark); await sparkFx(att, ARTS[s.spark].name, '#ffe070'); }
    else if (s.art) { const off2 = pushLayer(() => { windowBox(W / 2 - 70, 50, 140, 26); text(ARTS[s.art].name, W / 2, 56, '#ffd070', { align: 'center' }); }); sfx('special'); await wait(0.5); setTimeout(off2, 700); }
    if (s.crit) { B.flash = 0.6; sfx('special'); pop(att, '必殺！', '#ffd040', true); await wait(0.3); }
    // the swing; the blow lands on its middle frame (an arrow or a spell flies first)
    const anim = w.anim, n = FRAMES[anim], fps = anim === 'shoot' ? 22 : 14, hitAt = anim === 'shoot' ? 9 : Math.floor(n * 0.55);
    att.anim = { name: anim, t: 0, fps };
    const lunge = w.rng[1] === 1 && anim !== 'spellcast';
    const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
    let landed = false;
    while (att.anim.t * fps < n) {
      att.anim.t += clock.dt;
      const f = att.anim.t * fps;
      if (lunge) { const k = Math.sin(Math.min(1, f / n) * Math.PI) * 6; att.ox = dx * k; att.oy = dy * k; }
      if (!landed && f >= hitAt) {
        landed = true;
        if (anim === 'shoot') { sfx('slash'); await shot(att, def, w); }
        if (anim === 'spellcast') { sfx({ thunder: 'bolt', light: 'holy', dark: 'abyss', foxfire: 'ice', breath: 'fire' }[w.elem] || 'fire'); await shot(att, def, w); }
        if (s.gSpark) { def.guards.push(s.gSpark); await sparkFx(def, GUARDS[s.gSpark].name, '#a0e0ff'); }
        else if (s.guard) pop(def, GUARDS[s.guard].name, '#a0e0ff', true);
        if (s.hit) {
          def.hp = s.left; def.flash = 1; B.shake = s.crit ? 10 : 4; sfx(s.crit ? 'crit' : 'hit');
          burst(def, '#fff8d0', s.crit ? 18 : 10, anim === 'spellcast');
          pop(def, String(s.dmg), s.dmg ? '#ffffff' : '#a0a0a0', s.crit);
          if (s.heal) { att.hp = s.self; setTimeout(() => pop(att, '+' + s.heal, '#c080ff'), 250); }
          if (s.stun) { def.stun = true; setTimeout(() => pop(def, '魅惑！', '#ff90e0', true), 350); }
          if (s.held) { def.heldOnce = true; setTimeout(() => pop(def, '不屈！', '#ffd040', true), 350); }
          dealt[s.who] = true;
        } else {
          sfx('miss'); pop(def, 'MISS', '#a0d0ff');
          const ddx = dy ? 1 : 0, ddy = dx ? -1 : 0;
          for (let k = 0; k < 1; k += clock.dt * 5) { def.ox = ddx * Math.sin(k * Math.PI) * 8; def.oy = ddy * Math.sin(k * Math.PI) * 8; await frame(); }
          def.ox = def.oy = 0;
        }
      }
      await frame();
    }
    att.anim = null; att.ox = att.oy = 0;
    await wait(0.25);
    if (def.hp <= 0) { await fall(def); break; }
    if (def.yielded) break;
  }
  await wait(0.3);
  off();
  // experience and weapon mastery for whoever of the player's side took part and is still standing
  for (const [u, o, w] of [[a, d, 'a'], [d, a, 'd']]) {
    if (u.dead || u.side !== 'player') continue;
    const blows = seq.filter((s) => s.who === w);
    if (blows.length) {
      const t = blows[0].wt, before = rankOf(u, t);
      // a point for each blow that lands and two for the kill; a foe far weaker (five levels or more) teaches nothing
      if (o.lv > u.lv - 5) u.wexp[t] = (u.wexp[t] || 0) + blows.filter((s) => s.hit).length + (o.dead || o.gone ? 2 : 0);
      const after = rankOf(u, t);
      if (after > before) { sfx('buff'); await notice([u.name + '　' + WTYPE_NAMES[t] + '的熟練度提升！', RANKS[before][0] + ' → ' + RANKS[after][0], '更強的絕招可能會閃現了。']); }
    }
    await gainExp(u, expFor(u, o, dealt[w], o.dead || o.gone));
  }
  B.busy = false;
}
// someone at 0 HP: a foe dies; one of ours other than Kael is carried off the field and will be back next chapter
async function fall(u) {
  // a foe who yields joins instead of falling
  if (u.yields) {
    await talk(B.ch.bossDeath || [], B.units);
    u.hp = 1; u.side = 'player'; u.yielded = true; u.ai = null; u.acted = true; sparkle(u, '#a0ffb0'); pop(u, '加入！', '#80ff90', true);
    addRep(B.econ, u.race, 10);
    return;
  }
  sfx('die');
  if (u.boss && B.ch.bossDeath) await talk(B.ch.bossDeath, B.units);
  if (u.id === 'kael') await talk([['kael', '可惡……我……還不能……倒在這裡……']], B.units);
  else if (u.side === 'player') await talk([[u.id, '抱歉……我撐不住了，先撤退了！']], B.units);
  else if (u.side === 'npc') { await talk([['@', u.name, '我的貨……我的命……']], B.units); addRep(B.econ, u.race, -10); }
  u.anim = { name: 'hurt', t: 0, fps: 10 };
  while (u.anim.t * 10 < FRAMES.hurt) { u.anim.t += clock.dt; await frame(); }
  u.anim = { name: 'hurt', t: 0.55, fps: 10 };
  for (let k = 1; k > 0; k -= clock.dt * 2) { u.fade = k; await frame(); }
  u.dead = true; u.fade = 1; u.anim = null;
  if (u.side === 'player' && u.id !== 'kael') { u.gone = true; B.gone.push(u); }
  // a foe leaves gold, and now and then its race's material (named foes two); their folk like us a little less
  if (u.side === 'enemy') {
    const E = B.econ, g = u.boss ? 300 + u.lv * 15 : 20 + u.lv * 6, m = u.boss || u.id ? 2 : Math.random() < 0.35 ? 1 : 0;
    E.gold += g; addRep(E, u.race, -0.3); pop(u, '+' + g + ' G', '#ffe060');
    if (m && matName(u.race)) { E.mats[u.race] = (E.mats[u.race] || 0) + m; setTimeout(() => pop(u, matName(u.race) + ' +' + m, '#b0ffc0'), 450); }
  }
}
async function gainExp(u, e) {
  if (!e) return;
  let shown = u.exp;
  const target = u.exp + e;
  const off = pushLayer(() => {
    windowBox(W / 2 - 90, H / 2 - 20, 180, 40);
    text('經驗值', W / 2 - 80, H / 2 - 14, '#ffe8a8'); text(String(Math.floor(shown) % 100), W / 2 + 78, H / 2 - 14, '#fff', { align: 'right' });
    bar(W / 2 - 80, H / 2 + 6, 160, Math.floor(shown) % 100, 100, '#ffd040');
  });
  while (shown < target) { shown = Math.min(target, shown + clock.dt * 60); if (Math.floor(shown) % 4 === 0) sfx('cursor'); await frame(); }
  await wait(0.3);
  off();
  u.exp = target;
  while (u.exp >= 100) { u.exp -= 100; const up = levelUp(u); await showLevelUp(u, up); }
}
async function showLevelUp(u, up) {
  sfx('level');
  const off = pushLayer(() => {
    const x = W / 2 - 110, y = 50;
    windowBox(x, y, 220, 172);
    ctx.drawImage(portrait(u.doll, 48), x + 12, y + 12);
    text(u.name, x + 70, y + 14, '#c8dcff'); text('等級提升！ Lv ' + u.lv, x + 70, y + 32, '#ffd040');
    STAT_NAMES.forEach((n, i) => {
      const cx = x + 16 + (i % 2) * 104, cy = y + 72 + Math.floor(i / 2) * 22;
      text(n, cx, cy, '#e0e0e0'); text(String(u.stats[i]), cx + 70, cy, '#fff', { align: 'right' });
      if (up[i]) text('+1', cx + 76, cy, '#80ff90');
    });
  });
  await wait(0.4);
  while (!input.pressed('a') && !input.pressed('b')) await frame();
  off();
}

// ---------- the player's turn ----------
const players = () => alive().filter((u) => u.side === 'player');
const enemies = () => alive().filter((u) => u.side === 'enemy');
function clearMarks() { B.move = B.atk = B.mark = B.heal = B.path = null; B.sel = null; }
// at the start of a side's turn: the dragon's blood heals, and the stunned lose this turn
async function startOfTurn(side) {
  for (const u of alive().filter((v) => v.side === side)) {
    u.wp = Math.min(maxWp(u), (u.wp ?? maxWp(u)) + 2);
    const h = (has(u, 'regen') ? Math.max(1, Math.floor(maxHp(u) * 0.1)) : 0) + (trait(u, 'mend') ? 3 : 0);
    if (h && u.hp < maxHp(u)) { const g = Math.min(h, maxHp(u) - u.hp); u.hp += g; pop(u, '+' + g, '#80ff90'); }
    if (u.stun) { u.stunNow = true; u.stun = false; }
  }
}

async function playerPhase(resume = false) {
  B.phase = 'player'; B.showCur = true; B.turnTag = true;
  if (!resume) {
    for (const u of players()) { u.acted = false; }
    await startOfTurn('player');
    for (const u of players()) if (u.stunNow) { u.acted = true; u.stunNow = false; }
  }
  // the cursor back on the leader
  const lead = players().find((u) => u.id === 'kael') || players()[0];
  if (lead) { B.cur = { x: lead.x, y: lead.y }; follow(lead.x, lead.y); }
  playMusic(B.ch.music[1]);
  await banner('玩家回合', '#7ab0ff', '第 ' + B.turn + ' 回合');
  let shownEnemy = null;
  for (;;) {
    if (B.over) return;
    if (!players().some((u) => !u.acted)) { await wait(0.2); return; }
    moveCursor();
    const u = unitAt(B.cur.x, B.cur.y);
    // the enemy's reach while the cursor rests on it
    if (u && u.side === 'enemy') { if (shownEnemy !== u) { const t = threat(u, B.units, B.map); B.move = new Set([...t.R.keys()]); B.atk = new Set([...t.hits].filter((k) => !B.move.has(k))); shownEnemy = u; } }
    else if (shownEnemy) { clearMarks(); shownEnemy = null; }
    if (input.pressed('a')) {
      if (u && u.side === 'player' && !u.acted) { clearMarks(); shownEnemy = null; sfx('ok'); const r = await command(u); if (r === 'end') return; }
      else if (!u || u.side !== 'player') { sfx('ok'); const r = await mapMenu(); if (r === 'end') return; }
    }
    if (input.pressed('menu') && u) { sfx('ok'); await statusScreen(u, B); }
    await frame();
  }
}
function moveCursor() {
  if (input.pressed('rotl')) turnView(3);
  if (input.pressed('rotr')) turnView(1);
  for (const [d, sx, sy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
    if (input.repeat(d)) {
      const [dx, dy] = unturn(sx, sy), nx = Math.max(0, Math.min(B.MW - 1, B.cur.x + dx)), ny = Math.max(0, Math.min(B.MH - 1, B.cur.y + dy));
      if (nx !== B.cur.x || ny !== B.cur.y) { B.cur.x = nx; B.cur.y = ny; sfx('cursor'); follow(nx, ny); }
    }
  }
}
async function mapMenu() {
  const i = await menu([{ label: '部隊一覽' }, { label: '作戰目標' }, { label: '劇情回顧' }, { label: '人物介紹' }, { label: '結束回合' }, { label: '存檔' }, { label: '讀取存檔' }], W - 120, 40);
  if (i === 5) { if (B.lore) await slotScreen('save', { ...B.lore, battle: snapshot() }); return null; }
  // loading leaves this battle at once; main.js takes the file read from B.loaded
  if (i === 6) {
    const s = await slotScreen('load');
    if (!s) return null;
    if (s.ch >= CHAPTERS.length) { await notice(['這個檔案已經通關了。', '請選擇其他檔案。']); return null; }
    B.loaded = s; B.over = 'load'; return 'end';
  }
  if (i === 0) { await unitList(); return null; }
  if (i === 1) { await notice([B.ch.title, '目標：' + B.ch.goal, '敗北條件：凱爾陣亡', '第 ' + B.turn + ' 回合', ...(endless() ? ['援軍會不斷出現、越來越強：想練功可以多待，想過關就快達成目標。'] : []), '游標停在敵人身上可以看他的攻擊範圍；有些敵人會守著不動，靠近才會出手。', '', ...TACTICS]); return null; }
  if (i === 2) { await storyRecap(B.lore ? B.lore.ch : 0); return null; }
  if (i === 3) { const ids = new Set([...(B.lore ? B.lore.party.map((p) => p.id) : []), ...players().filter((u) => u.id).map((u) => u.id)]); await peopleBook([...ids].map((id) => ({ id, lv: (players().find((u) => u.id === id) || {}).lv || PEOPLE[id].lv }))); return null; }
  if (i === 4) { for (const u of players()) u.acted = true; return 'end'; }
  return null;
}
async function unitList() {
  const list = players();
  const i = await menu(list.map((u) => ({ label: u.name + '　' + CLASSES[u.cls].name, right: 'HP ' + u.hp + '/' + maxHp(u), color: u.acted ? '#909090' : '#f8f8f8' })), 40, 40, { w: 250, title: '部隊一覽' });
  if (i >= 0) { B.cur.x = list[i].x; B.cur.y = list[i].y; follow(B.cur.x, B.cur.y); }
}

// a soldier picked: where to go, then what to do there
async function command(u) {
  const R = reach(u, B.units, B.map), t = threat(u, B.units, B.map);
  B.sel = u;
  B.move = new Set([...R.keys()].filter((k) => !R.get(k).taken || k === key(u.x, u.y)));
  B.atk = new Set([...t.hits].filter((k) => !B.move.has(k)));
  // (the press that picked them must not also choose where they go)
  await frame();
  for (;;) {
    moveCursor();
    const k = key(B.cur.x, B.cur.y);
    B.path = B.move.has(k) ? pathTo(R, B.cur.x, B.cur.y) : null;
    if (input.pressed('b')) { sfx('cancel'); clearMarks(); B.cur.x = u.x; B.cur.y = u.y; follow(u.x, u.y); return null; }
    if (input.pressed('menu')) { sfx('ok'); await statusScreen(u, B); }
    if (input.pressed('a')) {
      if (!B.move.has(k)) { sfx('buzz'); }
      else {
        sfx('ok');
        const path = B.path, start = { x: u.x, y: u.y, dir: u.dir };
        clearMarks(); B.sel = u; B.showCur = false;
        await walk(u, path);
        B.showCur = true;
        u.struck = false;
        const r = await actions(u, start);
        if (r !== 'back' && !u.struck) faceFoe(u);
        if (r === 'back') {
          // put them back where they stood and choose again
          u.x = start.x; u.y = start.y; u.px = u.x; u.py = u.y; u.dir = start.dir; B.cur.x = u.x; B.cur.y = u.y; follow(u.x, u.y);
          return command(u);
        }
        clearMarks();
        u.acted = true;
        await checkEnd();
        return r;
      }
    }
    await frame();
  }
}
const targetsFor = (u) => enemies().filter((e) => u.items.some((it) => canWield(u, it.id) && inRange(ITEMS[it.id], u, e)));
const talkKey = (u, o) => u.id + '>' + o.id;
async function actions(u, start) {
  for (;;) {
    const foes = targetsFor(u);
    const talkTo = alive().filter((o) => o !== u && dist(o, u) === 1 && B.ch.talks[talkKey(u, o)] && !B.usedTalks.has(talkKey(u, o)) && (o.side === 'enemy' || o.side === 'player'));
    const hurt = staffOf(u) ? players().filter((o) => o !== u && dist(o, u) === 1 && o.hp < maxHp(o)) : [];
    const v = B.ch.villages[key(u.x, u.y)] && !B.visited.has(key(u.x, u.y));
    const seize = B.ch.seize && u.id === 'kael' && u.x === B.ch.seize[0] && u.y === B.ch.seize[1];
    const escape = goalOf() === 'escape' && u.id === 'kael' && B.map[u.y][u.x] === 'X';
    const market = 'VM'.includes(B.map[u.y][u.x]), merchant = alive().find((o) => o.side === 'npc' && dist(o, u) === 1);
    const opts = [];
    if (seize) opts.push({ label: '壓制', id: 'seize' });
    if (escape) opts.push({ label: '脫離', id: 'escape' });
    if (foes.length) opts.push({ label: '攻擊', id: 'attack' });
    if (hurt.length) opts.push({ label: '治癒', id: 'heal' });
    if (talkTo.length) opts.push({ label: '對話', id: 'talk' });
    if (v) opts.push({ label: terrain(B.map, u.x, u.y).name === '村莊' ? '拜訪' : '打開', id: 'visit' });
    if (market) opts.push({ label: '買賣', id: 'market' });
    if (merchant) opts.push({ label: '交易', id: 'trade' });
    opts.push({ label: '物品', id: 'items' }, { label: '裝備', id: 'gear' }, { label: '待命', id: 'wait' });
    const sx = (V(u.px, u.py)[0] * T - B.cam.x + margin()[0]) < W / 2 ? W - 100 : 20;
    const i = await menu(opts, sx, 84);
    if (i < 0) return 'back';
    const id = opts[i].id;
    if (id === 'wait') return 'done';
    if (id === 'seize') { sfx('level'); await banner('壓制完成！', '#ffd040'); B.over = 'win'; return 'done'; }
    if (id === 'escape') { sfx('warp'); await banner('成功脫離！', '#a0e0ff'); B.over = 'win'; return 'done'; }
    if (id === 'attack') { const r = await chooseTarget(u, foes); if (r) return 'done'; continue; }
    if (id === 'heal') { const r = await chooseHeal(u, hurt); if (r) return 'done'; continue; }
    if (id === 'talk') {
      const o = talkTo.length === 1 ? talkTo[0] : await pickOne(talkTo);
      if (!o) continue;
      face(u, o); face(o, u);
      const lines = B.ch.talks[talkKey(u, o)];
      await talk(lines, B.units);
      // the same person can be won over by more than one; once they have joined, the other talk is spent too
      for (const k of Object.keys(B.ch.talks)) if (k.endsWith('>' + o.id) && o.side === 'enemy') B.usedTalks.add(k);
      B.usedTalks.add(talkKey(u, o));
      if (o.side === 'enemy') { addRep(B.econ, o.race, 10); o.side = 'player'; o.ai = null; o.acted = false; sfx('buff'); sparkle(o, '#a0ffb0'); pop(o, '加入！', '#80ff90', true); await wait(0.6); }
      return 'done';
    }
    if (id === 'market') {
      const r = await shopScreen({ E: B.econ, n: chN(), kind: 'village', name: terrain(B.map, u.x, u.y).name + '的商店', supply: B.supply, units: [u], buyer: u });
      if (r) return 'done'; continue;
    }
    if (id === 'trade') {
      face(u, merchant); face(merchant, u);
      const r = await shopScreen({ E: B.econ, n: chN(), kind: 'merchant', race: merchant.race, name: merchant.name + '的貨擔　（救命之恩：九折）', off: 0.1, supply: B.supply, units: [u], buyer: u });
      if (r) return 'done'; continue;
    }
    if (id === 'visit') {
      const V = B.ch.villages[key(u.x, u.y)];
      await talk(V.say, B.units);
      B.visited.add(key(u.x, u.y));
      // the village chips in for the war, and its folk think better of us
      if (terrain(B.map, u.x, u.y).name === '村莊') { const g = 100 + chN() * 30; B.econ.gold += g; addRep(B.econ, localRace(B.ch), 4); sfx('chest'); await notice(['村民湊了 ' + g + ' G 的軍資。']); }
      for (const it of V.items) {
        sfx('chest');
        const where = u.items.length < 5 ? u.items : B.supply;
        where.push({ id: it, uses: ITEMS[it].uses });
        await notice([ITEMS[it].name + '　入手！', where === u.items ? u.name + '收下了。' : '送到了輸送隊。']);
      }
      refreshLook(u);
      return 'done';
    }
    if (id === 'items') { const r = await itemMenu(u); if (r === 'used') return 'done'; continue; }
    if (id === 'gear') { await equipScreen([u], B, 0); continue; }
  }
}
async function pickOne(list) {
  const i = await menu(list.map((o) => ({ label: o.name })), W / 2 - 60, 100, { title: '對誰？' });
  return i < 0 ? null : list[i];
}
async function chooseHeal(u, list) {
  let k = 0;
  B.heal = new Set(list.map((o) => key(o.x, o.y)));
  await frame();
  for (;;) {
    const o = list[k]; B.cur.x = o.x; B.cur.y = o.y;
    if (input.repeat('right') || input.repeat('down')) { k = (k + 1) % list.length; sfx('cursor'); }
    if (input.repeat('left') || input.repeat('up')) { k = (k + list.length - 1) % list.length; sfx('cursor'); }
    if (input.pressed('b')) { sfx('cancel'); B.heal = null; B.cur.x = u.x; B.cur.y = u.y; return false; }
    if (input.pressed('a')) {
      B.heal = null; face(u, o); B.showCur = false;
      u.anim = { name: 'spellcast', t: 0, fps: 12 };
      while (u.anim.t * 12 < FRAMES.spellcast) { u.anim.t += clock.dt; await frame(); }
      u.anim = null;
      const before = o.hp; o.hp = Math.min(maxHp(o), o.hp + healAmount(u)); sfx('heal'); sparkle(o, '#a0ffb0'); pop(o, '+' + (o.hp - before), '#80ff90', true);
      await wait(0.6); B.showCur = true;
      await gainExp(u, 12);
      return true;
    }
    await frame();
  }
}
async function itemMenu(u) {
  for (;;) {
    const inHand = weaponOf(u) && u.items.find((x) => canWield(u, x.id));
    const i = await menu(u.items.map((it) => ({ label: ITEMS[it.id].name, right: it.uses != null ? it.uses + '' : it === inHand ? '裝備中' : '' })), 40, 50, { w: 180, title: '物品' });
    if (i < 0) return null;
    const it = u.items[i], I = ITEMS[it.id];
    const opts = [];
    if (canWield(u, it.id)) opts.push({ label: '裝備', id: 'equip' });
    if (I.kind === 'use') opts.push({ label: '使用', id: 'use', disabled: u.hp >= maxHp(u) });
    opts.push({ label: '丟棄', id: 'drop' });
    const j = await menu(opts, 230, 60);
    if (j < 0) continue;
    if (opts[j].id === 'equip') { equipWeapon(u, i); sfx('buff'); continue; }
    if (opts[j].id === 'use') {
      const before = u.hp; u.hp = Math.min(maxHp(u), u.hp + I.heal); sfx('heal'); sparkle(u, '#a0ffb0'); pop(u, '+' + (u.hp - before), '#80ff90', true);
      it.uses--; if (it.uses <= 0) u.items.splice(i, 1);
      await wait(0.7); return 'used';
    }
    if (opts[j].id === 'drop') { u.items.splice(i, 1); refreshLook(u); }
  }
}

// picking whom to strike, with the numbers of the exchange shown before it is sure; C picks an art (paid in WP)
const artsFor = (u) => { const w = weaponOf(u); return w ? u.arts.filter((k) => ARTS[k].type === w.type) : []; };
async function chooseTarget(u, foes) {
  let k = 0, ai = 0;
  B.mark = new Set(foes.map((f) => key(f.x, f.y)));
  let off = null;
  const artNow = () => { const list = artsFor(u); return ai && list[ai - 1] && ARTS[list[ai - 1]].wp <= u.wp ? list[ai - 1] : null; };
  const show = () => { if (off) off(); const d = foes[k]; B.cur.x = d.x; B.cur.y = d.y; follow(d.x, d.y); off = forecastWindow(u, d, artNow()); };
  // a weapon that reaches them goes in hand
  const ensureWeapon = (d) => { if (!inRange(weaponOf(u), u, d)) { const i = u.items.findIndex((it) => canWield(u, it.id) && inRange(ITEMS[it.id], u, d)); if (i >= 0) equipWeapon(u, i); ai = 0; } };
  ensureWeapon(foes[0]); show();
  await frame();
  for (;;) {
    if (input.repeat('right') || input.repeat('down')) { k = (k + 1) % foes.length; ensureWeapon(foes[k]); sfx('cursor'); show(); }
    if (input.repeat('left') || input.repeat('up')) { k = (k + foes.length - 1) % foes.length; ensureWeapon(foes[k]); sfx('cursor'); show(); }
    if (input.pressed('menu')) {
      const list = artsFor(u);
      if (!list.length) sfx('buzz');
      else { do { ai = (ai + 1) % (list.length + 1); } while (ai && ARTS[list[ai - 1]].wp > u.wp); sfx('cursor'); show(); }
    }
    if (input.pressed('b')) { sfx('cancel'); off(); B.mark = null; B.cur.x = u.x; B.cur.y = u.y; return false; }
    if (input.pressed('a')) {
      sfx('ok'); off(); B.mark = null; B.showCur = false;
      const d = foes[k], art = artNow();
      const bt = d.boss && B.ch.bossTalk && B.ch.bossTalk[d.id || 'boss'];
      if (bt && !d.spoke) { d.spoke = true; await talk(bt, B.units); }
      await fight(u, d, art);
      B.showCur = true;
      return true;
    }
    await frame();
  }
}
function forecastWindow(a, d, art = null) {
  const { A, D } = forecast(a, d, B.map, a, B.units);
  const Ar = art && ARTS[art];
  return pushLayer(() => {
    const x = (V(a.px, a.py)[0] * T - B.cam.x + margin()[0]) < W / 2 ? W - 172 : 8, y = 36, w = 164;
    windowBox(x, y, w, 186);
    text(a.name, x + 40, y + 8, '#c8dcff', { align: 'center' }); text(d.name, x + w - 40, y + 8, '#ffa0a0', { align: 'center' });
    const wa = weaponOf(a), wd = weaponOf(d);
    text(wa ? wa.name : '-', x + 40, y + 24, '#e0e0c0', { align: 'center' }); text(wd ? wd.name : '-', x + w - 40, y + 24, '#e0e0c0', { align: 'center' });
    const myDmg = A ? (Ar ? artDamage(A, Ar) : A.dmg) + (A.twice ? ' ×2' : '') : '-', myHit = A ? Math.max(0, Math.min(100, Ar ? A.hitRaw + (Ar.hit || 0) : A.hit)) : '-';
    const rows = [['HP', a.hp, d.hp], ['威力', myDmg, D ? D.dmg + (D.twice ? ' ×2' : '') : '-'], ['命中', myHit, D ? D.hit : '-'], ['必殺', A ? Math.min(100, A.crit + (Ar && Ar.crit || 0)) : '-', D ? D.crit : '-']];
    rows.forEach(([n, l, r], i) => { const yy = y + 46 + i * 18; text(String(l), x + 40, yy, '#fff', { align: 'center' }); text(n, x + w / 2, yy, '#ffe8a8', { align: 'center' }); text(String(r), x + w - 40, yy, '#fff', { align: 'center' }); });
    // the art chosen and the WP it costs; C to change
    text(Ar ? '絕招：' + Ar.name + '（WP ' + Ar.wp + '）' : '普通攻擊', x + w / 2, y + 120, Ar ? '#ffd070' : '#c0c8e0', { align: 'center' });
    text('WP ' + a.wp + '/' + maxWp(a) + (artsFor(a).length ? '　C：切換絕招' : ''), x + w / 2, y + 134, '#8090b0', { align: 'center' });
    const notes = [];
    if (A && A.flank) notes.push([A.flank === 'back' ? '▲背擊・無反擊' : '▲側擊', '#80ff90']);
    if (A && A.pin) notes.push(['▲挾擊', '#80ff90']);
    if (A && A.tri) notes.push([A.tri > 0 ? '▲武器相剋有利' : '▼武器相剋不利', A.tri > 0 ? '#80ff90' : '#ff9080']);
    if (A && A.up) notes.push([A.up > 0 ? '▲高地優勢' : '▼位處低地', A.up > 0 ? '#80e0ff' : '#ff9080']);
    if (A && A.eff) notes.push(['★特效', '#ffd040']);
    notes.slice(0, 2).forEach(([s2, c], i) => text(s2, x + w / 2, y + 150 + i * 16, c, { align: 'center' }));
  });
}

// ---------- the enemy's turn ----------
async function enemyPhase() {
  B.phase = 'enemy'; B.showCur = false; B.turnTag = false;
  playMusic(B.ch.music[2]);
  await banner('敵軍回合', '#ff6a5a');
  await startOfTurn('enemy');
  const list = enemies().slice().sort((a, b) => nearest(a) - nearest(b));
  for (const e of list) {
    if (e.dead || B.over || e.side !== 'enemy') continue;
    if (e.stunNow) { e.stunNow = false; pop(e, '無法行動', '#ffa0ff'); await wait(0.4); continue; }
    await enemyAct(e);
    await checkEnd();
  }
  if (!B.over) await merchantsMove();
}
function nearest(e) { return Math.min(...players().map((p) => dist(p, e))); }
async function enemyAct(e) {
  const w = weaponOf(e);
  if (!w) return;
  const R = e.ai === 'stay' ? new Map([[key(e.x, e.y), { cost: 0, x: e.x, y: e.y, from: null }]]) : reach(e, B.units, B.map);
  // waiting ones stir once someone comes within their reach
  if (e.ai === 'wait' && !e.roused) {
    const t = threat(e, B.units, B.map);
    if (players().some((p) => t.hits.has(key(p.x, p.y)))) e.roused = true; else return;
  }
  // the best blow it can strike from any square it can reach, with any weapon it carries
  let best = null;
  const weapons = e.items.map((it, i) => [i, ITEMS[it.id]]).filter(([i]) => canWield(e, e.items[i].id));
  for (const n of R.values()) {
    if (n.taken && !(n.x === e.x && n.y === e.y)) continue;
    for (const p of alive().filter((o) => o.side === 'player' || o.side === 'npc')) for (const [wi, wp] of weapons) {
      if (!inRange(wp, n, p)) continue;
      if (wi !== 0) equipWeapon(e, wi);
      const { A, D } = forecast(e, p, B.map, n, B.units);
      if (!A) continue;
      const dmg = A.dmg * (A.twice ? 2 : 1), kill = dmg >= p.hp, back = D ? D.dmg * D.hit / 100 : 0;
      const score = dmg * A.hit / 100 + (kill ? 40 : 0) - back * 0.5 + (p.id === 'kael' ? 3 : 0) + terrain(B.map, n.x, n.y).avo * 0.05 + height(n.x, n.y) * 0.5;
      if (!best || score > best.score) best = { score, n, p, wid: e.items[0].id };
    }
  }
  if (best) {
    const wi = e.items.findIndex((it) => it.id === best.wid); if (wi > 0) equipWeapon(e, wi);
    B.cur = { x: e.x, y: e.y }; follow(e.x, e.y); await wait(0.25);
    if (best.n.x !== e.x || best.n.y !== e.y) await walk(e, pathTo(R, best.n.x, best.n.y));
    await wait(0.15);
    // a foe who knows arts uses its strongest it can pay for, now and then
    const arts = e.arts.filter((k2) => ARTS[k2].type === weaponOf(e).type && ARTS[k2].wp <= e.wp);
    await fight(e, best.p, arts.length && Math.random() < 0.45 ? arts[arts.length - 1] : null);
    return;
  }
  if (e.ai === 'stay') return;
  // nobody to hit: walk toward the nearest of the player's soldiers
  const far = reach(e, B.units, B.map, 99);
  let goal = null;
  for (const p of players()) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = far.get(key(p.x + dx, p.y + dy)); if (n && !n.taken && (!goal || n.cost < goal.cost)) goal = n; }
  if (!goal) return;
  const full = pathTo(far, goal.x, goal.y);
  let stop = 0;
  for (let i = 1; i < full.length; i++) { const n = R.get(key(full[i][0], full[i][1])); if (!n) break; if (!n.taken) stop = i; }
  if (stop > 0) { follow(e.x, e.y); await wait(0.1); await walk(e, full.slice(0, stop + 1)); }
  faceFoe(e);
}

// ---------- the turn's end ----------
// goals: boss (the named foe falls or yields), seize (Kael takes the throne), escape (Kael reaches the way out),
// rout (no foe left), survive (hold out to the end of the given turn)
const goalOf = () => B.ch.type || (B.ch.seize ? 'seize' : 'boss');
async function checkEnd() {
  if (B.over) return;
  const k = B.units.find((u) => u.id === 'kael');
  if (k.dead) { B.over = 'lose'; return; }
  const g = goalOf(), boss = B.units.find((u) => u.boss);
  if (g === 'boss' && boss && (boss.dead || boss.yielded)) B.over = 'win';
  if (g === 'rout' && !enemies().length) B.over = 'win';
}
async function turnEnd() {
  // forts and thrones heal whoever stands in them
  for (const u of alive()) {
    const t = terrain(B.map, u.x, u.y);
    if (t.heal && u.hp < maxHp(u)) { const h = Math.max(1, Math.floor(maxHp(u) * t.heal)); u.hp = Math.min(maxHp(u), u.hp + h); pop(u, '+' + h, '#80ff90'); }
  }
  if (goalOf() === 'survive' && B.turn >= B.ch.turns) { B.over = 'win'; return; }
  B.turn++;
  for (const [ri, R] of B.ch.reinforce.entries()) if (R.turn === B.turn && !B.doneWaves.has(ri)) {
    B.doneWaves.add(ri);
    await arrive(R.units, R.say, '敵方援軍出現！');
  }
  await endlessWave();
}
// foes coming onto the field: [[id, x, y, lv, ai, extra]]; say: what is said as they come (else a banner)
async function arrive(list, say, label, sub = '') {
  list = list.filter(([, x, y]) => !unitAt(x, y));
  if (!list.length) return;
  if (!say) await banner(label, '#ff8a5a', sub);
  for (const [id, x, y, lv, ai, extra] of list) { const u = makeUnit(id, 'enemy', x, y, lv + (B.ch.lvAdd || 0), ai, null, extra); refreshLook(u); u.px = x; u.py = y; u.fade = 0; B.units.push(u); faceFoe(u); }
  centerOn(list[0][1], list[0][2]);
  for (let k = 0; k < 1; k += clock.dt * 2) { for (const u of B.units) if (u.fade < 1) u.fade = Math.min(1, k + 0.01); await frame(); }
  for (const u of B.units) if (u.fade !== undefined && u.fade < 1) u.fade = 1;
  if (say) await talk(say, B.units);
}
// after the chapter's set waves, while its goal stands: another every other turn, each a level stronger than the last,
// from whichever edge squares are farthest from the party (at most 24 foes on the field). Harder for whoever lingers,
// and there for whoever wants to train: the battle ends whenever the goal is met. (Not when every foe must fall, nor
// when the field is to be held.)
const endless = () => !!B.ch.waveKinds && chN() >= 5 && goalOf() !== 'rout' && goalOf() !== 'survive';
async function endlessWave() {
  const last = Math.max(0, ...B.ch.reinforce.map((r) => r.turn));
  if (!endless() || B.turn <= last || (B.turn - last) % 2 || enemies().length >= 24) return;
  B.extra = (B.extra || 0) + 1;
  const n = chN(), size = 3 + Math.floor(n / 12), ours = alive().filter((u) => u.side !== 'enemy');
  const spots = [];
  for (let x = 0; x < B.MW; x++) for (let y = 0; y < B.MH; y++) {
    if (x && y && x < B.MW - 1 && y < B.MH - 1) continue;
    const near = Math.min(...ours.map((p) => dist(p, { x, y })));
    // (never near a way out: on the road to an exit they are pursuers)
    const exitNear = goalOf() === 'escape' && B.map.some((r, yy) => [...r].some((c, xx) => c === 'X' && Math.abs(xx - x) + Math.abs(yy - y) < 6));
    if (near >= 6 && !exitNear && !unitAt(x, y)) spots.push([x, y, near]);
  }
  const list = [];
  for (let j = 0; j < size; j++) {
    const [cls, lv] = B.ch.waveKinds[(B.extra * 3 + j) % B.ch.waveKinds.length], fly = (CLASSES[cls].skills || []).includes('fly');
    const ok = spots.filter(([x, y]) => (terrain(B.map, x, y).cost !== Infinity || (fly && terrain(B.map, x, y).fly)) && !list.some((u) => u[1] === x && u[2] === y));
    if (!ok.length) break;
    const [x, y] = ok[Math.floor(Math.random() * ok.length)];
    list.push([cls, x, y, lv + B.extra, 'charge']);
  }
  const first = B.extra === 1;
  await arrive(list, null, first ? '敵軍援兵源源不絕！' : '敵方援軍出現！', first ? '每兩回合一批、越來越強——達成目標就能結束戰鬥' : '第 ' + B.extra + ' 批增援（等級 +' + B.extra + '）');
}

// ---------- saving in the middle of a battle ----------
// everything that changes in a battle: every soldier as they stand, the turn, the view, what has been used up
const KEEP = ['id', 'name', 'race', 'cls', 'lv', 'exp', 'body', 'side', 'x', 'y', 'ai', 'roused', 'stats', 'base', 'items', 'gear', 'boss', 'skills', 'ghost',
  'acted', 'traits', 'wexp', 'arts', 'guards', 'wp', 'hp', 'yields', 'yielded', 'spoke', 'stun', 'heldOnce', 'dead', 'gone', 'dir'];
export function snapshot() {
  return {
    turn: B.turn, extra: B.extra || 0, rot: B.rot, econ: JSON.parse(JSON.stringify(B.econ)), visited: [...B.visited], usedTalks: [...B.usedTalks], doneWaves: [...B.doneWaves], supply: B.supply.map((it) => ({ ...it })),
    units: B.units.map((u) => Object.fromEntries(KEEP.map((k) => [k, u[k] === undefined ? null : JSON.parse(JSON.stringify(u[k]))]))),
  };
}
export function restore(S) {
  B.turn = S.turn; B.extra = S.extra || 0; if (S.econ) B.econ = S.econ; B.visited = new Set(S.visited); B.usedTalks = new Set(S.usedTalks); B.doneWaves = new Set(S.doneWaves); B.supply = S.supply;
  B.units = S.units.map((v, i) => { const u = { ...v, uid: 9000 + i }; for (const k of Object.keys(u)) if (u[k] === null) delete u[k]; u.px = u.x; u.py = u.y; refreshLook(u); return u; });
  B.gone = B.units.filter((u) => u.gone);
  if (S.rot) { B.rot = S.rot; B.ground = groundFor(B.rot); }
  const k = B.units.find((u) => u.id === 'kael'); B.cur = { x: k.x, y: k.y }; centerOn(k.x, k.y, true);
}

// ---------- the whole battle ----------
export async function runBattle(resume = false) {
  for (;;) {
    await playerPhase(resume); resume = false;
    if (B.over) break;
    clearMarks();
    await enemyPhase();
    if (B.over) break;
    await turnEnd();
    if (B.over) break;
  }
  clearMarks(); B.showCur = false;
  return B.over;
}
export { centerOn, unitAt };
