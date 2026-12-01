// The two pages to read between battles: the story so far, and who everyone is.
import { ctx, W, H, text, windowBox, HAND } from './gfx.js';
import { input } from './input.js';
import { frame, clock, pushLayer } from './core.js';
import { sfx } from './audio.js';
import { PEOPLE, RACES, CLASSES, SKILLS, ITEMS, TRAITS } from './data.js';
import { SUMMARY, BIOS, CAST } from './lore.js';
import { CHAPTERS } from './story.js';
import { makeDoll, drawDoll, DIRS } from './doll.js';
import { wrap } from './ui.js';

// ---------- the story so far: one paragraph for each chapter won, the latest at the bottom ----------
export async function storyRecap(done) {
  const lines = [];
  for (let n = 1; n <= done; n++) {
    lines.push({ s: CHAPTERS[n - 1].title, col: '#ffe8a8' });
    for (const l of wrap(SUMMARY[n] || '', W - 64)) lines.push({ s: l, col: '#e0e0e8' });
    lines.push({ s: '', col: '' });
  }
  if (!lines.length) lines.push({ s: '故事才正要開始。', col: '#c0c8e0' });
  const per = Math.floor((H - 70) / 16);
  let top = Math.max(0, lines.length - per);
  const off = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.92)'; ctx.fillRect(0, 0, W, H);
    windowBox(8, 8, W - 16, H - 16);
    text('劇情回顧', 24, 16, '#ffd070'); text('↑↓ 捲動　Ｂ 返回', W - 24, 16, '#808898', { align: 'right' });
    lines.slice(top, top + per).forEach((l, i) => text(l.s, 28, 40 + i * 16, l.col));
    if (top > 0) text('▲', W - 30, 38, '#ffd070');
    if (top + per < lines.length) text('▼', W - 30, H - 30, '#ffd070');
  });
  await frame();
  for (;;) {
    if (input.repeat('down') && top + per < lines.length) { top++; sfx('cursor'); }
    if (input.repeat('up') && top > 0) { top--; sfx('cursor'); }
    if (input.repeat('right')) top = Math.min(Math.max(0, lines.length - per), top + per);
    if (input.repeat('left')) top = Math.max(0, top - per);
    if (input.pressed('b') || input.pressed('a') || input.pressed('menu')) { sfx('cancel'); break; }
    await frame();
  }
  off();
}

// ---------- who everyone is ----------
// people: [{ id, lv? }] of those met so far
export async function peopleBook(people) {
  const list = CAST.filter((id) => people.some((p) => p.id === id)).map((id) => ({ id, lv: (people.find((p) => p.id === id) || {}).lv }));
  if (!list.length) return;
  const dolls = {};
  let i = 0;
  const off = pushLayer(() => {
    ctx.fillStyle = 'rgba(4,6,14,0.92)'; ctx.fillRect(0, 0, W, H);
    windowBox(8, 8, 110, H - 16);
    text('人物介紹', 20, 14, '#ffd070');
    const start = Math.max(0, Math.min(list.length - 16, i - 8));
    list.slice(start, start + 16).forEach((p, k) => {
      const P = PEOPLE[p.id], sel = start + k === i;
      text(P.name, 32, 34 + k * 16, sel ? '#ffffff' : (RACES[P.race] || RACES.human).col);
      if (sel) ctx.drawImage(HAND, 16 + Math.round(Math.sin(clock.t * 8)), 35 + k * 16);
    });
    const p = list[i], P = PEOPLE[p.id], R = RACES[P.race] || RACES.human;
    // dressed as they set out: their gear and the first weapon they carry
    const dress = () => { const gear = Object.values(P.gear || {}).flatMap((g) => ITEMS[g].look[P.body]), w = (P.items || []).map((i) => ITEMS[i]).find((it) => it.kind === 'weapon'); return [...P.base, ...gear, ...(w ? w.look : [])]; };
    const d = dolls[p.id] || (dolls[p.id] = makeDoll(dress()));
    windowBox(122, 8, W - 130, H - 16);
    // the big doll, turning round
    ctx.fillStyle = '#0a1226'; ctx.fillRect(132, 18, 120, 140);
    ctx.save(); ctx.translate(192, 150); ctx.scale(2, 2);
    drawDoll(ctx, d, 'walk', [DIRS.down, DIRS.right, DIRS.up, DIRS.left][Math.floor(clock.t / 1.5) % 4], 1 + Math.floor(clock.t * 8) % 8, 0, 0, { alpha: P.ghost ? 0.75 : 1 });
    ctx.restore();
    text(P.name, 264, 22, '#ffffff');
    text(R.name + '・' + CLASSES[P.cls].name + (p.lv ? '　Lv ' + p.lv : ''), 264, 40, R.col);
    // the two traits, then the abilities of race and class
    text('特性', 264, 58, '#ffe8a8'); (P.traits || []).forEach((t, n) => text(TRAITS[t].name, 300 + n * 90, 58, '#ffd070'));
    const sk = [...new Set([...(CLASSES[P.cls].skills || []), ...(P.skills || [])])];
    text('特殊能力', 264, 78, '#ffe8a8');
    sk.slice(0, 3).forEach((k, n) => { text(SKILLS[k].name, 264, 94 + n * 22, '#ffd070'); wrap(SKILLS[k].desc, W - 330).slice(0, 2).forEach((l, m) => text(l, 300, 94 + n * 22 + m * 11, '#c0c8e0')); });
    if (!sk.length) text('－', 330, 78, '#707080');
    wrap(BIOS[p.id] || '', W - 160).slice(0, 7).forEach((l, n) => text(l, 136, 172 + n * 17, '#e8e8f0'));
    text('↑↓ 選擇　Ｂ 返回', W - 22, H - 24, '#808898', { align: 'right' });
  });
  await frame();
  for (;;) {
    if (input.repeat('down')) { i = (i + 1) % list.length; sfx('cursor'); }
    if (input.repeat('up')) { i = (i + list.length - 1) % list.length; sfx('cursor'); }
    if (input.pressed('b') || input.pressed('menu')) { sfx('cancel'); break; }
    await frame();
  }
  off();
}
