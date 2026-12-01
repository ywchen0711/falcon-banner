// Every picture is loaded before anything else runs, so tiles and sprites can be cut out synchronously.
// Map tiles: the LPC Tile Atlas 1 and 2 (CC-BY-SA 3.0 / GPL 3.0). People: the Universal LPC Spritesheet pieces
// built by tools/lpc_build.py into assets/lpc (see CREDITS-LPC.md), stacked into a sheet per person by doll.js.
export const ATLASES = ['terrain', 'base', 'build', 'misc'];

// a picture that fails to arrive (a dropped connection) is asked for again twice before it is given up as missing
const load = (src, tries = 3) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { if (tries > 1) setTimeout(() => load(src, tries - 1).then(res), 300); else { console.warn('missing picture', src); res(null); } }; im.src = src; });
export const PIECES = await (await fetch('assets/lpc/catalog.json?v=1')).json();
const pairs = [
  ...ATLASES.map((n) => ['t:' + n, 'assets/tiles/' + n + '.png']),
  ...Object.keys(PIECES).map((n) => ['p:' + n, 'assets/lpc/' + n + '.png?v=1']),
];
const got = await Promise.all(pairs.map(([, src]) => load(src)));
export const IMG = Object.fromEntries(pairs.map(([k], i) => [k, got[i]]));
export const atlas = (n) => IMG['t:' + n];
export const piece = (n) => IMG['p:' + n];
