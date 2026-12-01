// The rules of a fight: what a soldier can do with what they carry, where they can go, and how blows land.
import { CLASSES, ITEMS, BEATS, TERRAIN, PEOPLE, generic } from './data.js';
import { makeDoll } from './doll.js';

let uid = 0;
// a soldier from a person's sheet (PEOPLE) or a plain one (generic)
export function makeUnit(who, side, x, y, lv, ai) {
  const P = PEOPLE[who] || generic(who, lv, uid);
  const u = {
    uid: ++uid, id: PEOPLE[who] ? who : null, name: P.name, cls: P.cls, lv: P.lv || lv, exp: 0, body: P.body, side, x, y, ai: ai || null,
    stats: P.stats.slice(), base: P.base, items: P.items.map((id) => ({ id, uses: ITEMS[id].uses })), gear: { ...P.gear }, boss: !!P.boss,
    dir: side === 'player' ? 3 : 1, acted: false, moved: false,
  };
  u.hp = u.stats[0];
  return u;
}

// ---------- what they carry ----------
export const canWield = (u, id) => { const it = ITEMS[id]; return it && it.kind === 'weapon' && CLASSES[u.cls].weapons.includes(it.type); };
// the weapon in hand: the first one in the bag they can use
export const weaponOf = (u) => { const it = u.items.find((i) => canWield(u, i.id)); return it ? ITEMS[it.id] : null; };
export const weaponSlot = (u) => u.items.findIndex((i) => canWield(u, i.id));
export function equipWeapon(u, i) { const [it] = u.items.splice(i, 1); u.items.unshift(it); refreshLook(u); }

// ---------- the look: base pieces, then armour, helmet, cape and the weapon in hand ----------
export function lookOf(u) {
  const list = [...u.base];
  for (const slot of ['armor', 'acc', 'helm']) {
    const g = u.gear[slot] && ITEMS[u.gear[slot]];
    if (g) list.push(...g.look[u.body]);
  }
  const w = weaponOf(u);
  if (w) list.push(...w.look);
  return list;
}
export function refreshLook(u) {
  const anims = [...new Set(u.items.filter((i) => canWield(u, i.id)).map((i) => ITEMS[i.id].anim))];
  u.doll = makeDoll(lookOf(u), anims);
}

// ---------- stats, with the gear's bonuses ----------
const GEAR_STAT = { def: 6, res: 7 };
export function stat(u, i) {
  let v = u.stats[i];
  for (const slot of ['armor', 'helm', 'acc']) {
    const g = u.gear[slot] && ITEMS[u.gear[slot]];
    if (!g) continue;
    for (const [k, si] of Object.entries(GEAR_STAT)) if (g[k] && si === i) v += g[k];
    if (i === 4 && g.spd) v -= g.spd;
  }
  return Math.max(0, v);
}
export const mov = (u) => CLASSES[u.cls].mov;
export const maxHp = (u) => u.stats[0];
const gearAvo = (u) => ['armor', 'helm', 'acc'].reduce((s, k) => s + ((u.gear[k] && ITEMS[u.gear[k]].avo) || 0), 0);

// ---------- the map ----------
export const tileAt = (map, x, y) => (y >= 0 && y < map.length && x >= 0 && x < map[0].length ? map[y][x] : '#');
export const terrain = (map, x, y) => TERRAIN[tileAt(map, x, y)] || TERRAIN['.'];
const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// where a soldier can walk this turn: { 'x,y': { cost, from } }; friends can be walked through, foes cannot
export function reach(u, units, map, moveLeft = mov(u)) {
  const foes = new Set(units.filter((o) => !o.dead && foeOf(u, o)).map((o) => key(o.x, o.y)));
  const out = new Map([[key(u.x, u.y), { cost: 0, from: null, x: u.x, y: u.y }]]), q = [[u.x, u.y, 0]];
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny), nc = c + terrain(map, nx, ny).cost;
      if (nc > moveLeft || foes.has(k)) continue;
      const o = out.get(k);
      if (!o || o.cost > nc) { out.set(k, { cost: nc, from: key(x, y), x: nx, y: ny }); q.push([nx, ny, nc]); }
    }
  }
  // nobody can stop on a square someone else stands on
  for (const o of units) if (!o.dead && o !== u) { const k = key(o.x, o.y); if (out.has(k)) out.get(k).taken = true; }
  return out;
}
export function pathTo(R, x, y) {
  const p = []; let k = key(x, y);
  while (k) { const n = R.get(k); p.unshift([n.x, n.y]); k = n.from; }
  return p;
}
export const foeOf = (a, b) => (a.side === 'enemy') !== (b.side === 'enemy');
// squares a weapon reaches from a spot
export function inRange(w, from, to) { const d = dist(from, to); return !!w && d >= w.rng[0] && d <= w.rng[1]; }
// every square they could hit this turn, from anywhere they can walk to
export function threat(u, units, map) {
  const R = reach(u, units, map), hits = new Set(), weapons = u.items.filter((i) => canWield(u, i.id)).map((i) => ITEMS[i.id]);
  for (const n of R.values()) {
    if (n.taken) continue;
    for (const w of weapons) for (let dy = -w.rng[1]; dy <= w.rng[1]; dy++) for (let dx = -w.rng[1]; dx <= w.rng[1]; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= w.rng[0] && d <= w.rng[1]) hits.add(key(n.x + dx, n.y + dy));
    }
  }
  return { R, hits };
}

// ---------- blows ----------
const triangle = (wa, wd) => (!wa || !wd ? 0 : BEATS[wa.type] === wd.type ? 1 : BEATS[wd.type] === wa.type ? -1 : 0);
const attackSpeed = (u, w) => stat(u, 4) - Math.max(0, (w ? w.wt : 0) - stat(u, 1));
// what one side would do to the other: damage, hit, crit, whether it strikes twice, whether it can strike at all
export function sideOf(a, d, map, wa = weaponOf(a), wd = weaponOf(d), from = a, at = d) {
  if (!wa || !inRange(wa, from, at)) return null;
  const tri = triangle(wa, wd), magic = wa.type === 'magic', T = terrain(map, at.x, at.y);
  const power = (magic ? stat(a, 2) : stat(a, 1)) + wa.mt + tri;
  const guard = (magic ? stat(d, 7) : stat(d, 6)) + T.def;
  const hit = wa.hit + stat(a, 3) * 2 + Math.floor(stat(a, 5) / 2) + tri * 15;
  const avo = attackSpeed(d, wd) * 2 + stat(d, 5) + T.avo + gearAvo(d);
  return {
    dmg: Math.max(0, power - guard), hit: Math.max(0, Math.min(100, hit - avo)),
    crit: Math.max(0, Math.min(100, (wa.crit || 0) + Math.floor(stat(a, 3) / 2) - stat(d, 5))),
    twice: attackSpeed(a, wa) >= attackSpeed(d, wd) + 4, tri,
  };
}
export function forecast(a, d, map, from) {
  const A = sideOf(a, d, map, weaponOf(a), weaponOf(d), from, d), D = sideOf(d, a, map, weaponOf(d), weaponOf(a), d, from);
  return { A, D };
}
// the whole exchange, decided now: [{ who: 'a'|'d', hit, crit, dmg }] until someone falls
// (the hit roll is the average of two, as in the classic games: good odds land more than they say, poor ones less)
export function resolve(a, d, map, from, rnd = Math.random) {
  const { A, D } = forecast(a, d, map, from), seq = [], hp = { a: a.hp, d: d.hp };
  const order = [['a', A], ['d', D]];
  if (A && A.twice) order.push(['a', A]);
  if (D && D.twice) order.push(['d', D]);
  for (const [who, s] of order) {
    if (!s || hp.a <= 0 || hp.d <= 0) continue;
    const hit = (rnd() * 100 + rnd() * 100) / 2 < s.hit, crit = hit && rnd() * 100 < s.crit, dmg = hit ? s.dmg * (crit ? 3 : 1) : 0;
    const tgt = who === 'a' ? 'd' : 'a';
    hp[tgt] = Math.max(0, hp[tgt] - dmg);
    seq.push({ who, hit, crit, dmg, left: hp[tgt] });
  }
  return seq;
}

// ---------- growing ----------
export function expFor(u, foe, dealt, killed) {
  if (u.side !== 'player') return 0;
  if (!dealt && !killed) return 1;
  let e = Math.max(1, Math.floor((31 + foe.lv - u.lv) / 3));
  if (killed) e += Math.max(0, (foe.lv - u.lv) * 3 + 20 + (foe.boss ? 40 : 0));
  return Math.min(100, e);
}
// a level gained: each stat may grow by one, by its growth rate; returns the gains
export function levelUp(u, rnd = Math.random) {
  const G = CLASSES[u.cls].grow, up = G.map((g) => (rnd() * 100 < g ? 1 : 0));
  if (!up.some((v) => v)) up[1 + Math.floor(rnd() * 7)] = 1;
  u.lv++; up.forEach((v, i) => { u.stats[i] += v; });
  u.hp += up[0];
  return up;
}
