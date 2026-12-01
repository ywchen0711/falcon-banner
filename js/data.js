// The rules' numbers (classes, weapons, gear, ground) and the people of chapter 1.

// ---------- ground ----------
// cost: move points to step in (Infinity: no way in); avo / def: bonus to whoever stands there; heal: share of HP each turn
export const TERRAIN = {
  '.': { name: '平原', cost: 1, avo: 0, def: 0 },
  ',': { name: '道路', cost: 1, avo: 0, def: 0 },
  f: { name: '森林', cost: 2, avo: 20, def: 1 },
  w: { name: '河流', cost: Infinity, avo: 0, def: 0 },
  b: { name: '橋', cost: 1, avo: 0, def: 0 },
  F: { name: '要塞', cost: 2, avo: 20, def: 2, heal: 0.2 },
  H: { name: '民房', cost: Infinity, avo: 0, def: 0 },
  V: { name: '村莊', cost: 1, avo: 10, def: 0, visit: true },
  '#': { name: '城牆', cost: Infinity, avo: 0, def: 0 },
};

// ---------- classes ----------
// weapons they can use; growth rates in percent (hp, str, mag, skl, spd, lck, def, res)
export const CLASSES = {
  lord: { name: '領主', weapons: ['sword'], mov: 5, grow: [80, 45, 10, 50, 55, 50, 30, 25] },
  archer: { name: '弓手', weapons: ['bow'], mov: 5, grow: [70, 45, 5, 55, 45, 40, 20, 20] },
  knight: { name: '重甲騎士', weapons: ['lance'], mov: 4, grow: [90, 50, 0, 40, 20, 25, 55, 10] },
  mage: { name: '魔法師', weapons: ['magic'], mov: 5, grow: [55, 5, 55, 45, 45, 35, 15, 45] },
  thief: { name: '盜賊', weapons: ['sword'], mov: 6, grow: [65, 30, 5, 50, 65, 55, 15, 20] },
  brigand: { name: '山賊', weapons: ['axe'], mov: 5, grow: [80, 50, 0, 30, 35, 20, 20, 5] },
  hunter: { name: '獵弓手', weapons: ['bow'], mov: 5, grow: [70, 40, 0, 45, 40, 25, 15, 10] },
  chief: { name: '山賊頭目', weapons: ['axe'], mov: 5, grow: [85, 55, 0, 30, 30, 25, 30, 10] },
};
export const STAT_NAMES = ['HP', '力量', '魔力', '技巧', '速度', '幸運', '守備', '魔防'];

// ---------- things to carry ----------
// weapons: might, hit, crit, weight, range; look: the pieces that show in the hand; anim: how it is swung
export const ITEMS = {
  ironSword: { name: '鐵劍', kind: 'weapon', type: 'sword', mt: 5, hit: 90, crit: 0, wt: 5, rng: [1, 1], look: ['longsword'], anim: 'slash', desc: '最常見的劍。' },
  steelSword: { name: '鋼劍', kind: 'weapon', type: 'sword', mt: 8, hit: 75, crit: 0, wt: 9, rng: [1, 1], look: ['longsword:steel'], anim: 'slash', desc: '沉重但鋒利的劍。' },
  ironDagger: { name: '短刀', kind: 'weapon', type: 'sword', mt: 3, hit: 95, crit: 8, wt: 2, rng: [1, 1], look: ['dagger'], anim: 'thrust', desc: '輕巧，容易擊中要害。' },
  ironLance: { name: '鐵槍', kind: 'weapon', type: 'lance', mt: 7, hit: 80, crit: 0, wt: 8, rng: [1, 1], look: ['spear_iron'], anim: 'thrust', desc: '騎士愛用的長槍。' },
  steelLance: { name: '鋼槍', kind: 'weapon', type: 'lance', mt: 10, hit: 70, crit: 0, wt: 12, rng: [1, 1], look: ['spear_steel'], anim: 'thrust', desc: '鋼鐵打造的重槍。' },
  ironAxe: { name: '鐵斧', kind: 'weapon', type: 'axe', mt: 8, hit: 75, crit: 0, wt: 10, rng: [1, 1], look: ['axe'], anim: 'slash', desc: '山賊常用的斧頭。' },
  steelAxe: { name: '鋼斧', kind: 'weapon', type: 'axe', mt: 11, hit: 65, crit: 0, wt: 14, rng: [1, 1], look: ['axe:dark'], anim: 'slash', desc: '黑沉沉的巨斧。' },
  ironBow: { name: '鐵弓', kind: 'weapon', type: 'bow', mt: 6, hit: 85, crit: 0, wt: 5, rng: [2, 2], look: ['bow_wood', 'arrow'], anim: 'shoot', desc: '只能射擊兩格外的敵人。' },
  longbow: { name: '長弓', kind: 'weapon', type: 'bow', mt: 5, hit: 65, crit: 0, wt: 9, rng: [2, 3], look: ['bow_long', 'arrow'], anim: 'shoot', desc: '射程長達三格。' },
  fire: { name: '火焰', kind: 'weapon', type: 'magic', mt: 5, hit: 90, crit: 0, wt: 4, rng: [1, 2], look: ['staff_fire'], anim: 'spellcast', desc: '召喚火球的魔法，攻擊對方魔防。' },
  vulnerary: { name: '傷藥', kind: 'use', heal: 10, uses: 3, desc: '回復 10 HP（可用 3 次）。' },
  // gear: what it adds, how much speed it costs, and how it looks on a man's or a woman's body
  leather: { name: '皮甲', kind: 'armor', def: 1, spd: 0, look: { m: ['leather_m'], f: ['leather_f'] }, desc: '守備 +1。' },
  chain: { name: '鎖子甲', kind: 'armor', def: 3, spd: 1, look: { m: ['chain_m'], f: ['chain_f'] }, desc: '守備 +3，速度 -1。' },
  plate: { name: '板甲', kind: 'armor', def: 5, spd: 2, look: { m: ['plate_m', 'platelegs_m'], f: ['plate_f', 'platelegs_f'] }, desc: '守備 +5，速度 -2。' },
  cap: { name: '皮帽', kind: 'helm', res: 1, look: { m: ['cap_leather'], f: ['cap_leather'] }, desc: '魔防 +1。' },
  ironHelm: { name: '鐵盔', kind: 'helm', def: 1, look: { m: ['helm_nasal'], f: ['helm_nasal'] }, desc: '守備 +1。' },
  wizardHat: { name: '法師帽', kind: 'helm', res: 2, look: { m: ['wizard_purple'], f: ['wizard_purple'] }, desc: '魔防 +2。' },
  hornHelm: { name: '角盔', kind: 'helm', def: 2, look: { m: ['helm_horned'], f: ['helm_horned'] }, desc: '守備 +2。' },
  barbHelm: { name: '蠻族盔', kind: 'helm', def: 1, look: { m: ['helm_barbarian'], f: ['helm_barbarian'] }, desc: '守備 +1。' },
  redCape: { name: '紅披風', kind: 'acc', avo: 5, look: { m: ['cape_red'], f: ['cape_red'] }, desc: '迴避 +5。' },
  blueCape: { name: '藍披風', kind: 'acc', res: 2, look: { m: ['cape_blue'], f: ['cape_blue'] }, desc: '魔防 +2。' },
  raggedCape: { name: '破披風', kind: 'acc', def: 1, look: { m: ['cape_ragged_black'], f: ['cape_ragged_black'] }, desc: '守備 +1。' },
};
// sword beats axe, axe beats lance, lance beats sword
export const BEATS = { sword: 'axe', axe: 'lance', lance: 'sword' };

// ---------- people ----------
// body: m or f; base: the pieces that never come off (skin, face, hair, clothes)
export const PEOPLE = {
  kael: { name: '凱爾', cls: 'lord', lv: 1, body: 'm', stats: [20, 6, 1, 7, 8, 6, 5, 2],
    base: ['body_male_light', 'head_m_light_blue', 'hair_messy1_chestnut', 'shirt_m_navy', 'pants_m_brown', 'boots_m_brown'],
    items: ['ironSword', 'vulnerary'], gear: { armor: 'leather', acc: 'redCape' } },
  lise: { name: '莉瑟', cls: 'archer', lv: 2, body: 'f', stats: [17, 5, 0, 8, 7, 5, 3, 2],
    base: ['body_female_light', 'head_f_light_green', 'hair_ponytail_blonde', 'tunic_f_forest', 'pants_f_tan', 'boots_f_brown'],
    items: ['ironBow', 'vulnerary'], gear: {} },
  barton: { name: '巴頓', cls: 'knight', lv: 4, body: 'm', stats: [25, 8, 0, 5, 2, 3, 10, 1],
    base: ['body_male_olive', 'head_m_olive_brown', 'hair_buzzcut_gray', 'beard_gray', 'shirt_m_white', 'pants_m_charcoal', 'boots_m_black'],
    items: ['ironLance'], gear: { armor: 'plate', helm: 'ironHelm' } },
  nora: { name: '諾菈', cls: 'mage', lv: 2, body: 'f', stats: [16, 1, 6, 6, 6, 4, 2, 6],
    base: ['body_female_light', 'head_f_light_purple', 'hair_long_violet', 'robe_f_purple', 'shoes_f_black'],
    items: ['fire'], gear: { helm: 'wizardHat' } },
  tak: { name: '塔克', cls: 'thief', lv: 3, body: 'm', stats: [17, 4, 0, 9, 11, 7, 3, 1],
    base: ['body_male_taupe', 'head_m_taupe_brown', 'hair_bedhead_ginger', 'vest_m_gray', 'pants_m_charcoal', 'shoes_m_black'],
    items: ['ironDagger', 'vulnerary'], gear: {} },
  grak: { name: '葛拉克', cls: 'chief', lv: 6, body: 'm', boss: true, stats: [30, 10, 0, 6, 5, 3, 7, 1],
    base: ['body_male_amber', 'head_m_amber_green', 'beard_ginger', 'vest_m_maroon', 'pants_m_charcoal', 'boots_m_black'],
    items: ['steelAxe'], gear: { armor: 'chain', helm: 'hornHelm', acc: 'raggedCape' } },
};
// the rank and file: a class, a look, and stats by level
const BANDIT_LOOKS = [
  ['body_male_bronze', 'head_m_bronze_gray', 'hair_buzzcut_black', 'beard_black', 'vest_m_brown', 'pants_m_tan', 'boots_m_brown'],
  ['body_male_light', 'head_m_light_brown', 'hair_messy1_dark_brown', 'vest_m_maroon', 'pants_m_brown', 'boots_m_black'],
  ['body_male_olive', 'head_m_olive_brown', 'hair_bedhead_black', 'beard_black', 'vest_m_gray', 'pants_m_charcoal', 'boots_m_brown'],
];
export function generic(cls, lv, k = 0) {
  const base = { brigand: [20, 5, 0, 1, 4, 0, 2, 0], hunter: [17, 4, 0, 4, 4, 1, 2, 0] }[cls];
  const G = CLASSES[cls].grow, stats = base.map((v, i) => v + Math.floor(((lv - 1) * G[i] + (k * 37 % 50)) / 100));
  return {
    name: CLASSES[cls].name, cls, lv, body: 'm', stats, base: BANDIT_LOOKS[k % BANDIT_LOOKS.length],
    items: cls === 'hunter' ? ['ironBow'] : ['ironAxe'], gear: cls === 'hunter' ? { helm: 'cap' } : k % 2 ? { helm: 'barbHelm' } : { armor: 'leather' },
  };
}

// ---------- chapter 1 ----------
export const CH1 = {
  title: '第一章　邊境的烽火',
  goal: '擊敗山賊頭目 葛拉克',
  // 22 x 16; the houses' pictures stand on their H tiles, with their door on the V
  map: [
    'fff.......ww.....#####',
    'ff........ww..f..#FFF#',
    'f...ff....ww.fff.#FFF#',
    '...ffff...ww..f..##,##',
    '....ff....ww......,...',
    '..........ww.....,,...',
    '.HHH.,,,,,bb,,,,,,..ff',
    '.HHH,.....ww......ffff',
    '.HHH,.....ww....ffff..',
    '.HHH,.HHH.ww.....ff...',
    '.HHH,.HHH.ww..........',
    '.HVH,.HHH.ww..ff......',
    '..,,,.HHH.ww.ffff.....',
    '....,.HHH.bb..ff......',
    '.....,HVH.ww..........',
    '.........www..........',
  ],
  houses: [{ x: 1, y: 6, w: 3 }, { x: 6, y: 9, w: 3 }],
  players: [['kael', 4, 12], ['lise', 3, 12], ['barton', 5, 11], ['nora', 4, 13]],
  // [who or class, x, y, level, ai]  ai: charge (comes at you), wait (comes once you are near), stay (holds its square)
  enemies: [
    ['brigand', 13, 6, 2, 'charge'], ['brigand', 14, 8, 1, 'charge'], ['hunter', 15, 4, 2, 'charge'],
    ['brigand', 16, 11, 2, 'wait'], ['brigand', 18, 7, 3, 'wait'], ['hunter', 20, 4, 3, 'wait'],
    ['brigand', 19, 3, 3, 'stay'], ['grak', 19, 1, 6, 'stay'], ['tak', 13, 12, 3, 'stay'],
  ],
  reinforce: [{ turn: 4, units: [['brigand', 21, 9, 2, 'charge'], ['brigand', 21, 10, 2, 'charge']], say: [['grak', '還在磨蹭什麼！再派人過去，把村子燒了！']] }],
  supply: ['chain', 'cap', 'ironLance', 'vulnerary'],
  // what happens when someone stands on a village door
  villages: {
    '2,11': { items: ['steelSword'], say: [['@', '老鐵匠', '是凱爾啊！這把鋼劍本來要賣給王都的騎士……現在顧不得了，你拿去用吧！']] },
    '7,14': { items: ['blueCape', 'vulnerary'], say: [['@', '村婦', '孩子，小心點。這件披風是我丈夫當兵時留下的，能擋住魔法。還有這瓶傷藥也帶上！']] },
  },
  talks: {
    'kael>tak': [
      ['tak', '別、別過來！我手上有刀喔！'],
      ['kael', '冷靜點。你不像是自願跟著黑牙幫的人。'],
      ['tak', '……他們抓了我妹妹。如果我不幫他們偵察村子，她就……'],
      ['kael', '那就跟我們一起打倒葛拉克，把她救回來。'],
      ['tak', '你們……真的打得贏？好！我塔克這條命就交給你了！'],
    ],
  },
  intro: [
    ['#', '艾瓦德王國・北方邊境'],
    ['#', '十年前，守護王國的「隼旗騎士團」在一夜之間覆滅。'],
    ['#', '從那天起，邊境的盜匪便一年比一年猖狂。'],
    ['#', '霜溪村——一個連地圖上都找不到的小村莊。'],
  ],
  opening: [
    ['lise', '凱爾！北邊的橋那裡冒煙了！是黑牙幫！'],
    ['kael', '又是他們……這次居然衝著村子來。'],
    ['barton', '凱爾，村裡能戰鬥的只有我們幾個。這是你第一次指揮——記住，一個都不許倒下。'],
    ['nora', '我只是借住在這裡的旅行法師……不過，火焰魔法對付山賊應該很管用。'],
    ['kael', '好！大家跟我來，把黑牙幫趕出霜溪！'],
    ['lise', '咦？森林裡那個人……看起來不像山賊，反倒像是被逼著來的。'],
    ['barton', '凱爾，或許可以去跟他「對話」。'],
  ],
  bossTalk: { grak: [['grak', '哈！一群村夫也想擋我黑牙幫？給我把他們剁了！']] },
  bossDeath: [['grak', '可惡……那個紅披風的小子……難道是……隼旗的……']],
  ending: [
    ['lise', '山賊都逃走了！我們贏了，凱爾！'],
    ['tak', '我妹妹被關在要塞的地窖裡……太好了，她沒事！'],
    ['barton', '……凱爾，你來看看這個。葛拉克身上的信。'],
    ['kael', '上面蓋的是……王國宰相的印？「找出隼旗的遺孤，不論死活」……'],
    ['barton', '看來是時候告訴你了。你的父親，正是隼旗騎士團的團長。'],
    ['kael', '我的……父親？'],
    ['barton', '他們追來了。霜溪村已經不安全，我們必須在天亮前離開。'],
    ['nora', '……看來我的旅行，要多幾個同伴了呢。'],
  ],
};
