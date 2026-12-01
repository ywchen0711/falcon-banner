// The heartbeat. Every scene is a script that awaits frames (await frame()), so a battle, a talk or a menu reads
// top to bottom. Each frame: read the controls, let every waiting script take its step, then draw.
import { pollInput, endInput, input } from './input.js';
import { ctx, present, W, H } from './gfx.js';

let waiters = [];
export const frame = () => new Promise((r) => waiters.push(r));
export async function wait(sec) { const t0 = clock.t; while (clock.t - t0 < sec) await frame(); }
// waits for a press of A (or B), or for the time to run out if one is given
export async function waitKey(sec = Infinity) { const t0 = clock.t; await frame(); while (clock.t - t0 < sec) { if (input.pressed('a') || input.pressed('b')) return; await frame(); } }
export const clock = { t: 0, dt: 0 };

// what is on screen: the scene underneath, then the windows stacked over it (each a draw function)
export const view = { scene: null, layers: [] };
export function pushLayer(fn) { view.layers.push(fn); return () => { const i = view.layers.indexOf(fn); if (i >= 0) view.layers.splice(i, 1); }; }

// a task run between frames, after the controls are read: a message port is quicker than a timeout
const port = new MessageChannel();
let tick = null;
port.port1.onmessage = () => { const t = tick; tick = null; if (t) t(); };
const yieldToScripts = () => new Promise((r) => { tick = r; port.port2.postMessage(0); });

let last = 0;
async function loop(now) {
  clock.dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; clock.t += clock.dt;
  pollInput();
  const w = waiters; waiters = [];
  for (const r of w) r();
  // every script woken now runs until its next await frame()
  await yieldToScripts();
  ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H);
  try {
    if (view.scene) view.scene();
    for (const L of view.layers.slice()) L();
  } catch (e) { console.error(e); }
  present(false);
  endInput();
  requestAnimationFrame(loop);
}
export const start = () => requestAnimationFrame(loop);
