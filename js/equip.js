// The paper doll in use: the equipment screen (weapon, armour, helmet, cape), where the soldier shown changes as
// soon as the cursor rests on a piece, and the status page.
import { ctx, W, H, text, textW, windowBox, bar, HAND } from './gfx.js';
import { input } from './input.js';
import { frame, clock, pushLayer } from './core.js';
import { sfx } from './audio.js';
import { ITEMS, CLASSES, STAT_NAMES, RACES, SKILLS, TRAITS, ARTS, GUARDS, RANKS, WTYPE_NAMES } from './data.js';
import { makeDoll, drawDoll, DIRS, FRAMES, portrait } from './doll.js';
import { lookOf, refreshLook, weaponOf, canWield, stat, maxHp, equipWeapon, skillsOf, mov, rankOf, maxWp } from './rules.js';
import { wrap } from './ui.js';

const SLOTS = [['weapon', '武器'], ['armor', '防具'], ['helm', '頭部'], ['acc', '飾品']];
const GEAR_KIND = { armor: 'armor', helm: 'helm', acc: 'acc' };

// the numbers a soldier fights with (for comparing gear)
function power(u) {
  const w = weaponOf(u), avoGear = ['armor', 'helm', 'acc'].reduce((s, k) => s + ((u.gear[k] && ITEMS[u.gear[k]].avo) || 0), 0);
  const as = stat(u, 4) - Math.max(0, (w ? w.wt : 0) - stat(u, 1));
  return [
    ['攻擊', w ? (w.type === 'magic' ? stat(u, 2) : stat(u, 1)) + w.mt : 0],
    ['命中', w ? w.hit + stat(u, 3) * 2 + Math.floor(stat(u, 5) / 2) : 0],
    ['迴避', as * 2 + stat(u, 5) + avoGear],
    ['攻速', as],
    ['守備', stat(u, 6)],
    ['魔防', stat(u, 7)],
  ];
}
// a soldier as they would be with one piece changed (for the preview)
function tryOn(u, slot, pick) {
  const v = { ...u, gear: { ...u.gear }, items: u.items.slice() };
  if (!pick) return v;
  if (slot === 'weapon') { const it = pick.item; v.items = [it, ...v.items.filter((x) => x !== it)]; }
  else v.gear[slot] = pick.item ? pick.item.id : null;
  return v;
}
function choices(u, slot, supply) {
  const out = [];
  if (slot === 'weapon') {
    u.items.forEach((it) => { if (canWield(u, it.id)) out.push({ item: it, from: 'bag' }); });
    supply.forEach((it) => { if (canWield(u, it.id)) out.push({ item: it, from: 'supply' }); });
  } else {
    out.push({ item: null, from: 'none' });
    u.items.forEach((it) => { if (ITEMS[it.id].kind === GEAR_KIND[slot]) out.push({ item: it, from: 'bag' }); });
    supply.forEach((it) => { if (ITEMS[it.id].kind === GEAR_KIND[slot]) out.push({ item: it, from: 'supply' }); });
  }
  return out;
}
function apply(u, slot, pick, supply) {
  if (slot === 'weapon') {
    if (pick.from === 'bag') equipWeapon(u, u.items.indexOf(pick.item));
    else {
      supply.splice(supply.indexOf(pick.item), 1);
      if (u.items.length >= 5) { const i = u.items.findIndex((x) => canWield(u, x.id)); supply.push(u.items.splice(i, 1)[0]); }
      u.items.unshift(pick.item);
    }
  } else {
    const old = u.gear[slot];
    if (pick.from === 'bag') u.items.splice(u.items.indexOf(pick.item), 1);
    if (pick.from === 'supply') supply.splice(supply.indexOf(pick.item), 1);
    u.gear[slot] = pick.item ? pick.item.id : null;
    if (old) (pick.from === 'bag' ? u.items : supply).push({ id: old });
  }
  refreshLook(u);
}

// the big doll: walking round to show every side, or swinging its weapon
function drawPreview(doll, x, y, w, h, swing) {
  ctx.fillStyle = '#0a1226'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#18264a'; for (let i = 0; i < h; i += 8) ctx.fillRect(x, y + i, w, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 22, 30, 8, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h - 22); ctx.scale(2, 2);
  if (swing && doll.A[swing]) {
    const n = FRAMES[swing], f = Math.floor(clock.t * (swing === 'shoot' ? 14 : 10)) % (n + 6);
    drawDoll(ctx, doll, swing, DIRS.right, Math.min(n - 1, f), 0, 0);
  } else {
    const d = [DIRS.down, DIRS.left, DIRS.up, DIRS.right][Math.floor(clock.t / 1.6) % 4];
    drawDoll(ctx, doll, 'walk', d, 1 + Math.floor(clock.t * 9) % 8, 0, 0);
  }
  ctx.restore();
}

export async function equipScreen(units, B, start = 0) {
  const supply = B.supply;
  let ui = start, si = 0, mode = units.length > 1 ? 'unit' : 'slot', ci = 0, list = [], prev = null;
  const off = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.88)'; ctx.fillRect(0, 0, W, H);
    windowBox(4, 4, W - 8, 22); text('整理裝備　（換上的裝備會直接顯示在角色身上）', 14, 9, '#ffe8a8');
    // the soldiers
    const lx = 8;
    if (units.length > 1) {
      windowBox(lx, 30, 112, units.length * 36 + 12);
      units.forEach((u, i) => {
        ctx.drawImage(portrait(u.doll, 32), lx + 8, 36 + i * 36);
        text(u.name, lx + 46, 40 + i * 36, i === ui ? '#ffffff' : '#a0a8c0'); text(CLASSES[u.cls].name, lx + 46, 54 + i * 36, '#8090b0');
        if (i === ui && mode === 'unit') ctx.drawImage(HAND, lx - 2 + Math.round(Math.sin(clock.t * 8)), 46 + i * 36);
      });
    }
    const u = units[ui], px = units.length > 1 ? 126 : 20;
    // what the doll would look like with the piece under the cursor
    const v = mode === 'list' && list[ci] ? tryOn(u, SLOTS[si][0], list[ci]) : u;
    const doll = v === u ? u.doll : (prev && prev.id === ci + '|' + si ? prev.doll : (prev = { id: ci + '|' + si, doll: makeDoll(lookOf(v), [weaponOf(v) ? weaponOf(v).anim : 'slash']) }).doll);
    const swing = (mode !== 'unit' && SLOTS[si][0] === 'weapon' && weaponOf(v)) ? weaponOf(v).anim : null;
    windowBox(px, 30, 156, 200); drawPreview(doll, px + 6, 36, 144, 188, swing);
    text(u.name + '　Lv' + u.lv, px + 78, 236, '#c8dcff', { align: 'center' });
    // the slots
    const sx = px + 162, sw = W - 8 - sx;
    windowBox(sx, 30, sw, 82);
    SLOTS.forEach(([slot, label], i) => {
      const id = slot === 'weapon' ? (weaponOf(u) ? u.items.find((x) => canWield(u, x.id)).id : null) : u.gear[slot];
      text(label, sx + 22, 38 + i * 17, '#ffe8a8'); text(id ? ITEMS[id].name : '－', sx + 62, 38 + i * 17, id ? '#ffffff' : '#707080');
      if (i === si && mode !== 'unit') ctx.drawImage(HAND, sx + 6 + (mode === 'slot' ? Math.round(Math.sin(clock.t * 8)) : 0), 39 + i * 17);
    });
    // the numbers, and how the piece under the cursor would change them
    windowBox(sx, 116, sw, 114);
    const now = power(u), then = power(v);
    now.forEach(([n, val], i) => {
      const cx = sx + 12 + (i % 2) * (sw / 2), cy = 124 + Math.floor(i / 2) * 18;
      text(n, cx, cy, '#c0c8e0'); text(String(then[i][1]), cx + 58, cy, '#fff', { align: 'right' });
      const d = then[i][1] - val; if (d) text((d > 0 ? '▲' : '▼') + Math.abs(d), cx + 61, cy, d > 0 ? '#80ff90' : '#ff8080');
    });
    text('HP ' + u.hp + '/' + maxHp(u), sx + 12, 182, '#c0c8e0'); text('移動 ' + CLASSES[u.cls].mov, sx + sw / 2 + 12, 182, '#c0c8e0');
    // the list to choose from, over the soldiers' column (pieces from the supply wagon in blue)
    if (mode === 'list') {
      const lh = list.length * 16 + 28, lw = 116;
      windowBox(8, 30, lw, lh); text(SLOTS[si][1], 22, 36, '#ffe8a8');
      list.forEach((c, i) => text(c.item ? ITEMS[c.item.id].name : '（不裝備）', 22, 52 + i * 16, c.from === 'supply' ? '#a8c0ff' : '#fff'));
      ctx.drawImage(HAND, 10 + Math.round(Math.sin(clock.t * 8)), 53 + ci * 16);
    }
    // what the piece does
    const it = mode === 'list' ? (list[ci] && list[ci].item) : null, desc = it ? ITEMS[it.id] : null;
    windowBox(4, H - 56, W - 8, 52);
    if (desc) {
      const line = desc.kind === 'weapon' ? `威力 ${desc.mt}　命中 ${desc.hit}　必殺 ${desc.crit}　重量 ${desc.wt}　射程 ${desc.rng[0]}${desc.rng[1] > desc.rng[0] ? '-' + desc.rng[1] : ''}` : '';
      text(desc.name + (list[ci].from === 'supply' ? '（輸送隊）' : ''), 16, H - 50, '#ffe8a8'); text(line, 150, H - 50, '#e0e0e0'); wrap(desc.desc, W - 40).slice(0, 1).forEach((l) => text(l, 16, H - 32, '#c0c8e0'));
    } else text(mode === 'unit' ? '選擇要整理裝備的角色。　Ｂ：結束' : mode === 'slot' ? '選擇要更換的部位。　Ｂ：返回' : '（不裝備）', 16, H - 42, '#c0c8e0');
  });
  await frame();
  for (;;) {
    if (mode === 'unit') {
      if (input.repeat('down')) { ui = (ui + 1) % units.length; sfx('cursor'); }
      if (input.repeat('up')) { ui = (ui + units.length - 1) % units.length; sfx('cursor'); }
      if (input.pressed('a')) { sfx('ok'); mode = 'slot'; si = 0; }
      if (input.pressed('b')) { sfx('cancel'); break; }
    } else if (mode === 'slot') {
      if (input.repeat('down')) { si = (si + 1) % SLOTS.length; sfx('cursor'); }
      if (input.repeat('up')) { si = (si + SLOTS.length - 1) % SLOTS.length; sfx('cursor'); }
      if (input.pressed('a')) {
        list = choices(units[ui], SLOTS[si][0], supply);
        if (!list.length) sfx('buzz'); else { sfx('ok'); mode = 'list'; ci = 0; prev = null; }
      }
      if (input.pressed('b')) { sfx('cancel'); if (units.length > 1) mode = 'unit'; else break; }
    } else {
      if (input.repeat('down')) { ci = (ci + 1) % list.length; sfx('cursor'); }
      if (input.repeat('up')) { ci = (ci + list.length - 1) % list.length; sfx('cursor'); }
      if (input.pressed('a')) { sfx('buff'); apply(units[ui], SLOTS[si][0], list[ci], supply); mode = 'slot'; }
      if (input.pressed('b')) { sfx('cancel'); mode = 'slot'; }
    }
    await frame();
  }
  off();
}

// ---------- the status page ----------
// two pages: the stats, and the skill with weapons (mastery, arts, guards); left and right turn the page
export async function statusScreen(u) {
  let page = 0;
  const off = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.9)'; ctx.fillRect(0, 0, W, H);
    if (page === 1) { artsPage(u); return; }
    windowBox(8, 8, 150, 210); drawPreview(u.doll, 14, 14, 138, 170, null);
    const R = RACES[u.race] || RACES.human;
    text(u.name, 83, 186, u.side === 'enemy' ? '#ffa0a0' : '#c8dcff', { align: 'center' });
    text(R.name + '・' + CLASSES[u.cls].name + '　Lv ' + u.lv, 83, 202, R.col, { align: 'center' });
    windowBox(162, 8, W - 170, 210);
    text('HP', 176, 16, '#ffe8a8'); text(u.hp + ' / ' + maxHp(u), 280, 16, '#fff', { align: 'right' }); bar(290, 20, 160, u.hp, maxHp(u));
    text('經驗', 176, 34, '#ffe8a8'); text(String(u.exp), 280, 34, '#fff', { align: 'right' }); bar(290, 38, 160, u.exp, 100, '#ffd040');
    STAT_NAMES.slice(1).forEach((n, i) => {
      const cx = 176 + (i % 2) * 150, cy = 56 + Math.floor(i / 2) * 18, v = stat(u, i + 1);
      text(n, cx, cy, '#c0c8e0'); text(String(v), cx + 74, cy, '#fff', { align: 'right' }); bar(cx + 80, cy + 4, 50, v, 30, '#7ab0ff');
    });
    text('移動', 176, 128, '#c0c8e0'); text(String(mov(u)), 250, 128, '#fff', { align: 'right' });
    // the two traits
    text('特性', 274, 128, '#ffe8a8'); text((u.traits || []).map((t) => TRAITS[t].name).join('・'), 310, 128, '#ffd070');
    power(u).slice(0, 4).forEach(([n, v], i) => { text(n, 176 + i * 70, 148, '#ffe8a8'); text(String(v), 176 + i * 70 + 56, 148, '#fff', { align: 'right' }); });
    // the special abilities, each with what it does
    const sk = skillsOf(u);
    text('特殊能力', 176, 168, '#ffe8a8');
    if (!sk.length) text('－', 250, 168, '#707080');
    sk.slice(0, 2).forEach((k, i) => { text(SKILLS[k].name, 250, 168 + i * 16, '#ffd070'); text(SKILLS[k].desc.slice(0, 19), 290, 168 + i * 16, '#c0c8e0'); });
    if (sk.length > 2) text(sk.slice(2).map((k) => SKILLS[k].name).join('・'), 250, 200, '#ffd070');
    windowBox(8, 222, W - 16, H - 230);
    text('物品', 20, 230, '#ffe8a8');
    u.items.forEach((it, i) => { const I = ITEMS[it.id]; text(I.name + (it.uses != null ? ' ×' + it.uses : ''), 20 + (i % 3) * 150, 248 + Math.floor(i / 3) * 18, '#fff'); });
    text('裝備：' + ['armor', 'helm', 'acc'].map((k) => (u.gear[k] ? ITEMS[u.gear[k]].name : '')).filter(Boolean).join('、'), W - 20, 230, '#c0c8e0', { align: 'right' });
    (u.traits || []).forEach((t, n) => text(TRAITS[t].name + '：' + TRAITS[t].desc, 20, 284 + n * 14, '#d8c080'));

  });
  await frame();
  while (!input.pressed('a') && !input.pressed('b') && !input.pressed('menu')) { if (input.pressed('left') || input.pressed('right')) { page = 1 - page; sfx('cursor'); } await frame(); }
  sfx('cancel'); off();
}
function artsPage(u) {
  windowBox(8, 8, W - 16, H - 16);
  text(u.name + '　技藝', 22, 16, '#ffd070'); text('WP ' + (u.wp ?? maxWp(u)) + ' / ' + maxWp(u), 200, 16, '#a0c8ff'); text('←→ 切換頁面', W - 22, 16, '#808898', { align: 'right' });
  // mastery of each weapon this class can use
  text('武器熟練度', 22, 38, '#ffe8a8');
  const types = CLASSES[u.cls].weapons.filter((t) => t !== 'staff');
  types.forEach((t, i) => {
    const r = rankOf(u, t), x = (u.wexp && u.wexp[t]) || 0, next = RANKS[r + 1];
    text(WTYPE_NAMES[t], 30 + i * 110, 56, '#c0c8e0'); text(RANKS[r][0], 70 + i * 110, 56, '#ffffff');
    bar(30 + i * 110, 72, 90, next ? x - RANKS[r][1] : 1, next ? next[1] - RANKS[r][1] : 1, '#ffd040');
  });
  text('絕招（戰鬥中隨機閃現；攻擊時按 C 選擇）', 22, 88, '#ffe8a8');
  const arts = u.arts || [];
  if (!arts.length) text('還沒有閃出任何絕招。熟練度越高、對手越強，越容易閃現。', 30, 106, '#808898');
  arts.forEach((k, i) => { const A = ARTS[k]; text(WTYPE_NAMES[A.type] + '・' + A.name, 30 + (i % 2) * 220, 106 + Math.floor(i / 2) * 16, '#ffffff'); text('WP ' + A.wp + '　×' + A.mult + (A.pierce ? '　貫通' : ''), 160 + (i % 2) * 220, 106 + Math.floor(i / 2) * 16, '#a0a8c0'); });
  const gy = 120 + Math.ceil(Math.max(1, arts.length) / 2) * 16;
  text('抵擋（被攻擊時隨機閃現，之後會自動發動）', 22, gy, '#ffe8a8');
  const gs = u.guards || [];
  if (!gs.length) text('還沒有閃出任何抵擋技。', 30, gy + 18, '#808898');
  gs.forEach((g, i) => { const G = GUARDS[g]; text(G.name, 30, gy + 18 + i * 16, '#a0e0ff'); text(G.desc + '（' + Math.round(G.chance * 100) + '%）', 80, gy + 18 + i * 16, '#c0c8e0'); });
}
