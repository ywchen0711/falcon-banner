// Battle maps made from a kind and a seed, for the chapters that are not drawn by hand: the ground's letters and
// heights, where the party starts, where the goal is, and where each foe stands. Every map is checked so that the
// party can walk to its goal and every foe can walk to the party (else the next seed is tried).
//   kinds: field, river, fortress, mountain, canyon, cave, islands, city, graveyard
import { TERRAIN, CLASSES, PEOPLE } from './data.js';

const MW = 20, MH = 14;
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- the shapes ----------
function blank(ch) { return Array.from({ length: MH }, () => Array(MW).fill(ch)); }
function blob(g, R, ch, cx, cy, n, only = null) {
  let x = cx, y = cy;
  for (let i = 0; i < n; i++) { if (x >= 0 && y >= 0 && x < MW && y < MH && (!only || only.includes(g[y][x]))) g[y][x] = ch; x += Math.floor(R() * 3) - 1; y += Math.floor(R() * 3) - 1; x = Math.max(0, Math.min(MW - 1, x)); y = Math.max(0, Math.min(MH - 1, y)); }
}
function road(g, R, x0, x1, ch = ',', only = ['.', 'f', 'm', 's', 'g']) {
  let x = x0;
  for (let y = MH - 1; y >= 0; y--) {
    if (only.includes(g[y][x])) g[y][x] = ch;
    if (R() < 0.45) { const nx = x + Math.sign(x1 - x || (R() < 0.5 ? -1 : 1)); if (nx >= 1 && nx < MW - 1) { x = nx; if (only.includes(g[y][x])) g[y][x] = ch; } }
  }
}
function hill(h, g, R, cx, cy, w, hh, lv) {
  for (let y = cy; y < cy + hh; y++) for (let x = cx; x < cx + w; x++) if (x >= 0 && y >= 0 && x < MW && y < MH) h[y][x] = Math.max(h[y][x], lv);
  // a gentler rim so it can be climbed from at least two sides
  if (lv >= 2) for (let y = cy - 1; y <= cy + hh; y++) for (let x = cx - 1; x <= cx + w; x++) if (x >= 0 && y >= 0 && x < MW && y < MH && h[y][x] < lv - 1 && (y === cy + hh || R() < 0.5)) h[y][x] = lv - 1;
}

const KINDS = {
  field(R) {
    const g = blank('.'), h = blank(0);
    for (let i = 0; i < 6; i++) blob(g, R, 'f', Math.floor(R() * MW), Math.floor(R() * (MH - 3)), 8 + Math.floor(R() * 10));
    for (let i = 0; i < 2; i++) blob(g, R, 'm', Math.floor(R() * MW), Math.floor(R() * (MH - 4)), 4);
    road(g, R, 10, 6 + Math.floor(R() * 8));
    for (let i = 0; i < 3; i++) hill(h, g, R, Math.floor(R() * (MW - 4)), 1 + Math.floor(R() * 7), 2 + Math.floor(R() * 3), 2, 1 + Math.floor(R() * 2));
    return { g, h };
  },
  river(R) {
    const { g, h } = KINDS.field(R), ry = 5 + Math.floor(R() * 3);
    for (let x = 0; x < MW; x++) { g[ry][x] = 'w'; g[ry + 1][x] = 'w'; h[ry][x] = h[ry + 1][x] = 0; if (R() < 0.3 && ry + 2 < MH - 3) { g[ry + 2][x] = 'w'; h[ry + 2][x] = 0; } }
    const n = 2 + Math.floor(R() * 2);
    for (let i = 0; i < n; i++) { const bx = 2 + Math.floor((i + 0.3 + R() * 0.4) * (MW - 4) / n); for (let y = ry; y < ry + 3; y++) if (g[y][bx] === 'w') g[y][bx] = 'b'; }
    for (let y = ry - 1; y <= ry + 3; y++) for (let x = 0; x < MW; x++) if (y >= 0 && y < MH) h[y][x] = Math.min(h[y][x], 1);
    return { g, h };
  },
  fortress(R) {
    const { g, h } = KINDS.field(R), fx = 4 + Math.floor(R() * 3), fw = MW - fx * 2;
    for (let y = 0; y <= 5; y++) for (let x = fx; x < fx + fw; x++) { const edge = y === 5 || x === fx || x === fx + fw - 1; g[y][x] = edge ? '#' : 'k'; h[y][x] = 1; }
    const gate = Math.floor(MW / 2); g[5][gate] = 'k'; g[5][gate - 1] = 'k'; h[6][gate] = h[6][gate - 1] = Math.max(0, h[6][gate]);
    for (let x = fx + 2; x < fx + fw - 2; x += 3) { g[2][x] = 'p'; }
    g[0][gate] = 'T'; g[0][gate - 1] = 'k';
    return { g, h };
  },
  mountain(R) {
    const g = blank('.'), h = blank(0);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) h[y][x] = y <= 4 ? 3 : y <= 9 ? 2 : 0;
    for (let x = 0; x < MW; x++) h[10][x] = 0;
    // ramps up from the foot: a step of height one at a few columns
    const ramps = [1 + Math.floor(R() * 4), 8 + Math.floor(R() * 4), MW - 2 - Math.floor(R() * 4)];
    for (const x of ramps) { h[10][x] = 1; g[10][x] = ','; g[11][x] = ','; }
    for (let i = 0; i < 7; i++) blob(g, R, R() < 0.5 ? 'f' : 'm', Math.floor(R() * MW), Math.floor(R() * 10), 6);
    road(g, R, ramps[1], 10);
    return { g, h };
  },
  canyon(R) {
    const g = blank('s'), h = blank(0), lava = R() < 0.6 ? 'l' : 'v';
    for (let i = 0; i < 6; i++) blob(g, R, 'm', Math.floor(R() * MW), Math.floor(R() * MH), 5);
    // a crack across the canyon, with three crossings
    let x = Math.floor(R() * 6);
    for (let y = 1; y < MH - 3; y++) { g[y][x] = lava; g[y][x + 1] = lava; x = Math.max(0, Math.min(MW - 3, x + (R() < 0.6 ? 1 : 0))); }
    for (let y = 2; y < MH - 3; y += 4) for (let xx = 0; xx < MW; xx++) if (g[y][xx] === lava) g[y][xx] = 's';
    hill(h, g, R, MW - 7, 0, 6, 4, 2); hill(h, g, R, 0, 0, 5, 3, 1);
    return { g, h };
  },
  cave(R) {
    const g = blank('#'), h = blank(0);
    // rooms joined by tunnels dug by wandering
    const rooms = [[9, MH - 3]];
    for (let i = 0; i < 6; i++) rooms.push([2 + Math.floor(R() * (MW - 4)), 1 + Math.floor(R() * (MH - 4))]);
    rooms.push([10, 1]);
    for (const [cx, cy] of rooms) for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 2; x <= cx + 2; x++) if (x >= 0 && y >= 0 && x < MW && y < MH) g[y][x] = '.';
    for (let i = 1; i < rooms.length; i++) {
      let [x, y] = rooms[i - 1]; const [tx, ty] = rooms[i];
      while (x !== tx || y !== ty) { if (R() < 0.5 && x !== tx) x += Math.sign(tx - x); else if (y !== ty) y += Math.sign(ty - y); else x += Math.sign(tx - x); g[y][x] = '.'; if (x + 1 < MW && R() < 0.6) g[y][x + 1] = '.'; }
    }
    for (let i = 0; i < 4; i++) blob(g, R, 'm', Math.floor(R() * MW), Math.floor(R() * MH), 3, ['.']);
    if (R() < 0.5) for (let i = 0; i < 2; i++) blob(g, R, 'w', Math.floor(R() * MW), Math.floor(R() * (MH - 4)), 4, ['.']);
    for (let x = 6; x < 14; x++) for (let y = MH - 2; y < MH; y++) g[y][x] = '.';
    return { g, h };
  },
  islands(R) {
    const g = blank('v'), h = blank(0);
    const isl = [];
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
      const x0 = 1 + col * 6 + Math.floor(R() * 2), y0 = row * 5 + (row === 2 ? 0 : 0), w = 4 + Math.floor(R() * 2), hh = row === 2 ? 3 : 3;
      for (let y = y0; y < Math.min(MH, y0 + hh); y++) for (let x = x0; x < Math.min(MW, x0 + w); x++) { g[y][x] = 'c'; h[y][x] = 2 - row; }
      isl.push([x0, y0, w, hh, 2 - row]);
    }
    // bridges between neighbours (same height or one apart)
    for (let i = 0; i < isl.length; i++) {
      const [x0, y0, w, hh] = isl[i];
      if (i % 3 < 2) { const [x1] = isl[i + 1], by = y0 + 1; for (let x = x0 + w; x < x1; x++) { g[by][x] = 'b'; h[by][x] = isl[i][4]; } }
      if (i < 6) { const [, y1] = isl[i + 3], bx = x0 + 1 + Math.floor(R() * (w - 2)); for (let y = y0 + hh; y < y1; y++) { g[y][bx] = 'b'; h[y][bx] = isl[i + 3][4]; } }
    }
    for (let x = 6; x < 14; x++) { g[MH - 1][x] = 'k'; h[MH - 1][x] = 0; }
    return { g, h };
  },
  city(R) {
    const g = blank(','), h = blank(0);
    for (let by = 1; by < MH - 3; by += 4) for (let bx = 1; bx < MW - 1; bx += 5) {
      if (R() < 0.25) { for (let y = by; y < by + 2; y++) for (let x = bx; x < bx + 3; x++) g[y][x] = 'f'; continue; }
      for (let y = by; y < by + 2; y++) for (let x = bx; x < bx + 3; x++) g[y][x] = '#';
    }
    for (let y = 0; y < 3; y++) for (let x = 6; x < 14; x++) { g[y][x] = 'k'; h[y][x] = 1; }
    g[0][10] = 'T'; for (const x of [6, 13]) g[1][x] = 'p';
    return { g, h };
  },
  graveyard(R) {
    const g = blank('.'), h = blank(0);
    for (let i = 0; i < 26; i++) { const x = Math.floor(R() * MW), y = Math.floor(R() * (MH - 3)); g[y][x] = 'g'; }
    for (let i = 0; i < 3; i++) blob(g, R, 'w', Math.floor(R() * MW), 2 + Math.floor(R() * 7), 5, ['.', 'g']);
    for (let y = 0; y <= 2; y++) for (let x = 7; x < 13; x++) { g[y][x] = y === 2 && (x === 7 || x === 12) ? '#' : 'k'; h[y][x] = 1; }
    g[0][10] = 'F'; g[0][9] = 'F';
    road(g, R, 10, 10, ',', ['.', 'g']);
    return { g, h };
  },
};

// ---------- checking and placing ----------
const isWalk = (g, x, y) => TERRAIN[g[y][x]].cost !== Infinity;
function walkFrom(g, h, starts) {
  const seen = new Set(starts.map(([x, y]) => x + ',' + y)), q = starts.slice();
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || seen.has(k) || !isWalk(g, nx, ny) || Math.abs(h[ny][nx] - h[y][x]) >= 2) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
// spec: { kind, seed, goal: boss|seize|escape|rout|survive, foes: [[cls, count, lv, ai?]], boss: [cls or id, lv, extra?], slots }
export function makeMap(spec) {
  for (let tries = 0; tries < 60; tries++) {
    const R = rng(spec.seed * 31 + tries * 7919 + 1), { g, h } = KINDS[spec.kind](R);
    // where the party starts: the walkable squares nearest the middle of the bottom edge
    const near = [];
    for (let y = MH - 1; y >= MH - 4; y--) for (let x = 0; x < MW; x++) if (isWalk(g, x, y)) near.push([x, y, Math.abs(x - 9.5) + (MH - 1 - y) * 1.5]);
    near.sort((a, b) => a[2] - b[2]);
    const slots = near.slice(0, spec.slots || 12).map(([x, y]) => [x, y]);
    if (slots.length < (spec.slots || 12)) continue;
    // the goal: a throne, a fort or the way out at the top
    let goal = null;
    if (spec.goal === 'escape') { for (let x = 8; x <= 11; x++) { g[0][x] = 'X'; if (h[1][x] - h[0][x] >= 2 || h[0][x] - h[1][x] >= 2) h[0][x] = h[1][x]; } goal = [9, 0]; }
    else if (spec.goal === 'boss' || spec.goal === 'seize') {
      // a throne first, then a fort, then any square near the middle of the top
      const rank = (x, y) => ({ T: 0, F: 1 }[g[y][x]] ?? 2) * 100 + y * 10 + Math.abs(x - 9.5);
      let best = null;
      for (let y = 0; y < 4; y++) for (let x = 3; x < MW - 3; x++) if (isWalk(g, x, y) && (!best || rank(x, y) < rank(...best))) best = [x, y];
      if (!best) continue;
      goal = best;
      if (spec.goal === 'seize' && g[goal[1]][goal[0]] !== 'T') g[goal[1]][goal[0]] = 'T';
    }
    const reach = walkFrom(g, h, slots);
    if (goal && ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has((goal[0] + dx) + ',' + (goal[1] + dy)))) continue;
    // the foes: walkers on squares the party can reach, fliers anywhere they can hover, none close to the start
    const taken = new Set(slots.map(([x, y]) => x + ',' + y)); if (goal) taken.add(goal[0] + ',' + goal[1]);
    const far = (x, y) => Math.min(...slots.map(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y)));
    const enemies = [];
    let ok = true;
    for (const [cls, count, lv, ai] of spec.foes) {
      const C = CLASSES[cls] || CLASSES[PEOPLE[cls].cls], fly = (C.skills || []).includes('fly') || ((PEOPLE[cls] || {}).skills || []).includes('fly');
      const spots = [];
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const k = x + ',' + y, t = TERRAIN[g[y][x]];
        if (taken.has(k) || far(x, y) < 5) continue;
        if (fly ? (t.cost === Infinity && !t.fly) : !reach.has(k)) continue;
        spots.push([x, y]);
      }
      if (spots.length < count) { ok = false; break; }
      for (let i = 0; i < count; i++) {
        const j = Math.floor(R() * spots.length), [x, y] = spots.splice(j, 1)[0];
        taken.add(x + ',' + y);
        enemies.push([cls, x, y, lv, ai || (far(x, y) > 11 ? 'wait' : 'charge')]);
      }
    }
    if (!ok) continue;
    if (spec.boss && goal) enemies.push([spec.boss[0], goal[0], goal[1], spec.boss[1], 'stay', spec.boss[2]]);
    else if (spec.boss) { const [x, y] = [9, 1]; if (!isWalk(g, x, y)) continue; enemies.push([spec.boss[0], x, y, spec.boss[1], 'stay', spec.boss[2]]); }
    return { map: g.map((r) => r.join('')), hm: h.map((r) => r.join('')), slots, enemies, goal };
  }
  throw new Error('no map for ' + JSON.stringify(spec));
}
// waves for a chapter to be held: foes coming in from the top and the sides each turn
export function waves(map, turns, foes, every = 1) {
  const out = [], edge = [];
  for (let x = 0; x < MW; x++) if (TERRAIN[map[0][x]].cost !== Infinity) edge.push([x, 0]);
  for (let y = 0; y < MH - 5; y++) for (const x of [0, MW - 1]) if (TERRAIN[map[y][x]].cost !== Infinity) edge.push([x, y]);
  for (let t = 2; t <= turns; t += every) {
    const units = [];
    for (let i = 0; i < 2 + (t > turns / 2 ? 1 : 0); i++) { const [cls, , lv] = foes[(t + i) % foes.length], [x, y] = edge[(t * 7 + i * 5) % edge.length]; units.push([cls, x, y, lv, 'charge']); }
    out.push({ turn: t, units });
  }
  return out;
}
