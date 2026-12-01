// The rules of a fight: what a soldier can do with what they carry, where they can go, and how blows land.
import { CLASSES, ITEMS, BEATS, TERRAIN, PEOPLE, GENERICS, GENERIC_TRAITS, RANKS, ARTS, GUARDS } from './data.js';
import { makeDoll } from './doll.js';

let uid = 0;
// a plain soldier of a class at a level: stats grown from the class's base by its growth rates
export function generic(cls, lv, k = 0) {
  const G = GENERICS[cls], gr = CLASSES[cls].grow;
  const stats = G.stats.map((v, i) => v + Math.floor(((lv - 1) * gr[i] + (k * 37 % 50)) / 100));
  const items = G.alt && k % 2 ? G.alt.slice() : G.items.slice();
  return { name: CLASSES[cls].name, race: G.race, cls, lv, body: G.body || 'm', stats, base: G.looks[k % G.looks.length], items, gear: G.gear(k, lv), ghost: G.ghost };
}
// a soldier from a person's sheet (PEOPLE) or a plain one (GENERICS); saved: their state from an earlier chapter
// extra: a plain soldier made a named foe ({ name, boss, items, gear, hp: extra HP })
export function makeUnit(who, side, x, y, lv, ai, saved = null, extra = null) {
  const P = { ...(PEOPLE[who] || generic(who, lv, uid)), ...(extra || {}) };
  const u = {
    uid: ++uid, id: PEOPLE[who] ? who : null, name: P.name, race: P.race, cls: P.cls, lv: P.lv || lv, exp: 0, body: P.body, side, x, y, ai: ai || null,
    stats: P.stats.slice(), base: P.base, items: P.items.map((id) => ({ id, uses: ITEMS[id].uses })), gear: { ...P.gear }, boss: !!P.boss && side === 'enemy',
    skills: (P.skills || []).slice(), ghost: !!P.ghost, dir: side === 'player' ? 3 : 1, acted: false,
    traits: (P.traits || randomTraits(uid)).slice(), wexp: {}, arts: [], guards: [],
  };
  // a named foe met later stronger than their sheet: grown to the chapter's level
  if (PEOPLE[who] && side === 'enemy' && lv && lv > P.lv) growTo(u, lv);
  if (extra && extra.items) u.items = extra.items.map((id) => ({ id, uses: ITEMS[id].uses }));
  if (saved) Object.assign(u, { lv: saved.lv, exp: saved.exp, stats: saved.stats.slice(), items: saved.items.map((i) => ({ ...i })), gear: { ...saved.gear }, skills: saved.skills.slice() });
  if (saved && saved.traits) u.traits = saved.traits.slice();
  if (saved && saved.wexp) Object.assign(u, { wexp: { ...saved.wexp }, arts: saved.arts.slice(), guards: saved.guards.slice() });
  // a first meeting: mastery from their level in each weapon they can use (named foes also know arts and guards)
  else if (!saved) {
    for (const t of CLASSES[u.cls].weapons) if (t !== 'staff') u.wexp[t] = Math.min(400, (u.lv - 1) * (u.id ? 4 : 3));
    if (side === 'enemy' && (P.boss || (extra && extra.boss))) {
      const w = (P.items || []).map((i) => ITEMS[i]).find((it) => it.kind === 'weapon');
      if (w) u.arts = Object.keys(ARTS).filter((k) => ARTS[k].type === w.type && ARTS[k].rank <= rankOf(u, w.type)).slice(-2);
      u.guards = Object.keys(GUARDS).filter((_, i) => (u.uid + i) % 3 === 0).slice(0, 2);
    }
  }
  u.wp = maxWp(u);
  if (extra && extra.hp) u.stats[0] += extra.hp;
  u.yields = !!P.yields;
  u.hp = maxHp(u);
  return u;
}
// what is kept of a soldier between chapters
export const saveUnit = (u) => ({ id: u.id, lv: u.lv, exp: u.exp, stats: u.stats.slice(), items: u.items.map((i) => ({ ...i })), gear: { ...u.gear }, skills: u.skills.slice(), traits: u.traits.slice(), wexp: { ...u.wexp }, arts: u.arts.slice(), guards: u.guards.slice() });
// the rank of a soldier's mastery of a kind of weapon (0 E ... 5 S), and their WP for arts
export const rankOf = (u, t) => { const x = (u.wexp && u.wexp[t]) || 0; let r = 0; RANKS.forEach(([, need], i) => { if (x >= need) r = i; }); return r; };
export const maxWp = (u) => 8 + Math.floor(u.lv / 3);
// two traits for a plain soldier, the same ones every time for the same number
function randomTraits(n) { const a = GENERIC_TRAITS[(n * 7) % GENERIC_TRAITS.length]; let b = GENERIC_TRAITS[(n * 13 + 5) % GENERIC_TRAITS.length]; if (b === a) b = GENERIC_TRAITS[(n * 13 + 6) % GENERIC_TRAITS.length]; return [a, b]; }
export const trait = (u, t) => !!u.traits && u.traits.includes(t);

// ---------- abilities ----------
export const has = (u, s) => u.skills.includes(s) || (CLASSES[u.cls].skills || []).includes(s);
export const skillsOf = (u) => [...new Set([...(CLASSES[u.cls].skills || []), ...u.skills])];
const flies = (u) => has(u, 'fly') || has(u, 'blink');

// ---------- what they carry ----------
export function canWield(u, id) {
  const it = ITEMS[id];
  return !!it && it.kind === 'weapon' && CLASSES[u.cls].weapons.includes(it.type) && (!it.only || it.only === u.id);
}
// the weapon in hand: the first one in the bag they can use
export const weaponOf = (u) => { const it = u.items.find((i) => canWield(u, i.id)); return it ? ITEMS[it.id] : null; };
export function equipWeapon(u, i) { const [it] = u.items.splice(i, 1); u.items.unshift(it); refreshLook(u); }
export const staffOf = (u) => (CLASSES[u.cls].weapons.includes('staff') ? u.items.find((i) => ITEMS[i.id].kind === 'staff') : null);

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
  if (staffOf(u)) anims.push('spellcast');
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
  // traits that add to a stat
  const TS = { 1: 'might', 2: 'wisdom', 4: 'gale', 6: 'wall', 7: 'ward' };
  if (TS[i] && trait(u, TS[i])) v += 3;
  if (i === 5 && trait(u, 'fortune')) v += 5;
  // the dragon's soul wakes when they are hurt
  if (has(u, 'dragonsoul') && u.hp * 2 <= maxHp(u) && (i === 1 || i === 6)) v += 4;
  return Math.max(0, v);
}
export const mov = (u) => CLASSES[u.cls].mov + (trait(u, 'swift') ? 1 : 0);
export const maxHp = (u) => u.stats[0] + (trait(u, 'sturdy') ? 6 : 0);
const gearAvo = (u) => ['armor', 'helm', 'acc'].reduce((s, k) => s + ((u.gear[k] && ITEMS[u.gear[k]].avo) || 0), 0);

// ---------- the map: ground and height ----------
export const tileAt = (map, x, y) => (y >= 0 && y < map.length && x >= 0 && x < map[0].length ? map[y][x] : '#');
export const terrain = (map, x, y) => TERRAIN[tileAt(map, x, y)] || TERRAIN['.'];
let HM = null;
export const setHeights = (hm) => { HM = hm; };
export const height = (x, y) => (HM && HM[y] && HM[y][x] ? +HM[y][x] : 0);
const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// what a step from one square to the next costs this soldier (Infinity: cannot)
export function stepCost(u, map, x0, y0, x1, y1) {
  const t = terrain(map, x1, y1);
  if (flies(u)) return t.cost === Infinity && !t.fly ? Infinity : 1;
  if (t.cost === Infinity) return Infinity;
  const up = height(x1, y1) - height(x0, y0);
  if (tileAt(map, x1, y1) === 'f' && trait(u, 'forester') && Math.abs(up) < 2) return 1 + (up > 0 ? 1 : 0);
  if (Math.abs(up) >= 2) return Infinity;
  return t.cost + (up > 0 ? 1 : 0);
}

// where a soldier can walk this turn: { 'x,y': { cost, from } }; friends can be walked through, foes only by some.
// a square beside a foe stops the walk there (its zone of control), except for those who slip past (穿影, 瞬移)
export function reach(u, units, map, moveLeft = mov(u)) {
  const through = has(u, 'pass') || has(u, 'blink');
  const foes = new Set(units.filter((o) => !o.dead && foeOf(u, o)).map((o) => key(o.x, o.y)));
  const held = (x, y) => !through && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => foes.has(key(x + dx, y + dy)));
  const out = new Map([[key(u.x, u.y), { cost: 0, from: null, x: u.x, y: u.y }]]), q = [[u.x, u.y, 0]];
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = q.shift();
    if ((x !== u.x || y !== u.y) && held(x, y)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny), nc = c + stepCost(u, map, x, y, nx, ny);
      if (nc > moveLeft || (foes.has(k) && !through)) continue;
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
// how far a weapon reaches from a spot: a bow shot from two levels up flies one square further
export const maxRange = (w, from) => w.rng[1] + (w.type === 'bow' && from && height(from.x, from.y) >= 2 ? 1 : 0);
export function inRange(w, from, to) { const d = dist(from, to); return !!w && d >= w.rng[0] && d <= maxRange(w, from); }
// every square they could hit this turn, from anywhere they can walk to
export function threat(u, units, map) {
  const R = reach(u, units, map), hits = new Set(), weapons = u.items.filter((i) => canWield(u, i.id)).map((i) => ITEMS[i.id]);
  for (const n of R.values()) {
    if (n.taken) continue;
    for (const w of weapons) {
      const r1 = maxRange(w, n);
      for (let dy = -r1; dy <= r1; dy++) for (let dx = -r1; dx <= r1; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d >= w.rng[0] && d <= r1) hits.add(key(n.x + dx, n.y + dy));
      }
    }
  }
  return { R, hits };
}

// ---------- blows ----------
const triangle = (wa, wd) => (!wa || !wd ? 0 : BEATS[wa.type] === wd.type ? 1 : BEATS[wd.type] === wa.type ? -1 : 0);
const attackSpeed = (u, w) => stat(u, 4) - Math.max(0, (w ? w.wt : 0) - stat(u, 1));
const effective = (w, d) => !!w.eff && (w.eff.includes(d.race) || (w.eff.includes('fly') && has(d, 'fly')));
// where a blow comes from as the one struck sees it: 'back' (from behind), 'side', or null (from in front)
const DV = [[0, -1], [-1, 0], [0, 1], [1, 0]];
export function flankOf(d, from, at = d) {
  if (d.dir == null) return null;
  const [fx, fy] = DV[d.dir], dot = fx * (from.x - at.x) + fy * (from.y - at.y);
  return dot < 0 ? 'back' : dot === 0 ? 'side' : null;
}
// 挾擊: a friend of the striker standing on the far side of the one struck, in a straight line
function pincer(a, from, at, units) {
  const dx = Math.sign(from.x - at.x), dy = Math.sign(from.y - at.y);
  if (dx && dy) return false;
  return (units || []).some((o) => !o.dead && o !== a && o.side === a.side && o.x === at.x - dx && o.y === at.y - dy);
}
// friends standing next to a soldier who lend them something (神佑: avoid), foes who take something (威壓: hit)
function around(u, units, skill, friend, byTrait = false) { return (units || []).some((o) => !o.dead && o !== u && dist(o, u) === 1 && (byTrait ? trait(o, skill) : has(o, skill)) && (friend ? !foeOf(o, u) : foeOf(o, u))); }
// what one side would do to the other: damage, hit, crit, whether it strikes twice, whether it can strike at all
// init: whether a is the one who attacks (for 先手 and 迎擊)
export function sideOf(a, d, map, wa = weaponOf(a), wd = weaponOf(d), from = a, at = d, units = null, init = true) {
  if (!wa || !inRange(wa, from, at)) return null;
  const tri = triangle(wa, wd), magic = wa.type === 'magic' || wa.type === 'breath', T = terrain(map, at.x, at.y);
  // the higher side fights better: a level up is +1 might and +10 hit (two levels: +2 and +20); the lower, the reverse
  const up = Math.max(-2, Math.min(2, height(from.x, from.y) - height(at.x, at.y)));
  const eff = effective(wa, d);
  const full = (u) => u.hp >= maxHp(u), hurt = (u) => u.hp * 2 <= maxHp(u);
  const bonus = (trait(a, 'desperate') && hurt(a) ? 3 : 0) + (trait(a, 'bold') && init ? 2 : 0) + (trait(a, 'riposte') && !init ? 2 : 0)
    + (trait(a, 'slayer') && (d.race === 'demon' || d.race === 'ghost') ? 4 : 0) + (trait(a, 'wyrmbane') && d.race === 'dragon' ? 4 : 0);
  const rk = rankOf(a, wa.type);
  // the one who strikes first may come at the back (背擊: might +3, hit +20, crit +10, no blow back) or the side
  // (側擊: might +1, hit +10), and with a friend on the far side (挾擊: might +2, hit +10)
  const fl = init ? flankOf(d, from, at) : null, pin = init && pincer(a, from, at, units);
  const pos = (fl === 'back' ? 3 : fl === 'side' ? 1 : 0) + (pin ? 2 : 0), posHit = (fl === 'back' ? 20 : fl === 'side' ? 10 : 0) + (pin ? 10 : 0);
  const power = (wa.type === 'magic' ? stat(a, 2) : stat(a, 1)) + wa.mt * (eff ? 2 : 1) + tri + up + bonus + Math.floor(rk / 2) + pos;
  const guard0 = Math.max(0, (magic ? stat(d, 7) : stat(d, 6)) + (has(d, 'fly') ? 0 : T.def) + (around(d, units, 'guardian', true, true) ? 2 : 0) - (trait(a, 'pierce') ? 2 : 0));
  // 破甲 (daggers, the rapier): a share of the guard ignored
  const guard = guard0 - Math.floor(guard0 * (wa.pen || 0));
  const hit = wa.hit + stat(a, 3) * 2 + Math.floor(stat(a, 5) / 2) + tri * 15 + up * 10 - (around(a, units, 'terror', false) ? 15 : 0)
    + rk * 3 + posHit + (trait(a, 'sharp') ? 15 : 0) + (trait(a, 'focus') && full(a) ? 10 : 0) + (trait(a, 'heights') && up > 0 ? 10 : 0) + (around(a, units, 'rally', true, true) ? 10 : 0);
  const avo = attackSpeed(d, wd) * 2 + stat(d, 5) + (has(d, 'fly') ? 0 : T.avo) + gearAvo(d) + (around(d, units, 'aura', true) ? 15 : 0)
    + (trait(d, 'evasive') ? 15 : 0) + (trait(d, 'focus') && full(d) ? 10 : 0) + (trait(d, 'forester') && tileAt(map, at.x, at.y) === 'f' ? 10 : 0) - (around(d, units, 'menace', false, true) ? 10 : 0);
  return {
    // a blow that lands always does something: a fifth of its might at the least
    dmg: Math.max(Math.floor(power / 5), power - guard), pow: power, grd: guard, hitRaw: hit - avo, magic, hit: Math.max(0, Math.min(100, hit - avo)),
    crit: Math.max(0, Math.min(100, (wa.crit || 0) + Math.floor(stat(a, 3) / 2) - stat(d, 5) + (trait(a, 'keen') ? 15 : 0) + (fl === 'back' ? 10 : 0))),
    twice: attackSpeed(a, wa) >= attackSpeed(d, wd) + (trait(a, 'quick') ? 3 : 4), tri, eff, up, flank: fl, pin,
  };
}
export function forecast(a, d, map, from, units = null) {
  // a soldier who cannot move (stunned) cannot strike back either, nor one struck from behind
  const A = sideOf(a, d, map, weaponOf(a), weaponOf(d), from, d, units, true), D = d.stun || (A && A.flank === 'back') ? null : sideOf(d, a, map, weaponOf(d), weaponOf(a), d, from, units, false);
  return { A, D };
}
// the whole exchange, decided now: [{ who: 'a'|'d', hit, crit, dmg, left, heal, stun }] until someone falls
// (the hit roll is the average of two, as in the classic games: good odds land more than they say, poor ones less)
// art: the art the attacker uses on its first blow (paid for by the caller). A soldier of the player's side may
// spark an art they do not know yet (then and there, for free) or a guard when struck.
export const artDamage = (s, art) => { const p = Math.round(s.pow * art.mult); return Math.max(Math.floor(p / 5), p - (art.pierce ? 0 : s.grd)); };
export function sparkChance(u, foe) { return Math.max(0.03, Math.min(0.22, 0.07 + (foe.lv - u.lv) * 0.012 + (foe.boss ? 0.06 : 0))); }
export function resolve(a, d, map, from, units = null, art = null, rnd = Math.random) {
  const { A, D } = forecast(a, d, map, from, units), seq = [], hp = { a: a.hp, d: d.hp };
  // (what is sparked in this exchange counts as known for its later blows)
  let first = true;
  const knew = { a: new Set(a.arts.concat(a.guards)), d: new Set(d.arts.concat(d.guards)) };
  const max = { a: maxHp(a), d: maxHp(d) }, who = { a, d };
  const order = [['a', A], ['d', D]];
  if (A && A.twice) order.push(['a', A]);
  if (D && D.twice) order.push(['d', D]);
  for (const [w, s] of order) {
    if (!s || hp.a <= 0 || hp.d <= 0) continue;
    const tgt = w === 'a' ? 'd' : 'a', me = who[w], foe = who[tgt], wt = weaponOf(me).type;
    // the art of this blow: the one chosen (the attacker's first blow), or a spark
    let use = w === 'a' && first ? art : null, spark = null;
    if (!use && me.side === 'player') {
      const can = Object.keys(ARTS).filter((k) => ARTS[k].type === wt && ARTS[k].rank <= rankOf(me, wt) && !knew[w].has(k));
      if (can.length && rnd() < sparkChance(me, foe)) { spark = can[0]; use = spark; knew[w].add(spark); }
    }
    if (w === 'a') first = false;
    const A2 = use && ARTS[use], hitP = A2 ? Math.max(0, Math.min(100, s.hitRaw + (A2.hit || 0))) : s.hit, critP = A2 ? Math.min(100, s.crit + (A2.crit || 0)) : s.crit;
    // (a spark always lands: the light goes on as the blow strikes)
    const hit = spark ? true : (rnd() * 100 + rnd() * 100) / 2 < hitP, crit = hit && rnd() * 100 < critP;
    let dmg = hit ? (A2 ? artDamage(s, A2) : s.dmg) * (crit ? 3 : 1) : 0;
    // guards: one known may take effect, or one may be sparked (the player's side only)
    let guard = null, gSpark = null;
    if (hit && dmg) {
      for (const g of foe.guards) { const G = GUARDS[g]; if ((G.physical && s.magic) || (G.magical && !s.magic)) continue; if (rnd() < G.chance) { guard = g; break; } }
      if (!guard && foe.side === 'player') {
        const can = Object.keys(GUARDS).filter((g) => !knew[tgt].has(g) && !(GUARDS[g].physical && s.magic) && !(GUARDS[g].magical && !s.magic));
        if (can.length && rnd() < sparkChance(foe, me)) { gSpark = can[Math.floor(rnd() * can.length)]; guard = gSpark; knew[tgt].add(gSpark); }
      }
      if (guard) { const G = GUARDS[guard]; dmg = G.dodge ? 0 : G.mult ? Math.floor(dmg * G.mult) : Math.max(0, dmg - G.minus); }
    }
    dmg = Math.min(hp[tgt], dmg);
    hp[tgt] = Math.max(0, hp[tgt] - dmg);
    // 不屈: a deadly blow may leave them standing on 1 HP (once a fight)
    let held = false;
    if (hp[tgt] === 0 && dmg && trait(who[tgt], 'resolve') && !who[tgt].heldOnce && rnd() < 0.2) { hp[tgt] = 1; held = true; }
    // 吸魂: half of the harm done comes back as life (吸收: 3 more); 魅惑: a hit may leave the foe unable to act
    const heal = dmg ? Math.min(max[w] - hp[w], (has(who[w], 'drain') ? Math.ceil(dmg / 2) : 0) + (trait(who[w], 'siphon') ? 3 : 0)) : 0;
    hp[w] += heal;
    const stun = hit && hp[tgt] > 0 && has(who[w], 'charm') && rnd() < 0.3;
    seq.push({ who: w, hit, crit, dmg: held ? dmg - 1 : dmg, left: hp[tgt], heal, self: hp[w], stun, held, art: use, spark, guard, gSpark, wt });
  }
  return seq;
}
// a staff's healing
export const healAmount = (u) => (ITEMS[(staffOf(u) || {}).id] || { heal: 0 }).heal + stat(u, 2) + (trait(u, 'mercy') ? 5 : 0);

// ---------- growing ----------
export function expFor(u, foe, dealt, killed) {
  if (u.side !== 'player') return 0;
  if (!dealt && !killed) return 1;
  let e = Math.max(1, Math.floor((31 + foe.lv - u.lv) / 3));
  if (killed) e += Math.max(0, (foe.lv - u.lv) * 3 + 20 + (foe.boss ? 40 : 0));
  return Math.min(100, e);
}
// levels gained without dice (a friend who joins late, a named foe met later): each stat grows by its growth rate on
// average, the fractions carried from one level to the next
export function growTo(u, lv) {
  const G = CLASSES[u.cls].grow, n = lv - u.lv;
  if (n <= 0) return;
  const add = G.map((g, i) => Math.floor((g * n + ((u.uid * 37 + i * 53) % 100)) / 100));
  add.forEach((v, i) => { u.stats[i] += v; });
  u.lv = lv; u.hp = (u.hp || 0) + add[0];
}
// a level gained: each stat may grow by one, by its growth rate; returns the gains
export function levelUp(u, rnd = Math.random) {
  const G = CLASSES[u.cls].grow, up = G.map((g) => (rnd() * 100 < g ? 1 : 0));
  if (!up.some((v) => v)) up[1 + Math.floor(rnd() * 7)] = 1;
  u.lv++; up.forEach((v, i) => { u.stats[i] += v; });
  u.hp = (u.hp || 0) + up[0];
  return up;
}
