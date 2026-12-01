// The whole game: the title, chapter 1 (its story, the preparations and the battle), and its end.
import { ctx, W, H, text } from './gfx.js';
import { input, setupTouch } from './input.js';
import { start, frame, wait, clock, view, pushLayer } from './core.js';
import { playMusic, sfx, stopMusic } from './audio.js';
import { CH1 } from './data.js';
import { setupBattle, runBattle, battle, centerOn } from './battle.js';
import { talk, menu, notice } from './ui.js';
import { equipScreen } from './equip.js';
import { drawDoll, DIRS } from './doll.js';

setupTouch();
start();

async function fade(out, sec = 0.5) {
  let k = 0;
  const off = pushLayer(() => { ctx.fillStyle = `rgba(0,0,0,${out ? k : 1 - k})`; ctx.fillRect(0, 0, W, H); });
  while (k < 1) { k = Math.min(1, k + clock.dt / sec); await frame(); }
  if (!out) off();
  return off;
}

async function title() {
  const B = setupBattle(CH1);
  playMusic('title');
  let blackOff = null;
  const off = pushLayer(() => {
    B.cam.x = (Math.sin(clock.t * 0.08) * 0.5 + 0.5) * (B.MW * 32 - W); B.camT = null;
    ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 92); ctx.scale(3, 3); text('隼旗戰記', 0, -6, '#ffe8a8', { align: 'center', shadow: '#301800' }); ctx.restore();
    text('FALCON BANNER', W / 2, 118, '#c0a060', { align: 'center' });
    // the heroes marching in a row
    const k = B.units.filter((u) => u.side === 'player');
    k.forEach((u, i) => drawDoll(ctx, u.doll, 'walk', DIRS.right, 1 + Math.floor(clock.t * 9 + i * 2) % 8, W / 2 - 60 + i * 40, 200));
    if (Math.floor(clock.t * 2) % 2) text('按 Z 或 Enter 開始', W / 2, 236, '#ffffff', { align: 'center' });
    text('方向鍵移動　Z 決定　X 取消　C 角色資料', W / 2, H - 34, '#a0a8c0', { align: 'center' });
    text('LPC 素材角色・CC-BY-SA 3.0（見 CREDITS）', W / 2, H - 18, '#707890', { align: 'center' });
  });
  await frame();
  while (!input.pressed('a')) await frame();
  sfx('ok');
  blackOff = await fade(true);
  off();
  return blackOff;
}

// ?battle in the address goes straight to the fight (for testing)
const SKIP = location.search.includes('battle');
async function chapter() {
  const B = setupBattle(CH1);
  window.B = B;
  if (SKIP) return fightIt(B);
  // the story before the battle
  playMusic('village');
  let black = pushLayer(() => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); });
  await talk(CH1.intro, B.units);
  black();
  await fade(false, 0.6);
  centerOn(4, 12, true);
  await chapterCard();
  await talk(CH1.opening, B.units);
  // preparations: the paper doll
  for (;;) {
    const i = await menu([{ label: '開始戰鬥' }, { label: '整理裝備' }, { label: '作戰目標' }], W / 2 - 60, 110, { w: 120, title: '出擊準備', cancel: false });
    if (i === 0) break;
    if (i === 1) await equipScreen(B.units.filter((u) => u.side === 'player'), B, 0);
    if (i === 2) await notice([CH1.title, '目標：' + CH1.goal, '敗北條件：凱爾陣亡', '提示：凱爾可以和森林裡的盜賊「對話」。']);
  }
  return fightIt(B);
}
async function fightIt(B) {
  const result = await runBattle();
  stopMusic(0.4);
  if (result === 'lose') {
    await wait(0.5);
    await notice(['GAME OVER', '凱爾倒下了……', '按 Z 重新挑戰這一章']);
    return 'retry';
  }
  playMusic('victory');
  await notice(['勝利！', '黑牙幫被擊退了。']);
  playMusic('sad');
  await talk(CH1.ending, battle().units);
  const off = await fade(true, 1);
  const card = pushLayer(() => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 110); ctx.scale(2, 2); text('第一章　完', 0, -6, '#ffe8a8', { align: 'center' }); ctx.restore();
    text('下一章　「逃亡之路」　敬請期待', W / 2, 160, '#c0c8e0', { align: 'center' });
    text('感謝遊玩！', W / 2, 200, '#ffffff', { align: 'center' });
  });
  off();
  await wait(1);
  while (!input.pressed('a')) await frame();
  card();
  return 'done';
}
async function chapterCard() {
  const t0 = clock.t;
  const off = pushLayer(() => {
    const k = clock.t - t0, a = Math.min(1, k * 2, Math.max(0, (2.6 - k) * 2));
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,6,14,0.8)'; ctx.fillRect(0, H / 2 - 30, W, 60);
    ctx.save(); ctx.translate(W / 2, H / 2 - 10); ctx.scale(2, 2); text(CH1.title, 0, -4, '#ffe8a8', { align: 'center' }); ctx.restore();
    text('目標：' + CH1.goal, W / 2, H / 2 + 14, '#d0d8ff', { align: 'center' }); ctx.globalAlpha = 1;
  });
  await wait(2.8);
  off();
}

(async () => {
  for (;;) {
    if (!SKIP) { const black = await title(); black(); }
    let r;
    do { r = await chapter(); } while (r === 'retry');
    view.layers.length = 0;
  }
})();
void DIRS;
