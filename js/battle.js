// A battle on the map: the ground, the soldiers, the cursor and the turns. Fights happen right where the soldiers
// stand: the attacker turns to the foe and swings, shoots or casts with the LPC animation of the weapon in hand.
import { ctx, W, H, T, text, textW, windowBox, bar, canvas, HAND_D } from './gfx.js';
import { input } from './input.js';
import { frame, wait, clock, view, pushLayer } from './core.js';
import { sfx, playMusic } from './audio.js';
import { renderGround, prop, house } from './tiles.js';
import { atlas } from './assets.js';
import { TERRAIN, ITEMS, CLASSES, STAT_NAMES } from './data.js';
import { makeUnit, refreshLook, weaponOf, reach, pathTo, threat, terrain, tileAt, dist, inRange, forecast, resolve, foeOf, stat, maxHp, mov, expFor, levelUp, canWield, equipWeapon } from './rules.js';
import { drawDoll, DIRS, FRAMES, portrait } from './doll.js';
import { talk, menu, banner, notice, faceOf } from './ui.js';
import { equipScreen, statusScreen } from './equip.js';

const VW = Math.floor(W / T), VH = Math.floor(H / T);
const key = (x, y) => x + ',' + y;
let B = null;

// ---------- setting up ----------
export function setupBattle(ch) {
  const map = ch.map, MW = map[0].length, MH = map.length;
  for (const r of map) if (r.length !== MW) throw new Error('ragged map row ' + r);
  B = { ch, map, MW, MH, units: [], turn: 1, phase: 'player', cam: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, move: null, atk: null, path: null, fx: [], pops: [], visited: new Set(), shake: 0, flash: 0, supply: ch.supply.map((id) => ({ id, uses: ITEMS[id].uses })), over: false };
  for (const [id, x, y] of ch.players) B.units.push(makeUnit(id, 'player', x, y));
  for (const [id, x, y, lv, ai] of ch.enemies) B.units.push(makeUnit(id, 'enemy', x, y, lv, ai));
  for (const u of B.units) { refreshLook(u); u.px = u.x; u.py = u.y; }
  B.ground = drawGround(ch);
  const k = B.units.find((u) => u.id === 'kael');
  B.cur = { x: k.x, y: k.y }; centerOn(k.x, k.y, true);
  view.scene = drawBattle;
  return B;
}
export const battle = () => B;

function drawGround(ch) {
  const legend = { '.': 'grass', H: 'grass', f: 'grass', ',': 'dirt', V: 'dirt', w: 'water', b: 'water', F: 'floor:stone', '#': 'wall:stone' };
  const c = renderGround(ch.map, legend, ['dirt', 'water', 'floor:stone', 'wall:stone'], 'grass');
  const g = c.x, A = atlas('terrain');
  // forests: a thicket of bushes on each square, and a few saplings
  for (let y = 0; y < ch.map.length; y++) for (let x = 0; x < ch.map[0].length; x++) {
    if (ch.map[y][x] !== 'f') continue;
    const v = (x * 7 + y * 13) % 4;
    g.drawImage(A, (8 + v) * T, 17 * T, T, T, x * T, y * T, T, T);
  }
  // the bridges: planks across the river, one row of the arched bridge per square
  for (let y = 0; y < ch.map.length; y++) for (let x = 0; x < ch.map[0].length; x++) if (ch.map[y][x] === 'b') {
    g.fillStyle = '#5a3a1e'; g.fillRect(x * T, y * T + 2, T, T - 4);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#a0703a' : '#8a5e30'; g.fillRect(x * T + i * 8 + 1, y * T + 4, 6, T - 8); }
    g.fillStyle = '#3a2412'; g.fillRect(x * T, y * T + 2, T, 2); g.fillRect(x * T, y * T + T - 4, T, 2);
  }
  return c;
}

// ---------- camera ----------
function centerOn(x, y, now = false) {
  const tx = Math.max(0, Math.min(B.MW - VW, x - Math.floor(VW / 2))) * T, ty = Math.max(0, Math.min(B.MH - VH, y - Math.floor(VH / 2))) * T;
  B.camT = { x: tx, y: ty };
  if (now) B.cam = { x: tx, y: ty };
}
// keep the cursor two squares inside the edge of the view
function follow(x, y) {
  const cx = B.camT ? B.camT.x / T : 0, cy = B.camT ? B.camT.y / T : 0;
  let nx = cx, ny = cy;
  if (x < cx + 2) nx = x - 2; if (x > cx + VW - 3) nx = x - VW + 3;
  if (y < cy + 2) ny = y - 2; if (y > cy + VH - 3) ny = y - VH + 3;
  nx = Math.max(0, Math.min(B.MW - VW, nx)); ny = Math.max(0, Math.min(B.MH - VH, ny));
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
function drawBattle() {
  stepCamera();
  const ox = -Math.round(B.cam.x) + (B.shake ? Math.round((Math.random() - 0.5) * B.shake) : 0), oy = -Math.round(B.cam.y);
  if (B.shake) B.shake = Math.max(0, B.shake - clock.dt * 40);
  ctx.save(); ctx.translate(ox, oy);
  ctx.drawImage(B.ground, 0, 0);
  // the squares in reach
  const pulse = 0.5 + Math.sin(clock.t * 4) * 0.12;
  const paint = (set, col) => { if (!set) return; ctx.fillStyle = col; for (const k of set) { const [x, y] = k.split(',').map(Number); if (x < 0 || y < 0 || x >= B.MW || y >= B.MH) continue; ctx.fillRect(x * T + 1, y * T + 1, T - 2, T - 2); } };
  paint(B.atk, `rgba(230,60,50,${0.38 * pulse + 0.1})`);
  paint(B.move, `rgba(60,120,250,${0.4 * pulse + 0.12})`);
  paint(B.mark, `rgba(255,230,90,${0.45 * pulse})`);
  if (B.path && B.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,150,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    B.path.forEach(([x, y], i) => (i ? ctx.lineTo(x * T + 16, y * T + 16) : ctx.moveTo(x * T + 16, y * T + 16))); ctx.stroke();
  }
  // houses and soldiers, top to bottom
  const things = [];
  for (const h of B.ch.houses) things.push({ y: h.y + 5.5, draw: () => ctx.drawImage(house(h.w), h.x * T, h.y * T) });
  for (const u of alive()) things.push({ y: u.py, draw: () => drawUnit(u) });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.draw();
  for (const f of B.fx) f.draw();
  B.fx = B.fx.filter((f) => !f.done);
  for (const p of B.pops) {
    p.t += clock.dt; const k = Math.min(1, p.t / 0.3);
    ctx.save(); ctx.translate(p.x, p.y - 24 - k * 10); if (p.big) ctx.scale(1.5, 1.5); text(p.s, 0, 0, p.col, { align: 'center', shadow: '#000' }); ctx.restore();
  }
  B.pops = B.pops.filter((p) => p.t < 1.1);
  // the cursor
  if (B.showCur) {
    const c = B.cur, b = Math.round(Math.sin(clock.t * 6) * 1.5);
    ctx.strokeStyle = '#fff4b0'; ctx.lineWidth = 2;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x0 = c.x * T + (sx ? T - 1 + b : 1 - b), y0 = c.y * T + (sy ? T - 1 + b : 1 - b), dx = sx ? -8 : 8, dy = sy ? -8 : 8;
      ctx.beginPath(); ctx.moveTo(x0 + dx, y0); ctx.lineTo(x0, y0); ctx.lineTo(x0, y0 + dy); ctx.stroke();
    }
  }
  ctx.restore();
  if (B.flash) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, B.flash)})`; ctx.fillRect(0, 0, W, H); B.flash = Math.max(0, B.flash - clock.dt * 4); }
  if (B.showCur && !B.busy) hud();
}
const RING = { player: '#4a8cff', enemy: '#ff4a4a', ally: '#5ad870' };
function drawUnit(u) {
  const x = u.px * T + 16 + (u.ox || 0), y = u.py * T + 29 + (u.oy || 0);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y - 1, 10, 4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.acted && u.side === 'player' ? '#707070' : RING[u.side]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y - 1, 11, 4.5, 0, 0, 7); ctx.stroke();
  // standing: the first walk frame; walking or picked: the walk cycle
  const A = u.anim;
  let an = 'walk', fr = 0;
  if (A) { an = A.name; fr = Math.min(FRAMES[an] - 1, Math.floor(A.t * A.fps)); }
  else if (u.moving || u === B.sel) fr = 1 + Math.floor(clock.t * 9) % 8;
  drawDoll(ctx, u.doll, an, an === 'hurt' ? 0 : u.dir, fr, x, y, { grey: u.acted && u.side === 'player' && B.phase === 'player', alpha: u.fade ?? 1, flash: u.flash || 0 });
  if (u.flash) u.flash = Math.max(0, u.flash - clock.dt * 5);
  if (u.boss) text('♛', x + 8, y - 50, '#ffd040', { shadow: '#000' });
}

// the panels: who is under the cursor, and the ground
function hud() {
  const c = B.cur, u = unitAt(c.x, c.y), right = c.x - B.cam.x / T < VW / 2;
  // (on the right it sits below the music button)
  const px = right ? W - 132 : 4, py = right ? 28 : 4;
  if (u) {
    windowBox(px, py, 128, 48);
    const f = portrait(u.doll, 32); ctx.drawImage(f, px + 8, py + 8);
    text(u.name, px + 46, py + 6, u.side === 'enemy' ? '#ffa0a0' : '#c8dcff');
    text('HP ' + u.hp + '/' + maxHp(u), px + 46, py + 22);
    bar(px + 46, py + 38, 72, u.hp, maxHp(u));
  }
  const t = terrain(B.map, c.x, c.y);
  windowBox(px, H - 46, 76, 42);
  text(t.name, px + 38, H - 40, '#ffe8a8', { align: 'center' });
  text('防' + t.def + ' 避' + t.avo, px + 38, H - 24, '#f0f0f0', { align: 'center' });
  if (B.turnTag) { windowBox(right ? 4 : W - 92, H - 26, 88, 22); text('第 ' + B.turn + ' 回合', right ? 48 : W - 48, H - 21, '#f0f0f0', { align: 'center' }); }
}
const unitAt = (x, y) => alive().find((u) => u.x === x && u.y === y);

// ---------- motion ----------
async function walk(u, path) {
  u.moving = true; centerOnUnit(u);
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
async function play(u, name, fps = 12) {
  u.anim = { name, t: 0, fps };
  const n = FRAMES[name];
  while (u.anim.t * fps < n) { u.anim.t += clock.dt; await frame(); }
  u.anim = null;
}
const pop = (u, s, col = '#ffffff', big = false) => B.pops.push({ x: u.px * T + 16, y: u.py * T, s, col, big, t: 0 });

// a projectile from one to the other: an arrow or a ball of fire
async function shot(a, d, kind) {
  const x0 = a.px * T + 16, y0 = a.py * T + 6, x1 = d.px * T + 16, y1 = d.py * T + 6, len = Math.hypot(x1 - x0, y1 - y0), dur = Math.max(0.15, len / (kind === 'arrow' ? 420 : 260));
  let t = 0;
  const fx = { draw() {
    const k = Math.min(1, t / dur), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * (kind === 'arrow' ? len * 0.12 : 6);
    if (kind === 'arrow') {
      const ang = Math.atan2(y1 - y0 - Math.cos(k * Math.PI) * len * 0.12 * Math.PI, x1 - x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = '#e8d8b0'; ctx.fillRect(-9, -1, 16, 2); ctx.fillStyle = '#c0c8d8'; ctx.fillRect(7, -2, 4, 4); ctx.fillStyle = '#d04040'; ctx.fillRect(-11, -2, 3, 4); ctx.restore();
    } else {
      for (let i = 0; i < 5; i++) { const q = Math.max(0, k - i * 0.05); const xx = x0 + (x1 - x0) * q, yy = y0 + (y1 - y0) * q - Math.sin(q * Math.PI) * 6; ctx.fillStyle = `rgba(255,${160 - i * 25},40,${0.9 - i * 0.16})`; ctx.beginPath(); ctx.arc(xx, yy, 7 - i, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
    }
  } };
  B.fx.push(fx);
  while (t < dur) { t += clock.dt; await frame(); }
  fx.done = true;
}
// sparks where a blow lands
function burst(d, col, n = 10, fire = false) {
  const x = d.px * T + 16, y = d.py * T + 8, parts = Array.from({ length: n }, () => ({ a: Math.random() * 7, v: 40 + Math.random() * 90, s: 1 + Math.random() * 2 }));
  let t = 0;
  const fx = { draw() {
    t += clock.dt; if (t > 0.4) { fx.done = true; return; }
    for (const p of parts) { ctx.fillStyle = fire ? `rgba(255,${120 + Math.random() * 100},40,${1 - t / 0.4})` : col; ctx.fillRect(x + Math.cos(p.a) * p.v * t, y + Math.sin(p.a) * p.v * t, p.s + 1, p.s + 1); }
    if (fire) { ctx.fillStyle = `rgba(255,140,40,${0.5 * (1 - t / 0.4)})`; ctx.beginPath(); ctx.arc(x, y, 6 + t * 50, 0, 7); ctx.fill(); }
  } };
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
export async function fight(a, d) {
  B.busy = true;
  const from = { x: a.x, y: a.y }, seq = resolve(a, d, B.map, from);
  face(a, d); face(d, a);
  a.hpShown = a.hp; d.hpShown = d.hp;
  const off = fightHud(a, d);
  centerOnUnit(d); await wait(0.25);
  const dealt = { a: false, d: false };
  for (const s of seq) {
    const att = s.who === 'a' ? a : d, def = s.who === 'a' ? d : a, w = weaponOf(att);
    if (s.crit) { B.flash = 0.6; sfx('special'); pop(att, '必殺！', '#ffd040', true); await wait(0.3); }
    // the swing; the blow lands on its middle frame (an arrow or fireball flies first)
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
        if (anim === 'shoot') { sfx('slash'); await shot(att, def, 'arrow'); }
        if (anim === 'spellcast') { sfx('fire'); await shot(att, def, 'fire'); }
        if (s.hit) {
          def.hp = s.left; def.flash = 1; B.shake = s.crit ? 10 : 4; sfx(s.crit ? 'crit' : 'hit');
          burst(def, '#fff8d0', s.crit ? 18 : 10, anim === 'spellcast');
          pop(def, String(s.dmg), s.dmg ? '#ffffff' : '#a0a0a0', s.crit);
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
    if (def.hp <= 0) { await die(def); break; }
  }
  await wait(0.3);
  off();
  // experience for whoever of the player's side took part and lived
  for (const [u, o, w] of [[a, d, 'a'], [d, a, 'd']]) {
    if (u.dead || u.side !== 'player') continue;
    await gainExp(u, expFor(u, o, dealt[w], o.dead));
  }
  B.busy = false;
}
async function die(u) {
  sfx('die');
  if (u.boss && B.ch.bossDeath) await talk(B.ch.bossDeath, B.units);
  if (u.id === 'kael') await talk([['kael', '可惡……我……還不能……倒在這裡……']], B.units);
  u.anim = { name: 'hurt', t: 0, fps: 10 };
  while (u.anim.t * 10 < FRAMES.hurt) { u.anim.t += clock.dt; await frame(); }
  u.anim = { name: 'hurt', t: 0.55, fps: 10 };
  for (let k = 1; k > 0; k -= clock.dt * 2) { u.fade = k; await frame(); }
  u.dead = true; u.fade = 1; u.anim = null;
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
function clearMarks() { B.move = B.atk = B.mark = B.path = null; B.sel = null; }

async function playerPhase() {
  B.phase = 'player'; B.showCur = true; B.turnTag = true;
  for (const u of players()) u.acted = false;
  // the cursor back on the leader
  const lead = players().find((u) => u.id === 'kael') || players()[0];
  if (lead) { B.cur = { x: lead.x, y: lead.y }; follow(lead.x, lead.y); }
  playMusic('battle');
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
  for (const [d, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
    if (input.repeat(d)) {
      const nx = Math.max(0, Math.min(B.MW - 1, B.cur.x + dx)), ny = Math.max(0, Math.min(B.MH - 1, B.cur.y + dy));
      if (nx !== B.cur.x || ny !== B.cur.y) { B.cur.x = nx; B.cur.y = ny; sfx('cursor'); follow(nx, ny); }
    }
  }
}
async function mapMenu() {
  const i = await menu([{ label: '部隊一覽' }, { label: '作戰目標' }, { label: '結束回合' }], W - 120, 40);
  if (i === 0) { await unitList(); return null; }
  if (i === 1) { await notice([B.ch.title, '目標：' + B.ch.goal, '敗北條件：凱爾陣亡', '第 ' + B.turn + ' 回合']); return null; }
  if (i === 2) { for (const u of players()) u.acted = true; return 'end'; }
  return null;
}
async function unitList() {
  const list = players();
  const i = await menu(list.map((u) => ({ label: u.name + '　' + CLASSES[u.cls].name, right: 'HP ' + u.hp + '/' + maxHp(u), disabled: false, color: u.acted ? '#909090' : '#f8f8f8' })), 40, 40, { w: 240, title: '部隊一覽' });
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
        const r = await actions(u, start);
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
async function actions(u, start) {
  for (;;) {
    const foes = targetsFor(u), talkTo = alive().filter((o) => dist(o, u) === 1 && B.ch.talks[u.id + '>' + o.id] && !o.talked);
    const v = B.ch.villages[key(u.x, u.y)] && !B.visited.has(key(u.x, u.y)) && u.side === 'player';
    const opts = [];
    if (foes.length) opts.push({ label: '攻擊', id: 'attack' });
    if (talkTo.length) opts.push({ label: '對話', id: 'talk' });
    if (v) opts.push({ label: '拜訪', id: 'visit' });
    opts.push({ label: '物品', id: 'items' }, { label: '裝備', id: 'gear' }, { label: '待命', id: 'wait' });
    const sx = (u.px * T - B.cam.x) < W / 2 ? W - 100 : 20;
    const i = await menu(opts, sx, 84);
    if (i < 0) return 'back';
    const id = opts[i].id;
    if (id === 'wait') return 'done';
    if (id === 'attack') { const r = await chooseTarget(u, foes); if (r) return 'done'; continue; }
    if (id === 'talk') {
      const o = talkTo[0];
      face(u, o); face(o, u);
      await talk(B.ch.talks[u.id + '>' + o.id], B.units);
      o.talked = true; o.side = 'player'; o.ai = null; o.acted = false; sfx('buff'); pop(o, '加入！', '#80ff90', true);
      await wait(0.6);
      return 'done';
    }
    if (id === 'visit') {
      const V = B.ch.villages[key(u.x, u.y)];
      await talk(V.say, B.units);
      B.visited.add(key(u.x, u.y));
      for (const it of V.items) {
        sfx('chest');
        const where = u.items.length < 5 ? u.items : B.supply;
        where.push({ id: it, uses: ITEMS[it].uses });
        await notice([ITEMS[it].name + '　入手！', where === u.items ? u.name + '收下了。' : '送到了輸送隊。']);
      }
      return 'done';
    }
    if (id === 'items') { const r = await itemMenu(u); if (r === 'used') return 'done'; continue; }
    if (id === 'gear') { await equipScreen([u], B, 0); continue; }
  }
}
async function itemMenu(u) {
  for (;;) {
    const i = await menu(u.items.map((it) => ({ label: ITEMS[it.id].name, right: it.uses != null ? it.uses + '' : canWield(u, it.id) && weaponOf(u) === ITEMS[it.id] && u.items.indexOf(it) === u.items.findIndex((x) => canWield(u, x.id)) ? '裝備中' : '' })), 40, 50, { w: 180, title: '物品' });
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
      const before = u.hp; u.hp = Math.min(maxHp(u), u.hp + I.heal); sfx('heal'); pop(u, '+' + (u.hp - before), '#80ff90', true);
      it.uses--; if (it.uses <= 0) u.items.splice(i, 1);
      await wait(0.7); return 'used';
    }
    if (opts[j].id === 'drop') { u.items.splice(i, 1); refreshLook(u); }
  }
}

// picking whom to strike, with the numbers of the exchange shown before it is sure
async function chooseTarget(u, foes) {
  // the weapons that can reach any of them; the one in hand first
  let k = 0;
  const marks = () => { B.mark = new Set(foes.map((f) => key(f.x, f.y))); };
  marks();
  let off = null;
  const show = () => {
    if (off) off();
    const d = foes[k]; B.cur.x = d.x; B.cur.y = d.y; follow(d.x, d.y);
    off = forecastWindow(u, d);
  };
  // a weapon that reaches them goes in hand
  const ensureWeapon = (d) => { if (!inRange(weaponOf(u), u, d)) { const i = u.items.findIndex((it) => canWield(u, it.id) && inRange(ITEMS[it.id], u, d)); if (i >= 0) equipWeapon(u, i); } };
  ensureWeapon(foes[0]); show();
  await frame();
  for (;;) {
    if (input.repeat('right') || input.repeat('down')) { k = (k + 1) % foes.length; ensureWeapon(foes[k]); sfx('cursor'); show(); }
    if (input.repeat('left') || input.repeat('up')) { k = (k + foes.length - 1) % foes.length; ensureWeapon(foes[k]); sfx('cursor'); show(); }
    if (input.pressed('b')) { sfx('cancel'); off(); B.mark = null; B.cur.x = u.x; B.cur.y = u.y; return false; }
    if (input.pressed('a')) {
      sfx('ok'); off(); B.mark = null; B.showCur = false;
      const d = foes[k];
      if (d.boss && B.ch.bossTalk && B.ch.bossTalk[d.id] && !d.spoke) { d.spoke = true; await talk(B.ch.bossTalk[d.id], B.units); }
      await fight(u, d);
      B.showCur = true;
      return true;
    }
    await frame();
  }
}
function forecastWindow(a, d) {
  const { A, D } = forecast(a, d, B.map, a);
  return pushLayer(() => {
    const x = (a.px * T - B.cam.x) < W / 2 ? W - 172 : 8, y = 40, w = 164;
    windowBox(x, y, w, 132);
    text(a.name, x + 40, y + 8, '#c8dcff', { align: 'center' }); text(d.name, x + w - 40, y + 8, '#ffa0a0', { align: 'center' });
    const wa = weaponOf(a), wd = weaponOf(d);
    text(wa ? wa.name : '-', x + 40, y + 24, '#e0e0c0', { align: 'center' }); text(wd ? wd.name : '-', x + w - 40, y + 24, '#e0e0c0', { align: 'center' });
    const rows = [['HP', a.hp, d.hp], ['威力', A ? A.dmg + (A.twice ? ' ×2' : '') : '-', D ? D.dmg + (D.twice ? ' ×2' : '') : '-'], ['命中', A ? A.hit : '-', D ? D.hit : '-'], ['必殺', A ? A.crit : '-', D ? D.crit : '-']];
    rows.forEach(([n, l, r], i) => { const yy = y + 46 + i * 18; text(String(l), x + 40, yy, '#fff', { align: 'center' }); text(n, x + w / 2, yy, '#ffe8a8', { align: 'center' }); text(String(r), x + w - 40, yy, '#fff', { align: 'center' }); });
    if (A && A.tri) text(A.tri > 0 ? '▲ 武器相剋有利' : '▼ 武器相剋不利', x + w / 2, y + 116, A.tri > 0 ? '#80ff90' : '#ff9080', { align: 'center' });
  });
}

// ---------- the enemy's turn ----------
async function enemyPhase() {
  B.phase = 'enemy'; B.showCur = false; B.turnTag = false;
  playMusic('danger');
  await banner('敵軍回合', '#ff6a5a');
  const list = enemies().slice().sort((a, b) => nearest(a) - nearest(b));
  for (const e of list) {
    if (e.dead || B.over || e.side !== 'enemy') continue;
    await enemyAct(e);
    await checkEnd();
  }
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
  // the best blow it can strike from any square it can reach
  let best = null;
  for (const n of R.values()) {
    if (n.taken && !(n.x === e.x && n.y === e.y)) continue;
    for (const p of players()) {
      if (!inRange(w, n, p)) continue;
      const { A, D } = forecast(e, p, B.map, n);
      if (!A) continue;
      const dmg = A.dmg * (A.twice ? 2 : 1), kill = dmg >= p.hp, back = D ? D.dmg * D.hit / 100 : 0;
      const score = dmg * A.hit / 100 + (kill ? 40 : 0) - back * 0.5 + (p.id === 'kael' ? 3 : 0) + terrain(B.map, n.x, n.y).avo * 0.05;
      if (!best || score > best.score) best = { score, n, p };
    }
  }
  if (best) {
    B.cur = { x: e.x, y: e.y }; follow(e.x, e.y); await wait(0.25);
    if (best.n.x !== e.x || best.n.y !== e.y) await walk(e, pathTo(R, best.n.x, best.n.y));
    await wait(0.15);
    await fight(e, best.p);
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
}

// ---------- the turn's end ----------
async function checkEnd() {
  if (B.over) return;
  const k = B.units.find((u) => u.id === 'kael');
  if (k.dead) { B.over = 'lose'; return; }
  const boss = B.units.find((u) => u.boss);
  if (boss && boss.dead) B.over = 'win';
}
async function turnEnd() {
  // forts heal whoever stands in them
  for (const u of alive()) {
    const t = terrain(B.map, u.x, u.y);
    if (t.heal && u.hp < maxHp(u)) { const h = Math.max(1, Math.floor(maxHp(u) * t.heal)); u.hp = Math.min(maxHp(u), u.hp + h); pop(u, '+' + h, '#80ff90'); }
  }
  B.turn++;
  for (const R of B.ch.reinforce) if (R.turn === B.turn && !R.done) {
    R.done = true;
    for (const [id, x, y, lv, ai] of R.units) { if (unitAt(x, y)) continue; const u = makeUnit(id, 'enemy', x, y, lv, ai); refreshLook(u); u.px = x; u.py = y; u.fade = 0; B.units.push(u); }
    centerOn(R.units[0][1], R.units[0][2]);
    for (let k = 0; k < 1; k += clock.dt * 2) { for (const u of B.units) if (u.fade < 1) u.fade = Math.min(1, k + 0.01); await frame(); }
    for (const u of B.units) u.fade = 1;
    if (R.say) await talk(R.say, B.units);
  }
}

// ---------- the whole battle ----------
export async function runBattle() {
  for (;;) {
    await playerPhase();
    if (B.over) break;
    clearMarks();
    await enemyPhase();
    if (B.over) break;
    await turnEnd();
  }
  clearMarks(); B.showCur = false;
  return B.over;
}
export { centerOn, unitAt };
