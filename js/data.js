// The rules' numbers (ground, races, classes, weapons, gear) and the people of the story.

// ---------- ground ----------
// cost: move points to step in (Infinity: no way in on foot); fly: fliers may cross it; avo / def: bonus to whoever
// stands there; heal: share of HP each turn. Height (0-3) is separate (each chapter's hm rows): a step up costs one
// more, a cliff of two or more cannot be climbed, and the higher side fights better.
export const TERRAIN = {
  '.': { name: '平原', cost: 1, avo: 0, def: 0 },
  ',': { name: '道路', cost: 1, avo: 0, def: 0 },
  k: { name: '石板', cost: 1, avo: 0, def: 0 },
  c: { name: '雲海', cost: 1, avo: 5, def: 0 },
  f: { name: '森林', cost: 2, avo: 20, def: 1 },
  m: { name: '岩地', cost: 3, avo: 30, def: 1 },
  s: { name: '沙地', cost: 2, avo: 5, def: 0 },
  g: { name: '墓地', cost: 1, avo: 10, def: 0 },
  w: { name: '河流', cost: Infinity, fly: true, avo: 0, def: 0 },
  l: { name: '熔岩', cost: Infinity, fly: true, avo: 0, def: 0 },
  v: { name: '虛空', cost: Infinity, fly: true, avo: 0, def: 0 },
  b: { name: '橋', cost: 1, avo: 0, def: 0 },
  F: { name: '要塞', cost: 2, avo: 20, def: 2, heal: 0.2 },
  T: { name: '王座', cost: 1, avo: 30, def: 3, heal: 0.2 },
  H: { name: '民房', cost: Infinity, avo: 0, def: 0 },
  V: { name: '村莊', cost: 1, avo: 10, def: 0, visit: true },
  C: { name: '寶箱', cost: 1, avo: 0, def: 0, visit: true },
  p: { name: '石柱', cost: Infinity, avo: 0, def: 0 },
  '#': { name: '城牆', cost: Infinity, avo: 0, def: 0 },
};

// ---------- races ----------
export const RACES = {
  human: { name: '人族', col: '#c8dcff' }, immortal: { name: '仙族', col: '#a8f0e0' }, yokai: { name: '妖族', col: '#ffb070' },
  dragon: { name: '龍族', col: '#80c8ff' }, ghost: { name: '鬼族', col: '#c0b8e8' }, celestial: { name: '神族', col: '#fff0a0' },
  demon: { name: '魔族', col: '#e090ff' },
};
// what each special ability does (shown in the status page)
export const SKILLS = {
  regen: { name: '龍血', desc: '每回合開始時回復 HP 的一成。' },
  dragonsoul: { name: '龍魂', desc: 'HP 在一半以下時，力量與守備 +4。' },
  pass: { name: '穿影', desc: '可以穿過敵人移動。' },
  fly: { name: '飛行', desc: '無視地形與高低差，可飛越河流、熔岩與虛空。' },
  blink: { name: '瞬移', desc: '移動時直接瞬間移動，無視地形、高低差與敵人。' },
  charm: { name: '魅惑', desc: '擊中時有三成機率讓對手下回合無法行動。' },
  drain: { name: '吸魂', desc: '造成傷害時，回復傷害一半的 HP。' },
  aura: { name: '神佑', desc: '相鄰的同伴迴避 +15。' },
  heal: { name: '治癒', desc: '可以用法杖替相鄰的同伴回復 HP。' },
  terror: { name: '威壓', desc: '相鄰的敵人命中 -15。' },
};

// ---------- classes ----------
// weapons they can use; growth rates in percent (hp, str, mag, skl, spd, lck, def, res); skills every one of them has
export const CLASSES = {
  lord: { name: '領主', weapons: ['sword'], mov: 5, grow: [80, 45, 15, 50, 55, 50, 30, 25] },
  archer: { name: '弓手', weapons: ['bow'], mov: 5, grow: [70, 45, 5, 55, 45, 40, 20, 20] },
  knight: { name: '重甲騎士', weapons: ['lance'], mov: 4, grow: [90, 50, 0, 40, 20, 25, 55, 10] },
  sage: { name: '仙術師', weapons: ['magic'], mov: 5, grow: [55, 5, 60, 45, 45, 35, 15, 50] },
  thief: { name: '盜賊', weapons: ['sword'], mov: 6, grow: [65, 30, 5, 50, 65, 55, 15, 20], skills: ['pass'] },
  kitsune: { name: '妖狐', weapons: ['magic'], mov: 6, grow: [60, 10, 50, 45, 60, 45, 15, 40], skills: ['charm'] },
  ghostblade: { name: '冥劍士', weapons: ['sword'], mov: 5, grow: [65, 45, 20, 60, 50, 20, 25, 35], skills: ['drain', 'pass'] },
  dragoon: { name: '龍騎士', weapons: ['lance', 'breath'], mov: 6, grow: [85, 55, 25, 40, 40, 30, 40, 20], skills: ['fly'] },
  priestess: { name: '神官', weapons: ['magic', 'staff'], mov: 5, grow: [55, 5, 50, 40, 45, 55, 15, 60], skills: ['fly', 'aura', 'heal'] },
  demonlord: { name: '魔族王子', weapons: ['magic', 'lance'], mov: 6, grow: [75, 45, 50, 45, 50, 30, 30, 40], skills: ['fly', 'drain'] },
  // the foes
  soldier: { name: '槍兵', weapons: ['lance'], mov: 5, grow: [75, 45, 0, 40, 35, 25, 35, 10] },
  swordsman: { name: '劍兵', weapons: ['sword'], mov: 5, grow: [70, 40, 0, 50, 50, 30, 25, 10] },
  brigand: { name: '山賊', weapons: ['axe'], mov: 5, grow: [80, 50, 0, 30, 35, 20, 20, 5] },
  hunter: { name: '弓兵', weapons: ['bow'], mov: 5, grow: [70, 40, 0, 45, 40, 25, 15, 10] },
  chief: { name: '頭目', weapons: ['axe'], mov: 5, grow: [85, 55, 0, 30, 30, 25, 30, 10] },
  fox: { name: '狐妖', weapons: ['magic'], mov: 6, grow: [55, 5, 45, 40, 55, 40, 10, 35], skills: ['charm'] },
  wolf: { name: '狼妖', weapons: ['axe'], mov: 6, grow: [80, 50, 0, 35, 50, 20, 20, 10] },
  demon: { name: '魔兵', weapons: ['lance'], mov: 5, grow: [85, 55, 10, 35, 35, 15, 35, 15] },
  imp: { name: '翼魔', weapons: ['magic'], mov: 6, grow: [60, 10, 45, 40, 50, 20, 15, 35], skills: ['fly'] },
  skeleton: { name: '骷髏兵', weapons: ['sword', 'axe'], mov: 5, grow: [70, 45, 0, 40, 35, 0, 30, 20] },
  wraith: { name: '怨靈', weapons: ['magic'], mov: 5, grow: [50, 0, 45, 40, 45, 10, 10, 45], skills: ['pass', 'drain'] },
  drake: { name: '龍人', weapons: ['lance', 'breath'], mov: 5, grow: [85, 50, 20, 35, 35, 20, 40, 20] },
  wyvern: { name: '飛龍兵', weapons: ['lance'], mov: 7, grow: [80, 50, 0, 40, 40, 20, 35, 10], skills: ['fly'] },
  angel: { name: '天兵', weapons: ['lance'], mov: 6, grow: [75, 45, 20, 45, 45, 30, 35, 35], skills: ['fly'] },
  seraph: { name: '熾天使', weapons: ['magic'], mov: 6, grow: [60, 5, 50, 45, 45, 40, 20, 50], skills: ['fly'] },
  general: { name: '將軍', weapons: ['lance', 'sword', 'axe', 'magic'], mov: 5, grow: [90, 55, 40, 45, 40, 30, 45, 35], skills: ['terror'] },
};
export const STAT_NAMES = ['HP', '力量', '魔力', '技巧', '速度', '幸運', '守備', '魔防'];

// ---------- things to carry ----------
// weapons: might, hit, crit, weight, range; look: the pieces in the hand; anim: how it is swung; elem: how a spell
// looks; eff: the races or fliers it hits twice as hard; only: who alone may wield it
const W = (name, type, mt, hit, crit, wt, rng, look, anim, desc, more = {}) => ({ name, kind: 'weapon', type, mt, hit, crit, wt, rng, look, anim, desc, ...more });
export const ITEMS = {
  ironSword: W('鐵劍', 'sword', 5, 90, 0, 5, [1, 1], ['longsword'], 'slash', '最常見的劍。'),
  steelSword: W('鋼劍', 'sword', 8, 75, 0, 9, [1, 1], ['longsword:steel'], 'slash', '沉重但鋒利的劍。'),
  silverSword: W('銀劍', 'sword', 12, 80, 0, 8, [1, 1], ['longsword:silver'], 'slash', '以秘銀打造的名劍。'),
  falconBlade: W('隼旗劍', 'sword', 13, 85, 10, 7, [1, 1], ['longsword:silver'], 'slash', '隼旗騎士團長的遺劍。對魔族與鬼族威力加倍。', { eff: ['demon', 'ghost'], only: 'kael' }),
  ironDagger: W('短刀', 'sword', 3, 95, 8, 2, [1, 1], ['dagger'], 'thrust', '輕巧，容易擊中要害。'),
  steelDagger: W('鋼刃', 'sword', 6, 90, 12, 4, [1, 1], ['dagger:steel'], 'thrust', '盜賊愛用的鋼製短刃。'),
  ghostKatana: W('冥刀', 'sword', 10, 85, 15, 6, [1, 1], ['katana'], 'slash', '斬過亡魂的長刀。', { only: 'mei' }),
  rapier: W('細劍', 'sword', 9, 95, 10, 5, [1, 1], ['rapier'], 'slash', '貴族的佩劍。'),
  ironLance: W('鐵槍', 'lance', 7, 80, 0, 8, [1, 1], ['spear_iron'], 'thrust', '騎士愛用的長槍。'),
  steelLance: W('鋼槍', 'lance', 10, 70, 0, 12, [1, 1], ['spear_steel'], 'thrust', '鋼鐵打造的重槍。'),
  dragonLance: W('龍槍', 'lance', 12, 80, 5, 10, [1, 1], ['dragonspear'], 'thrust', '龍族戰士代代相傳的長槍。'),
  trident: W('魔叉', 'lance', 9, 75, 0, 10, [1, 1], ['trident_dark'], 'thrust', '魔淵鍛造的三叉戟。'),
  halberd: W('長戟', 'lance', 13, 70, 0, 15, [1, 1], ['halberd'], 'thrust', '劈刺兩用的長柄戟。'),
  ironAxe: W('鐵斧', 'axe', 8, 75, 0, 10, [1, 1], ['axe'], 'slash', '山賊常用的斧頭。'),
  steelAxe: W('鋼斧', 'axe', 11, 65, 0, 14, [1, 1], ['axe:dark'], 'slash', '黑沉沉的巨斧。'),
  scythe: W('鬼鐮', 'axe', 12, 70, 10, 12, [1, 1], ['scythe'], 'slash', '收割生魂的大鐮。'),
  mace: W('戰錘', 'axe', 10, 75, 0, 12, [1, 1], ['mace'], 'slash', '能敲碎盔甲的鐵錘。'),
  ironBow: W('鐵弓', 'bow', 6, 85, 0, 5, [2, 2], ['bow_wood', 'arrow'], 'shoot', '只能射擊兩格外的敵人。對飛行者威力加倍。', { eff: ['fly'] }),
  longbow: W('長弓', 'bow', 5, 65, 0, 9, [2, 3], ['bow_long', 'arrow'], 'shoot', '射程長達三格。對飛行者威力加倍。', { eff: ['fly'] }),
  silverBow: W('銀弓', 'bow', 10, 80, 0, 7, [2, 2], ['bow_long:silver', 'arrow'], 'shoot', '精靈工匠打造的銀弓。對飛行者威力加倍。', { eff: ['fly'] }),
  fire: W('火焰', 'magic', 5, 90, 0, 4, [1, 2], ['staff_fire'], 'spellcast', '召喚火球的魔法。', { elem: 'fire' }),
  thunder: W('雷霆', 'magic', 8, 75, 10, 6, [1, 2], ['staff_fire'], 'spellcast', '仙族的雷法，從天而降的落雷。', { elem: 'thunder' }),
  foxfire: W('狐火', 'magic', 6, 90, 5, 3, [1, 2], [], 'spellcast', '妖狐的青色鬼火。', { elem: 'foxfire' }),
  darkness: W('暗黑', 'magic', 9, 80, 0, 7, [1, 2], [], 'spellcast', '魔淵的黑暗之力。', { elem: 'dark' }),
  holy: W('聖光', 'magic', 7, 90, 5, 4, [1, 2], ['staff_fire:silver'], 'spellcast', '神族的光。對魔族與鬼族威力加倍。', { elem: 'light', eff: ['demon', 'ghost'] }),
  breath: W('龍息', 'breath', 9, 85, 0, 0, [1, 2], [], 'spellcast', '龍族的烈焰吐息。以力量計算，攻擊對方魔防。', { elem: 'breath' }),
  healStaff: { name: '治癒杖', kind: 'staff', heal: 10, look: ['staff_fire:silver'], desc: '替相鄰的同伴回復（10 + 魔力）HP。' },
  vulnerary: { name: '傷藥', kind: 'use', heal: 10, uses: 3, desc: '回復 10 HP（可用 3 次）。' },
  elixir: { name: '仙丹', kind: 'use', heal: 99, uses: 1, desc: '崑崙的仙丹，完全回復 HP。' },
  // gear: what it adds, how much speed it costs, and how it looks on a man's or a woman's body
  leather: { name: '皮甲', kind: 'armor', def: 1, spd: 0, look: { m: ['leather_m'], f: ['leather_f'] }, desc: '守備 +1。' },
  chain: { name: '鎖子甲', kind: 'armor', def: 3, spd: 1, look: { m: ['chain_m'], f: ['chain_f'] }, desc: '守備 +3，速度 -1。' },
  plate: { name: '板甲', kind: 'armor', def: 5, spd: 2, look: { m: ['plate_m', 'platelegs_m'], f: ['plate_f', 'platelegs_f'] }, desc: '守備 +5，速度 -2。' },
  darkPlate: { name: '黑鋼甲', kind: 'armor', def: 6, spd: 2, look: { m: ['plate_dark_m', 'platelegs_dark_m'], f: ['plate_dark_f', 'platelegs_dark_f'] }, desc: '守備 +6，速度 -2。' },
  goldPlate: { name: '天金甲', kind: 'armor', def: 6, res: 3, spd: 1, look: { m: ['plate_gold_m', 'platelegs_gold_m'], f: ['plate_gold_f', 'platelegs_gold_f'] }, desc: '守備 +6，魔防 +3，速度 -1。' },
  cap: { name: '皮帽', kind: 'helm', res: 1, look: { m: ['cap_leather'], f: ['cap_leather'] }, desc: '魔防 +1。' },
  ironHelm: { name: '鐵盔', kind: 'helm', def: 1, look: { m: ['helm_nasal'], f: ['helm_nasal'] }, desc: '守備 +1。' },
  legionHelm: { name: '軍盔', kind: 'helm', def: 2, look: { m: ['helm_legion'], f: ['helm_legion'] }, desc: '守備 +2。' },
  wizardHat: { name: '法師帽', kind: 'helm', res: 2, look: { m: ['wizard_purple'], f: ['wizard_purple'] }, desc: '魔防 +2。' },
  hornHelm: { name: '角盔', kind: 'helm', def: 2, look: { m: ['helm_horned'], f: ['helm_horned'] }, desc: '守備 +2。' },
  barbHelm: { name: '蠻族盔', kind: 'helm', def: 1, look: { m: ['helm_barbarian'], f: ['helm_barbarian'] }, desc: '守備 +1。' },
  darkHelm: { name: '黑鋼盔', kind: 'helm', def: 3, look: { m: ['helm_dark'], f: ['helm_dark'] }, desc: '守備 +3。' },
  goldHelm: { name: '天金盔', kind: 'helm', def: 2, res: 2, look: { m: ['helm_gold'], f: ['helm_gold'] }, desc: '守備 +2，魔防 +2。' },
  tiara: { name: '神冠', kind: 'helm', res: 3, look: { m: ['tiara_gold'], f: ['tiara_gold'] }, desc: '魔防 +3。' },
  crown: { name: '王冠', kind: 'helm', res: 2, def: 1, look: { m: ['crown_gold'], f: ['crown_gold'] }, desc: '守備 +1，魔防 +2。' },
  redCape: { name: '紅披風', kind: 'acc', avo: 5, look: { m: ['cape_red'], f: ['cape_red'] }, desc: '迴避 +5。' },
  blueCape: { name: '藍披風', kind: 'acc', res: 2, look: { m: ['cape_blue'], f: ['cape_blue'] }, desc: '魔防 +2。' },
  whiteCape: { name: '白披風', kind: 'acc', avo: 10, look: { m: ['cape_white'], f: ['cape_white'] }, desc: '迴避 +10。' },
  blackCape: { name: '黑披風', kind: 'acc', def: 1, res: 1, look: { m: ['cape_black'], f: ['cape_black'] }, desc: '守備 +1，魔防 +1。' },
  raggedCape: { name: '破披風', kind: 'acc', def: 1, look: { m: ['cape_ragged_black'], f: ['cape_ragged_black'] }, desc: '守備 +1。' },
  royalCape: { name: '紫披風', kind: 'acc', def: 2, res: 2, look: { m: ['cape_purple'], f: ['cape_purple'] }, desc: '守備 +2，魔防 +2。' },
};
// sword beats axe, axe beats lance, lance beats sword
export const BEATS = { sword: 'axe', axe: 'lance', lance: 'sword' };

// ---------- people ----------
// body: m or f; base: the pieces that never come off (skin, face, hair, clothes, wings and tails); skills: their own
export const PEOPLE = {
  kael: { name: '凱爾', race: 'human', cls: 'lord', lv: 1, body: 'm', stats: [20, 6, 2, 7, 8, 6, 5, 2], skills: ['regen'],
    base: ['body_male_light', 'head_m_light_blue', 'hair_messy1_chestnut', 'shirt_m_navy', 'pants_m_brown', 'boots_m_brown'],
    items: ['ironSword', 'vulnerary'], gear: { armor: 'leather', acc: 'redCape' } },
  lise: { name: '莉瑟', race: 'human', cls: 'archer', lv: 2, body: 'f', stats: [17, 5, 0, 8, 7, 5, 3, 2],
    base: ['body_female_light', 'head_f_light_green', 'hair_ponytail_blonde', 'tunic_f_forest', 'pants_f_tan', 'boots_f_brown'],
    items: ['ironBow', 'vulnerary'], gear: {} },
  barton: { name: '巴頓', race: 'human', cls: 'knight', lv: 4, body: 'm', stats: [25, 8, 0, 5, 2, 3, 10, 1],
    base: ['body_male_olive', 'head_m_olive_brown', 'hair_buzzcut_gray', 'beard_gray', 'shirt_m_white', 'pants_m_charcoal', 'boots_m_black'],
    items: ['ironLance'], gear: { armor: 'plate', helm: 'ironHelm' } },
  nora: { name: '諾菈', race: 'immortal', cls: 'sage', lv: 2, body: 'f', stats: [16, 1, 6, 6, 6, 4, 2, 6],
    base: ['body_female_light', 'head_f_light_purple', 'ears_elf_light', 'hair_long_violet', 'robe_f_purple', 'shoes_f_black'],
    items: ['fire'], gear: { helm: 'wizardHat' } },
  tak: { name: '塔克', race: 'human', cls: 'thief', lv: 3, body: 'm', stats: [17, 4, 0, 9, 11, 7, 3, 1],
    base: ['body_male_taupe', 'head_m_taupe_brown', 'hair_bedhead_ginger', 'vest_m_gray', 'pants_m_charcoal', 'shoes_m_black'],
    items: ['ironDagger', 'vulnerary'], gear: {} },
  hizuki: { name: '緋月', race: 'yokai', cls: 'kitsune', lv: 5, body: 'f', stats: [19, 3, 9, 8, 13, 9, 4, 8],
    base: ['tail_fox_orange', 'body_female_light', 'head_f_light_green', 'hair_long_carrot', 'ears_fox_orange', 'kimono_red', 'shoes_f_black'],
    items: ['foxfire', 'vulnerary'], gear: {} },
  mei: { name: '冥', race: 'ghost', cls: 'ghostblade', lv: 9, body: 'f', ghost: true, stats: [26, 12, 5, 15, 13, 3, 8, 10],
    base: ['body_female_pale', 'head_f_pale', 'hair_long_white', 'pants_f_black', 'boots_f_black'],
    items: ['ghostKatana'], gear: { armor: 'darkPlate' } },
  aolin: { name: '蒼鱗', race: 'dragon', cls: 'dragoon', lv: 11, body: 'm', stats: [34, 16, 6, 11, 11, 6, 14, 7],
    base: ['wings_lizard_blue', 'tail_lizard_blue', 'body_male_blue', 'head_lizard_blue', 'shirt_m_teal', 'pants_m_navy', 'boots_m_black'],
    items: ['dragonLance', 'breath'], gear: { armor: 'plate' } },
  ishia: { name: '伊希雅', race: 'celestial', cls: 'priestess', lv: 13, body: 'f', stats: [27, 4, 16, 13, 14, 15, 7, 18],
    base: ['wings_white', 'body_female_light', 'head_f_light_green', 'hair_long_platinum', 'robe_f_white', 'shoes_f_black'],
    items: ['holy', 'healStaff', 'elixir'], gear: { helm: 'tiara' } },
  zeros: { name: '賽洛斯', race: 'demon', cls: 'demonlord', lv: 15, body: 'm', stats: [38, 17, 16, 14, 16, 8, 13, 14],
    base: ['wings_bat_black', 'body_male_lavender', 'head_m_lavender', 'hair_messy1_white', 'horns_black', 'shirt_m_black', 'pants_m_black', 'boots_m_black'],
    items: ['darkness', 'trident'], gear: { acc: 'royalCape' } },
  // ----- the foes with names -----
  grak: { name: '葛拉克', race: 'human', cls: 'chief', lv: 6, body: 'm', boss: true, stats: [30, 10, 0, 6, 5, 3, 7, 1],
    base: ['body_male_amber', 'head_m_amber_green', 'beard_ginger', 'vest_m_maroon', 'pants_m_charcoal', 'boots_m_black'],
    items: ['steelAxe'], gear: { armor: 'chain', helm: 'hornHelm', acc: 'raggedCape' } },
  locke: { name: '洛克', race: 'human', cls: 'general', lv: 8, body: 'm', boss: true, stats: [34, 12, 0, 10, 8, 5, 11, 3],
    base: ['body_male_light', 'head_m_light_brown', 'hair_messy1_dark_brown', 'shirt_m_red', 'pants_m_charcoal', 'boots_m_black'],
    items: ['steelSword'], gear: { armor: 'plate', helm: 'legionHelm', acc: 'redCape' } },
  hakuya: { name: '骸牙', race: 'demon', cls: 'general', lv: 10, body: 'm', boss: true, stats: [40, 15, 5, 10, 9, 4, 13, 6],
    base: ['wings_bat_red', 'body_male_orcgreen', 'head_orc_lavender', 'horns_back_black', 'vest_m_maroon', 'pants_m_black', 'boots_m_black'],
    items: ['halberd'], gear: { armor: 'darkPlate' } },
  wuchang: { name: '無常', race: 'ghost', cls: 'general', lv: 12, body: 'm', boss: true, stats: [42, 17, 8, 12, 10, 0, 13, 12],
    base: ['body_skeleton', 'head_skeleton', 'pants_m_black'],
    items: ['scythe'], gear: { armor: 'darkPlate', acc: 'blackCape' } },
  chiyan: { name: '赤炎', race: 'dragon', cls: 'general', lv: 14, body: 'm', boss: true, stats: [48, 19, 10, 13, 11, 6, 17, 9], skills: ['fly'],
    base: ['wings_lizard_copper', 'tail_lizard_copper', 'body_male_copper', 'head_lizard_copper', 'shirt_m_red', 'pants_m_black', 'boots_m_black'],
    items: ['dragonLance', 'breath'], gear: { armor: 'darkPlate' } },
  mord: { name: '莫德', race: 'human', cls: 'general', lv: 16, body: 'm', boss: true, stats: [50, 21, 0, 15, 12, 6, 19, 8],
    base: ['body_male_light', 'head_m_light_brown', 'shirt_m_black', 'pants_m_black', 'boots_m_black'],
    items: ['halberd'], gear: { armor: 'darkPlate', helm: 'darkHelm', acc: 'blackCape' } },
  leijun: { name: '雷鈞', race: 'celestial', cls: 'general', lv: 18, body: 'm', boss: true, stats: [52, 22, 14, 17, 15, 12, 18, 16], skills: ['fly'],
    base: ['wings_gold', 'body_male_light', 'head_m_light_blue', 'shirt_m_white', 'pants_m_white', 'boots_m_black'],
    items: ['halberd', 'thunder'], gear: { armor: 'goldPlate', helm: 'goldHelm', acc: 'whiteCape' } },
  matisse: { name: '瑪蒂絲', race: 'demon', cls: 'general', lv: 19, body: 'f', boss: true, stats: [50, 10, 23, 18, 17, 10, 14, 20], skills: ['fly', 'drain'],
    base: ['wings_bat_black', 'body_female_lavender', 'head_f_lavender', 'hair_ponytail_raven', 'horns_black', 'robe_f_black', 'shoes_f_black'],
    items: ['darkness'], gear: { helm: 'tiara' } },
  victor: { name: '維克托', race: 'human', cls: 'general', lv: 22, body: 'm', boss: true, stats: [70, 24, 22, 20, 17, 10, 20, 20], skills: ['fly', 'drain'],
    base: ['wings_bat_black', 'body_male_light', 'head_m_elder_light', 'hair_messy1_white', 'horns_black', 'shirt_m_black', 'pants_m_black', 'boots_m_black'],
    items: ['rapier', 'darkness'], gear: { armor: 'darkPlate', helm: 'crown', acc: 'blackCape' } },
  // people who only speak
  taixu: { name: '太虛真人', race: 'immortal', body: 'm', base: ['body_male_light', 'head_m_elder_light', 'ears_elf_m_light', 'hair_messy1_white', 'beard_white', 'shirt_m_white', 'pants_m_white', 'cape_white'] },
  victorman: { name: '維克托', race: 'human', body: 'm', base: ['body_male_light', 'head_m_elder_light', 'hair_messy1_white', 'shirt_m_black', 'pants_m_black', 'boots_m_black', 'crown_gold', 'cape_black'] },
};

// ---------- the rank and file ----------
// a class's looks (one picked by the soldier's number), weapons and gear; base stats at level 1
const BANDITS = [
  ['body_male_bronze', 'head_m_bronze_gray', 'hair_buzzcut_black', 'beard_black', 'vest_m_brown', 'pants_m_tan', 'boots_m_brown'],
  ['body_male_light', 'head_m_light_brown', 'hair_messy1_dark_brown', 'vest_m_maroon', 'pants_m_brown', 'boots_m_black'],
  ['body_male_olive', 'head_m_olive_brown', 'hair_bedhead_black', 'beard_black', 'vest_m_gray', 'pants_m_charcoal', 'boots_m_brown'],
];
const MEN = [['body_male_light', 'head_m_light_brown'], ['body_male_olive', 'head_m_olive_brown'], ['body_male_bronze', 'head_m_bronze_gray'], ['body_male_taupe', 'head_m_taupe_brown']];
export const GENERICS = {
  brigand: { race: 'human', stats: [20, 5, 0, 1, 4, 0, 2, 0], looks: BANDITS, items: ['ironAxe'], gear: (k) => (k % 2 ? { helm: 'barbHelm' } : { armor: 'leather' }) },
  hunter: { race: 'human', stats: [17, 4, 0, 4, 4, 1, 2, 0], looks: MEN.map((m) => [...m, 'shirt_m_white', 'pants_m_brown', 'boots_m_brown']), items: ['ironBow'], gear: () => ({ helm: 'cap', armor: 'leather' }) },
  soldier: { race: 'human', stats: [21, 6, 0, 3, 3, 1, 5, 0], looks: MEN.map((m) => [...m, 'shirt_m_red', 'pants_m_charcoal', 'boots_m_black']), items: ['ironLance'], gear: () => ({ armor: 'chain', helm: 'legionHelm' }) },
  swordsman: { race: 'human', stats: [19, 5, 0, 5, 6, 2, 3, 1], looks: MEN.map((m) => [...m, 'shirt_m_red', 'pants_m_charcoal', 'boots_m_black']), items: ['ironSword'], gear: () => ({ armor: 'leather', helm: 'ironHelm' }) },
  fox: { race: 'yokai', body: 'f', stats: [17, 1, 5, 4, 7, 3, 2, 4], looks: [['tail_fox_white', 'body_female_light', 'head_f_light_green', 'hair_long_white', 'ears_fox_white', 'kimono_white', 'shoes_f_black'], ['tail_fox_orange', 'body_female_light', 'head_f_amber_brown', 'hair_long_carrot', 'ears_fox_orange', 'kimono_red', 'shoes_f_black']], items: ['foxfire'], gear: () => ({}) },
  wolf: { race: 'yokai', stats: [22, 6, 0, 3, 6, 1, 3, 1], looks: [['body_male_fur', 'head_wolf_brown', 'vest_m_brown', 'pants_m_tan', 'boots_m_brown']], items: ['ironAxe'], gear: () => ({}) },
  demon: { race: 'demon', stats: [24, 7, 1, 3, 3, 0, 5, 2], looks: [['body_male_orcgreen', 'head_orc_lavender', 'horns_back_black', 'vest_m_maroon', 'pants_m_black', 'boots_m_black'], ['body_male_orcgreen', 'head_orc_green', 'horns_back_black', 'vest_m_gray', 'pants_m_black', 'boots_m_black']], items: ['trident'], gear: (k) => (k % 2 ? { armor: 'chain' } : {}) },
  imp: { race: 'demon', stats: [18, 1, 5, 4, 6, 1, 2, 4], looks: [['wings_bat_red', 'body_male_lavender', 'head_m_lavender', 'horns_black', 'shirt_m_black', 'pants_m_black', 'boots_m_black']], items: ['darkness'], gear: () => ({}) },
  skeleton: { race: 'ghost', stats: [20, 6, 0, 4, 4, 0, 4, 3], looks: [['body_skeleton', 'head_skeleton']], items: ['ironSword'], gear: (k) => (k % 2 ? { armor: 'chain' } : { helm: 'ironHelm' }), alt: ['scythe'] },
  wraith: { race: 'ghost', body: 'f', ghost: true, stats: [16, 0, 5, 4, 5, 0, 1, 6], looks: [['body_female_pale', 'head_f_pale', 'hair_long_white', 'robe_f_black', 'shoes_f_black']], items: ['darkness'], gear: () => ({}) },
  drake: { race: 'dragon', stats: [25, 7, 3, 3, 3, 1, 6, 2], looks: [['tail_lizard_green', 'body_male_green', 'head_lizard_green', 'pants_m_brown', 'boots_m_brown']], items: ['ironLance', 'breath'], gear: () => ({ armor: 'leather' }) },
  wyvern: { race: 'dragon', stats: [23, 7, 0, 4, 5, 1, 5, 1], looks: [['wings_lizard_green', 'tail_lizard_green', 'body_male_green', 'head_lizard_green', 'pants_m_brown', 'boots_m_brown']], items: ['steelLance'], gear: () => ({ armor: 'chain' }) },
  angel: { race: 'celestial', stats: [22, 7, 3, 5, 6, 3, 5, 5], looks: [['wings_gold', 'body_male_light', 'head_m_light_blue', 'pants_m_white', 'boots_m_black']], items: ['halberd'], gear: () => ({ armor: 'goldPlate', helm: 'goldHelm' }) },
  seraph: { race: 'celestial', body: 'f', stats: [18, 1, 6, 5, 6, 4, 2, 7], looks: [['wings_white', 'body_female_light', 'head_f_light_green', 'hair_long_platinum', 'robe_f_white', 'shoes_f_black']], items: ['holy'], gear: () => ({ helm: 'tiara' }) },
};
