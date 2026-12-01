// The story: the nine chapters drawn by hand (story2.js has the thirty-six between them). Each is a map (letters for the ground, digits for its height), who stands where, what
// is said before, during and after, and what changes in the party when it is won.
//
// A thousand years ago the seven races (神 celestials, 仙 immortals, 人 humans, 妖 yokai, 龍 dragons, 鬼 the dead,
// 魔 demons) fought the Rift War. Six of them swore the Falcon Banner pact and sealed the demons' abyss; the pact's
// knights, the Falcon Banner order, took men and women of every race. Ten years ago Chancellor Victor of Avard had the
// order slaughtered and blamed the dragons; he means to open the abyss and make humans masters of all. Kael, raised
// in a border village, is the son of the order's last commander, a human, and a dragon princess.

// themes: how a chapter's letters are painted (tools/tiles terrains), and a colour over everything
const THEMES = {
  village: { base: 'grass', legend: { '.': 'grass', H: 'grass', f: 'grass', ',': 'dirt', V: 'dirt', w: 'water', b: 'water', F: 'floor:stone', '#': 'wall:stone', m: 'grass', C: 'grass' }, order: ['dirt', 'water', 'floor:stone', 'wall:stone'] },
  forest: { base: 'grass', legend: { '.': 'grass', f: 'grass', ',': 'dirt', m: 'dirt', F: 'floor:stone', w: 'water', b: 'water', C: 'grass' }, order: ['dirt', 'water', 'floor:stone'], tint: 'night' },
  mountain: { base: 'grass', legend: { '.': 'grass', f: 'grass', ',': 'dirt', m: 'dirt', k: 'floor:slab', T: 'floor:slab', '#': 'wall:white', C: 'grass' }, order: ['dirt', 'floor:slab', 'wall:white'], tint: 'snow' },
  nether: { base: 'darkdirt', legend: { '.': 'darkdirt', g: 'darkdirt', k: 'floor:stone', F: 'floor:stone', w: 'murk', b: 'murk', C: 'darkdirt' }, order: ['murk', 'floor:stone'], tint: 'mist' },
  canyon: { base: 'sand', legend: { '.': 'sand', s: 'sand', m: 'rock', l: 'lava', T: 'floor:flag', C: 'sand' }, order: ['rock', 'lava', 'floor:flag'], tint: 'dusk' },
  capital: { base: 'grass', legend: { '.': 'grass', ',': 'floor:cobble', k: 'floor:tiles', T: 'floor:tiles', p: 'floor:tiles', F: 'water', f: 'grass', '#': 'wall:stone', C: 'floor:cobble' }, order: ['floor:cobble', 'floor:tiles', 'water', 'wall:stone'] },
  sky: { base: 'void', legend: { v: 'void', c: 'floor:slab', k: 'floor:flag', T: 'floor:flag', b: 'floor:plank', C: 'floor:slab' }, order: ['floor:slab', 'floor:flag', 'floor:plank'], tint: 'sky' },
  abyss: { base: 'darkdirt', legend: { '.': 'darkdirt', ',': 'dirt', m: 'rock', l: 'lava', k: 'floor:slate', T: 'floor:slate', p: 'floor:slate', '#': 'wall:cave', v: 'hole', b: 'floor:plank', C: 'darkdirt' }, order: ['dirt', 'rock', 'lava', 'hole', 'floor:slate', 'floor:plank', 'wall:cave'], tint: 'abyss' },
};

const HAND = [
  // ======================================================================== 1
  {
    title: '第一章　邊境的烽火', goal: '擊敗山賊頭目 葛拉克', theme: THEMES.village, music: ['village', 'battle', 'danger'],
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
    hm: [
      '0000000000000000022222',
      '0000000000000000022222',
      '0000000000000000022222',
      '0000000000000000022222',
      '0000000000000000001110',
      '0000000000000000011100',
      '0000000000000000000011',
      '0000000000000000001111',
      '0000000000000000111100',
      '0000000000000000011000',
      '0000000000000000000000',
      '0000000000000000000000',
      '0000000000000000000000',
      '0000000000000000000000',
      '0000000000000000000000',
      '0000000000000000000000',
    ],
    houses: [{ x: 1, y: 6, w: 3 }, { x: 6, y: 9, w: 3 }],
    slots: [[4, 12], [3, 12], [5, 11], [4, 13], [2, 12], [3, 13]],
    join: ['kael', 'lise', 'barton', 'nora'],
    // [who or class, x, y, level, ai]  ai: charge (comes at you), wait (comes once you are near), stay (holds its square)
    enemies: [
      ['brigand', 13, 6, 2, 'charge'], ['brigand', 14, 8, 1, 'charge'], ['hunter', 15, 4, 2, 'charge'],
      ['brigand', 16, 11, 2, 'wait'], ['brigand', 18, 7, 3, 'wait'], ['hunter', 20, 4, 3, 'wait'],
      ['brigand', 19, 3, 3, 'stay'], ['grak', 19, 1, 6, 'stay'], ['tak', 13, 12, 3, 'stay'],
    ],
    reinforce: [{ turn: 4, units: [['brigand', 21, 9, 2, 'charge'], ['brigand', 21, 10, 2, 'charge']], say: [['grak', '還在磨蹭什麼！再派人過去，把村子燒了！']] }],
    supply: ['chain', 'cap', 'ironLance', 'vulnerary'],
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
      ['#', '千年前，七大種族——神、仙、人、妖、龍、鬼、魔，爆發了「天裂之戰」。'],
      ['#', '六族立下「隼旗之誓」，聯手將魔族封入魔淵。'],
      ['#', '守護誓約的「隼旗騎士團」不分種族，世代守望著和平。'],
      ['#', '然而十年前，騎士團在一夜之間覆滅。人們說，是龍族背叛了誓約。'],
      ['#', '艾瓦德王國・北方邊境，霜溪村。'],
    ],
    opening: [
      ['lise', '凱爾！北邊的橋那裡冒煙了！是黑牙幫！'],
      ['kael', '又是他們……這次居然衝著村子來。'],
      ['barton', '凱爾，村裡能戰鬥的只有我們幾個。這是你第一次指揮——記住，一個都不許倒下。'],
      ['nora', '我只是借住在這裡的旅行法師……不過，火焰魔法對付山賊應該很管用。'],
      ['kael', '好！大家跟我來，把黑牙幫趕出霜溪！'],
      ['lise', '咦？森林裡那個人……看起來不像山賊，反倒像是被逼著來的。'],
      ['barton', '凱爾，或許可以去跟他「對話」。還有，北邊要塞在高地上——從高處攻擊會比較有利，小心他們的弓手。'],
    ],
    bossTalk: { grak: [['grak', '哈！一群村夫也想擋我黑牙幫？給我把他們剁了！']] },
    bossDeath: [['grak', '可惡……那個紅披風的小子……難道是……隼旗的……']],
    ending: [
      ['lise', '山賊都逃走了！我們贏了，凱爾！'],
      ['tak', '我妹妹被關在要塞的地窖裡……太好了，她沒事！'],
      ['barton', '……凱爾，你來看看這個。葛拉克身上的信。'],
      ['kael', '上面蓋的是……王國宰相的印？「找出隼旗的遺孤，不論死活」……'],
      ['barton', '看來是時候告訴你了。你的父親雷恩，正是隼旗騎士團的團長。'],
      ['kael', '我的……父親？'],
      ['barton', '至於你的母親……等我們活著離開這裡再說吧。宰相的追兵很快就會到，我們必須在天亮前出發。'],
      ['nora', '往北穿過妖狐之森，是唯一的路。……看來我的旅行，要多幾個同伴了呢。'],
    ],
    after: { join: ['tak'] },
  },
  // ======================================================================== 2
  {
    title: '第二章　妖狐之森', goal: '擊敗追兵隊長 洛克', theme: THEMES.forest, music: ['village', 'battle', 'danger'],
    map: [
      'ffff..ff..fff...FFff',
      'fff..fff..ff....FFff',
      'ff...f.....f..ff...f',
      'f..ff..mmm.....f....',
      '...ff.mFFFm..ff.....',
      '......mF.Fm...ff..ff',
      '..ff..mm.mm.....,,ff',
      '.fff.........,,,,..f',
      '..f...ff..,,,,..ff..',
      '......ff.,,.....fff.',
      '..,,,,..,,...ff.....',
      ',,,..ff,,....fff..ff',
      '....fff.....ff....ff',
      '..ff....ff........ff',
    ],
    hm: [
      '00000000000000001111',
      '00000000000000001111',
      '00000000000000011000',
      '00000001110000000000',
      '00000012221000000000',
      '00000012221000000000',
      '00000011111000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[2, 11], [1, 11], [3, 11], [0, 11], [1, 12], [2, 12], [3, 10], [0, 12]],
    enemies: [
      ['soldier', 12, 9, 4, 'charge'], ['swordsman', 10, 8, 4, 'charge'], ['hunter', 15, 7, 4, 'charge'],
      ['soldier', 14, 4, 5, 'wait'], ['hunter', 17, 2, 5, 'wait'], ['locke', 16, 1, 8, 'stay'],
      ['fox', 5, 4, 4, 'charge'], ['wolf', 3, 6, 4, 'charge'], ['fox', 11, 2, 5, 'wait'], ['wolf', 12, 12, 4, 'charge'],
      ['fox', 7, 4, 5, 'stay'], ['hizuki', 8, 5, 5, 'stay'],
    ],
    reinforce: [{ turn: 3, units: [['soldier', 0, 13, 4, 'charge'], ['swordsman', 1, 13, 4, 'charge']], say: [['locke', '從後面包抄！別讓隼旗的餘孽逃進森林深處！']] }],
    supply: ['ironLance', 'vulnerary'],
    villages: {},
    talks: {
      'tak>hizuki': [
        ['hizuki', '人類……又是人類！燒了我們的森林還不夠嗎！'],
        ['tak', '等等！妳是……小時候我在森林裡迷路，是妳把我送出去的那隻狐狸？'],
        ['hizuki', '……你是那個哭哭啼啼的小鬼？哼，早知道就讓狼把你吃了。'],
        ['tak', '放火燒森林的是宰相的兵，不是我們！而且妳的族人眼睛發紅……他們被什麼東西迷住了吧？'],
        ['hizuki', '……是那些士兵點的黑色香。我聞得出來，那是魔族的味道。'],
        ['hizuki', '好吧，我暫時相信你。但只要你敢背叛我，我就用狐火把你燒成灰。'],
        ['tak', '嘿嘿，那我可得小心點了。'],
      ],
      'kael>hizuki': [
        ['hizuki', '別過來，人類！'],
        ['kael', '我們不是來燒森林的。那些士兵在追殺我們——他們也是妳的敵人。'],
        ['hizuki', '……你身上有龍的氣味。奇怪的人類。好吧，敵人的敵人，暫時是朋友。'],
      ],
    },
    intro: [
      ['#', '逃離霜溪村的第三天。一行人踏入了傳說中妖狐棲息的森林。'],
      ['#', '這裡是人類的禁地。百年來，踏入森林的人很少能活著出來。'],
    ],
    opening: [
      ['tak', '喂喂……這森林怎麼到處都是燒焦的樹？'],
      ['nora', '是人為的火。而且……空氣裡有魔族的氣息。'],
      ['lise', '魔族？那不是只存在於傳說裡的東西嗎？'],
      ['nora', '……其實，有件事一直沒告訴大家。'],
      ['nora', '我不是普通的旅行法師。我是崑崙山的仙族——奉師父之命下山，觀察人間的變化。'],
      ['kael', '仙族？難怪妳的耳朵……我還以為是帽子壓的。'],
      ['nora', '師父說過，隼旗之誓正在崩壞。凱爾，你身上流著的血，或許就是關鍵。'],
      ['locke', '找到了！隼旗的餘孽！宰相大人有令，一個不留！'],
      ['barton', '是王國騎士團的洛克……連他都被宰相收買了嗎！'],
      ['hizuki', '人類……竟敢在我的森林裡撒野。狐族的同胞們，把他們全部趕出去！'],
      ['lise', '連妖狐都衝著我們來了！'],
      ['tak', '等等，那隻紅色的狐狸……我好像在哪裡見過。'],
    ],
    bossTalk: { locke: [['locke', '雷恩的兒子……你父親也是這麼天真，以為人能和怪物和平共處。'], ['kael', '你們才是怪物！']] },
    bossDeath: [['locke', '宰相大人……會打開……魔淵……你們……全都……']],
    ending: [
      ['hizuki', '森林裡的黑香都熄了。族人們恢復清醒了……謝謝你們。'],
      ['tak', '嘿，那妳要不要跟我們走？外面的世界可好玩了。'],
      ['hizuki', '誰要跟你走啊！……不過，那些人類士兵說要「打開魔淵」。如果魔族復活，森林也會毀滅。'],
      ['hizuki', '我就跟著你們，看看人類到底值不值得相信。……特別是你，小鬼。'],
      ['nora', '魔淵……師父說得沒錯。我們得盡快趕到崑崙山。'],
      ['barton', '崑崙山在北方雪嶺之上。那裡的仙族一定知道該怎麼阻止宰相。'],
    ],
    after: { join: ['hizuki'] },
  },
  // ======================================================================== 3
  {
    title: '第三章　崑崙仙山', goal: '擊敗魔將 骸牙', theme: THEMES.mountain, music: ['village', 'battle2', 'danger'],
    map: [
      'mmmm###kkTkk###mmmmm',
      'mmm..##kkkkk##..mmmm',
      'mm.....k.k.k.....mmm',
      'm...ff.........ff..m',
      'm..fff..mmmm...fff.m',
      '..ff...mm..mm....f..',
      '......mm....mm......',
      '..,,,,,..ff...,,,,..',
      '.,,..ff.fff...ff..,.',
      '.,..fff..f......f.,.',
      '.,,.....mmmm.....,,.',
      '..,,..mm....mm..,,..',
      '...,,,,......,,,,...',
      'mm....,,,,,,,,....mm',
    ],
    hm: [
      '33333333333333333333',
      '33333333333333333333',
      '33333333333333333333',
      '33333333333333333333',
      '33333333333333333333',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '01100000111100000110',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[8, 13], [9, 13], [10, 13], [11, 13], [7, 12], [12, 12], [9, 12], [10, 12], [8, 12]],
    enemies: [
      ['demon', 4, 11, 6, 'charge'], ['demon', 15, 11, 6, 'charge'], ['imp', 9, 7, 6, 'charge'], ['imp', 12, 6, 7, 'charge'],
      ['wolf', 3, 7, 6, 'charge'], ['demon', 16, 7, 7, 'wait'], ['demon', 3, 4, 7, 'wait'], ['imp', 16, 3, 7, 'wait'],
      ['demon', 8, 1, 8, 'stay'], ['demon', 11, 1, 8, 'stay'], ['hakuya', 9, 0, 10, 'stay'],
    ],
    reinforce: [{ turn: 4, units: [['imp', 0, 5, 7, 'charge'], ['imp', 19, 5, 7, 'charge']], say: [['hakuya', '翼魔隊，從兩側夾擊！把仙族的老頭子和那個混血的小鬼一起撕碎！']] }],
    supply: ['vulnerary', 'longbow'],
    villages: {},
    talks: {
      'tak>hizuki': [['tak', '喂，緋月，妳怕冷嗎？我的外套可以借妳喔。'], ['hizuki', '狐狸有毛皮，笨蛋。……不過，謝了。']],
    },
    intro: [
      ['#', '崑崙山。終年積雪的仙境，仙族隱居千年的聖地。'],
      ['#', '然而一行人抵達時，山門已被戰火包圍。'],
    ],
    opening: [
      ['nora', '怎麼會……魔族已經攻上崑崙了！'],
      ['taixu', '諾菈……妳回來了。還帶著……隼旗的血脈。'],
      ['nora', '師父！您受傷了！'],
      ['taixu', '無妨。聽好，孩子們。維克托宰相與魔族締結了契約——用人類的霸權，換取魔淵的開啟。'],
      ['taixu', '十年前，他屠滅了隼旗騎士團，因為騎士團是七族誓約最後的守護者。'],
      ['kael', '那我父親……'],
      ['taixu', '雷恩至死都守護著誓約。而你的母親瑟菈，是龍族的公主。人與龍之子——你的血，能重新喚醒隼旗之誓。'],
      ['barton', '……是的。我答應過雷恩，要瞞著你，讓你像普通人一樣長大。對不起，凱爾。'],
      ['kael', '……現在不是說這個的時候。先把魔族趕下山！'],
      ['taixu', '山路分上下兩層，下層只有兩側的坡道能上去。善用高地——從上往下打，敵人很難還手。'],
    ],
    bossTalk: { hakuya: [['hakuya', '仙族的老頭子已經不行了！混血的小鬼，你的血會是打開魔淵最好的祭品！']] },
    bossDeath: [['hakuya', '哈……哈哈……魔淵之門……已經在動了……你們……阻止不了……']],
    ending: [
      ['nora', '師父！撐著點！'],
      ['taixu', '諾菈……仙族活得太久，總以為可以只當旁觀者……是為師錯了。'],
      ['taixu', '這是崑崙的雷法，還有「縮地瞬移」之術。帶著它們，和這些凡人一起……守護人間吧。'],
      ['nora', '師父……'],
      ['taixu', '凱爾……去冥河吧。隼旗騎士團的亡魂……還被困在那裡……她……會告訴你……真相……'],
      ['#', '太虛真人在漫天飛雪中，化為點點靈光，消散於天地之間。'],
      ['nora', '……我發誓，不會再只是旁觀了。'],
      ['barton', '冥河……「她」……難道是……'],
    ],
    after: { items: { nora: ['thunder'] }, skills: { nora: ['blink'] }, supply: ['elixir', 'silverBow'] },
  },
  // ======================================================================== 4
  {
    title: '第四章　冥河渡口', goal: '擊敗鬼將 無常', theme: THEMES.nether, music: ['sad', 'battle2', 'danger'],
    map: [
      'gg.g..g.kFFk.g..g.gg',
      'g..g.g..kkkk..g.g..g',
      '.g...g........g.....',
      '..g.....g..g.....g..',
      '...........g........',
      'wwwwbbwwwkkwwwbbwwww',
      'wwwwbbwwwkkwwwbbwwww',
      'wwwwbbwwwkkwwwbbwwww',
      '...........g........',
      '.g....g.......g...g.',
      '....g.....g.........',
      '..g.........g....g..',
      '......g.............',
      'g...........g......g',
    ],
    hm: [
      '11111111222211111111',
      '11111111222211111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[8, 13], [9, 13], [10, 13], [11, 13], [7, 12], [12, 12], [9, 12], [10, 12], [8, 12], [11, 12]],
    enemies: [
      ['skeleton', 5, 10, 8, 'charge'], ['skeleton', 14, 9, 8, 'charge'], ['wraith', 3, 3, 8, 'wait'], ['wraith', 16, 3, 8, 'wait'],
      ['skeleton', 4, 4, 9, 'wait'], ['skeleton', 15, 4, 9, 'wait'], ['skeleton', 6, 1, 9, 'wait'], ['skeleton', 13, 2, 9, 'wait'],
      ['wraith', 9, 3, 9, 'wait'], ['mei', 9, 6, 9, 'stay'], ['wuchang', 9, 0, 12, 'stay'],
    ],
    reinforce: [{ turn: 3, units: [['wraith', 0, 8, 8, 'charge'], ['wraith', 19, 8, 8, 'charge']], say: [['wuchang', '活人的氣息……真是美味。亡魂們，把他們拖進冥河！']] }],
    supply: ['vulnerary', 'steelLance'],
    villages: {},
    talks: {
      'kael>mei': [
        ['mei', '……活人。離開這裡。我的劍……不受我控制。'],
        ['kael', '妳身上的盔甲……是隼旗騎士團的紋章！'],
        ['mei', '你的眼睛……和團長一模一樣。你是……雷恩的兒子？'],
        ['mei', '十年前那一夜，維克托帶著魔族偷襲了騎士團的營地。我們不是輸給龍族，是輸給了背叛。'],
        ['mei', '我死後，靈魂被無常用鎖魂咒困在這裡，成了他的傀儡……'],
        ['kael', '那就讓我斬斷那個詛咒。跟我們一起走吧！'],
        ['mei', '……你的聲音，讓鎖鏈鬆開了。好。這一次，我要為騎士團討回公道。'],
      ],
      'barton>mei': [
        ['barton', '冥……真的是妳……'],
        ['mei', '巴頓？你變老了……鬍子都白了。'],
        ['barton', '十年了。我每一天都在想，那天晚上如果我在妳身邊……'],
        ['mei', '傻瓜。你答應過團長要保護那孩子，你做到了。我很驕傲。'],
        ['barton', '這次換我保護妳。……不管妳是活人還是亡魂。'],
        ['mei', '……鎖鏈斷了。巴頓，讓我跟你們一起戰鬥。'],
      ],
    },
    intro: [
      ['#', '冥河。生者與死者的交界。'],
      ['#', '霧中傳來渡船的鈴聲，河面上漂浮著無數亡魂的燈火。'],
    ],
    opening: [
      ['hizuki', '好冷……這裡全都是死人的氣味。'],
      ['tak', '妳、妳不是說狐狸不怕冷嗎……'],
      ['nora', '是鬼族的領域。骷髏和怨靈不怕刀劍——但它們畏懼光與火。'],
      ['barton', '……那座渡口上的人影。不，不可能……'],
      ['kael', '巴頓？'],
      ['barton', '那件盔甲……是冥。隼旗騎士團的副團長，也是……我曾經發誓要娶的人。'],
      ['wuchang', '喀喀喀……又來了活人。正好，我的亡魂軍隊還缺幾個新兵。'],
      ['wuchang', '那個女騎士是我最得意的傀儡。想救她？先問問她的劍答不答應！'],
      ['lise', '凱爾、巴頓先生，去跟渡口上的那個人「對話」吧！'],
    ],
    bossTalk: { wuchang: [['wuchang', '鎖魂咒是維克托大人親手交給我的！你們以為斬得斷嗎！']] },
    bossDeath: [['wuchang', '不……我的靈魂……要回到……冥河……底……']],
    ending: [
      ['mei', '無常消失了，被他困住的亡魂們……終於可以去轉世了。'],
      ['barton', '那妳呢，冥？'],
      ['mei', '我還不能走。在親眼看見維克托倒下之前，我的靈魂不會安息。'],
      ['mei', '凱爾，聽好。十年前，龍族被栽贓成兇手。你的母親瑟菈，是被維克托的魔族刺客殺死的。'],
      ['mei', '龍族至今以為是人類背叛了瑟菈公主……他們恨透了人類。'],
      ['kael', '母親……'],
      ['nora', '要解開誤會，只能去龍骨峽谷，面見龍族。'],
      ['hizuki', '去龍族的地盤？那些傢伙脾氣可比狐狸壞多了。'],
      ['kael', '就算這樣，我也要去。我想知道……母親是什麼樣的人。'],
    ],
    after: { join: ['mei'] },
  },
  // ======================================================================== 5
  {
    title: '第五章　龍骨峽谷', goal: '擊敗墮龍長老 赤炎', theme: THEMES.canyon, music: ['sad', 'battle2', 'danger'],
    map: [
      'mmm....sss..mm..TT.m',
      'mm..ss.....mm...TT..',
      'm..ss..ll..m....mm..',
      '...s..lll......ss...',
      '..ss..ll...ss..s....',
      '.....ll...sss......m',
      'mm..ll....s....mmm..',
      'm..ll..ss....mm.....',
      '..ll..ss..........s.',
      '...l...s..mm...ss...',
      'ss....ss..m...ss....',
      '.s........m.....s..m',
      '...ss.........ss..mm',
      '....s.....ss.....mmm',
    ],
    hm: [
      '11000000000012223322',
      '10000000000012223322',
      '10000000000012222222',
      '00000000000012222222',
      '00000000000012222222',
      '00000000000012222222',
      '11000000000011111111',
      '10000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000001',
      '00000000000000000011',
      '00000000000000000111',
    ],
    slots: [[1, 12], [2, 12], [0, 12], [1, 13], [2, 13], [3, 13], [0, 13], [2, 11], [3, 12], [0, 11]],
    enemies: [
      ['wyvern', 14, 8, 10, 'charge'], ['wyvern', 3, 9, 10, 'charge'], ['drake', 8, 9, 10, 'charge'], ['drake', 17, 9, 10, 'charge'],
      ['drake', 11, 4, 11, 'wait'], ['drake', 15, 3, 11, 'wait'], ['wyvern', 18, 1, 11, 'wait'], ['drake', 14, 1, 11, 'stay'],
      ['aolin', 9, 3, 11, 'wait'], ['chiyan', 16, 0, 14, 'stay'],
    ],
    reinforce: [{ turn: 3, units: [['wyvern', 19, 6, 10, 'charge'], ['wyvern', 19, 7, 10, 'charge']], say: [['chiyan', '殺了人類！殺了害死瑟菈公主的人類！']] }],
    supply: ['vulnerary', 'silverSword'],
    villages: { '19,11': { items: ['goldHelm'], say: [['#', '在岩縫裡發現了一頂古老的頭盔。']] } },
    talks: {
      'kael>aolin': [
        ['aolin', '人類……竟敢踏入龍骨峽谷！我蒼鱗今天就替瑟菈姑姑報仇！'],
        ['kael', '瑟菈……是我的母親。'],
        ['aolin', '胡說！姑姑怎麼可能和人類生下孩子……'],
        ['aolin', '……等等。這股氣息……你身上有龍族王家的血。你真的是……'],
        ['kael', '殺死母親的不是人類，是宰相維克托的魔族刺客。冥親眼看見了一切。'],
        ['aolin', '十年來……我們恨錯了對象？那赤炎長老說的都是……'],
        ['aolin', '長老的眼睛也在發紅……和魔族一樣！表弟……我跟你一起去問個明白！'],
      ],
      'hizuki>aolin': [['hizuki', '喂，大蜥蜴。'], ['aolin', '……妳叫誰蜥蜴？臭狐狸。'], ['hizuki', '嘻嘻，叫的就是你。']],
    },
    intro: [
      ['#', '龍骨峽谷。上古巨龍的遺骨化為山脈，熔岩在裂谷中流淌。'],
      ['#', '這裡是龍族的故鄉，也是人類絕不能踏入的地方。'],
    ],
    opening: [
      ['lise', '好熱……地上的裂縫裡全都是熔岩。'],
      ['nora', '熔岩只有會飛的人才能越過。小心那些飛龍兵——它們可以直接飛過裂谷。'],
      ['lise', '飛在天上的敵人，就交給我的弓吧！弓箭對飛行的敵人特別有效。'],
      ['chiyan', '人類的氣味……竟然還敢來！十年前你們害死了瑟菈公主，今天就用血來償還！'],
      ['mei', '那是誤會！殺死公主的是維克托！'],
      ['chiyan', '住口，亡靈！維克托大人……不，人類全都是一樣的！'],
      ['nora', '那位長老的眼睛……和妖狐之森的狐妖一樣。他被魔族的力量侵蝕了。'],
      ['kael', '那個藍色的龍騎士……他的眼神很清澈。或許可以跟他談談。'],
    ],
    bossTalk: { chiyan: [['chiyan', '燒吧！把人類燒得一乾二淨！'], ['kael', '長老，請醒醒！母親不會希望看見這樣的龍族！']] },
    bossDeath: [['chiyan', '我……做了什麼……那股聲音……是魔族……的……瑟菈……原諒我……']],
    ending: [
      ['aolin', '長老身上的魔氣散了……他說，十年前有人給了他一顆黑色的龍珠，從此他就聽見了復仇的聲音。'],
      ['kael', '又是維克托……'],
      ['#', '那一刻，凱爾的胸口湧出一股炙熱的力量。'],
      ['kael', '這是……什麼？身體裡……有什麼在燃燒……'],
      ['aolin', '是龍魂！龍族王家的血覺醒了！表弟，你果然是姑姑的孩子。'],
      ['aolin', '姑姑和你父親……人與龍，被兩族都詛咒的愛。可他們到最後都沒有後悔。'],
      ['kael', '……我會守護他們想守護的東西。'],
      ['barton', '凱爾，雷恩的佩劍「隼旗劍」被維克托收在王都的寶物庫裡。該回王都了。'],
      ['aolin', '龍族的戰士們會在峽谷外待命。等你的號令，表弟。'],
    ],
    after: { join: ['aolin'], skills: { kael: ['dragonsoul'] } },
  },
  // ======================================================================== 6
  {
    title: '第六章　王都之亂', goal: '擊敗黑騎士 莫德，壓制王座', seize: [9, 0], theme: THEMES.capital, music: ['sad', 'battle', 'danger'],
    map: [
      '###kkkkkkTkkkkkk####',
      '###kpkkpkkkpkkpk####',
      '###kkkkkkkkkkkkk####',
      '###kpkkpkkkpkkpk####',
      '#########kk#########',
      '##..,,,,,,,,,,,,..##',
      '##..,..f....f..,..##',
      '....,..........,....',
      '..C.,,,,,,,,,,,,.C..',
      '....,....kk....,....',
      '##..,...kFFk...,..##',
      '##..,....kk....,..##',
      '....,,,,,,,,,,,,....',
      '........,,,,........',
    ],
    hm: [
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222211222222222',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[8, 13], [9, 13], [10, 13], [11, 13], [7, 13], [12, 13], [8, 12], [9, 12], [10, 12], [11, 12]],
    enemies: [
      ['soldier', 5, 8, 12, 'charge'], ['soldier', 14, 8, 12, 'charge'], ['swordsman', 9, 7, 12, 'charge'], ['hunter', 3, 6, 12, 'charge'],
      ['hunter', 16, 6, 12, 'charge'], ['swordsman', 6, 10, 12, 'charge'], ['soldier', 9, 5, 13, 'wait'], ['soldier', 10, 5, 13, 'wait'],
      ['swordsman', 5, 2, 13, 'wait'], ['swordsman', 14, 2, 13, 'wait'], ['hunter', 6, 1, 13, 'stay'], ['hunter', 12, 1, 13, 'stay'],
      ['mord', 9, 0, 16, 'stay'],
    ],
    reinforce: [{ turn: 4, units: [['soldier', 0, 7, 12, 'charge'], ['soldier', 19, 7, 12, 'charge'], ['swordsman', 0, 12, 12, 'charge']], say: [['mord', '城門的守備隊在幹什麼！全部給我壓上去！']] }],
    supply: ['vulnerary', 'vulnerary'],
    villages: {
      '2,8': { items: ['falconBlade'], say: [['barton', '這個箱子……是寶物庫的箱子！裡面是……雷恩的劍！'], ['kael', '隼旗劍……父親，我會用它守護誓約。']] },
      '17,8': { items: ['legionHelm', 'elixir'], say: [['#', '在箱子裡找到了軍盔和仙丹。']] },
    },
    talks: {
      'aolin>kael': [['aolin', '表弟，人類的城真大啊。'], ['kael', '等這一切結束，我帶你好好逛逛。'], ['aolin', '……說好了。']],
      'mei>barton': [['mei', '巴頓，你還記得嗎？我們就是在這座王城的廣場上受封成為騎士的。'], ['barton', '當然記得。那天妳穿著新的盔甲，笑得比太陽還亮。'], ['mei', '……那我今天也要笑著戰鬥。']],
    },
    intro: [
      ['#', '艾瓦德王都。'],
      ['#', '國王臥病多年，宰相維克托以國王之名統治著王國。'],
      ['#', '城中，關於「隼旗叛軍」的通緝令貼滿了每一面牆。'],
    ],
    opening: [
      ['victorman', '終於來了，雷恩的兒子。你的眼睛，和那個背叛人類的男人一模一樣。'],
      ['kael', '維克托！你殺了我的父親和母親！'],
      ['victorman', '背叛？不，我是在拯救人類。神高高在上、仙冷眼旁觀、龍族與妖族強大無比……人類只是被施捨著活下來的弱者。'],
      ['victorman', '二十年前，我的妻子死在「龍族」的爪下。從那天起我就明白——只有讓人類站在萬族之上，人才能活得有尊嚴。'],
      ['mei', '那場襲擊……也是魔族偽裝的吧！你被魔族利用了，維克托！'],
      ['victorman', '……那又如何？只要魔淵之力能為我所用。莫德，這裡交給你了。'],
      ['#', '維克托的身影消失在黑霧之中。'],
      ['barton', '他逃向魔淵了……凱爾，先拿下王城，救出國王！'],
      ['barton', '王座在城堡的高台上。打倒莫德之後，讓凱爾站上王座，就能「壓制」王城。'],
      ['tak', '廣場兩邊的箱子看起來很可疑……說不定是寶物庫流出來的東西！'],
    ],
    bossTalk: { mord: [['mord', '我只效忠宰相大人。他給了我力量——就算是魔族的力量也無所謂！']] },
    bossDeath: [['mord', '宰相大人……我……先走一步了……']],
    ending: [
      ['@', '國王', '雷恩之子……謝謝你。我老糊塗了，竟讓維克托把王國帶向毀滅……'],
      ['kael', '陛下，維克托逃向魔淵了。他想打開封印。'],
      ['@', '國王', '魔淵的封印，由天上的神族看守。若神族認為人類背棄了誓約……他們不會再幫助人間。'],
      ['#', '就在這時，一道金色的光從天而降。'],
      ['ishia', '凡人們。神族已經決定——七族的誓約破碎，人類必須接受「天庭的審判」。'],
      ['nora', '神族的使者……！'],
      ['ishia', '我是伊希雅，天庭的審判官。……但我想親眼看看，你們是否值得被拯救。'],
      ['ishia', '隨我登上天庭吧。在雷鈞將軍面前，證明你們的誓言。'],
    ],
    after: { join: ['ishia'] },
  },
  // ======================================================================== 7
  {
    title: '第七章　天庭的審判', goal: '擊敗天將 雷鈞', theme: THEMES.sky, music: ['sad', 'battle2', 'danger'],
    map: [
      'vvvvvvvkkTkkvvvvvvvv',
      'vvvvvvvkkkkkvvvvvvvv',
      'vvvccvvvkkkvvvccvvvv',
      'vvccccvvvbvvvccccvvv',
      'vvccccbbbkbbbccccvvv',
      'vvvccvvvvbvvvvccvvvv',
      'vvvvbvvvvbvvvvbvvvvv',
      'vvcccccvvbvvcccccvvv',
      'vvcccccbbkbbcccccvvv',
      'vvvcccvvvbvvvcccvvvv',
      'vvvvbvvvvbvvvvbvvvvv',
      'vvkkkkkkkkkkkkkkkvvv',
      'vvkkkkkkkkkkkkkkkvvv',
      'vvvvvvvkkkkkvvvvvvvv',
    ],
    hm: [
      '22222223332222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[7, 12], [8, 12], [9, 12], [10, 12], [11, 12], [12, 12], [8, 13], [9, 13], [10, 13], [11, 13], [6, 12]],
    enemies: [
      ['angel', 4, 8, 14, 'charge'], ['angel', 15, 8, 14, 'charge'], ['seraph', 3, 7, 14, 'charge'], ['seraph', 16, 7, 14, 'charge'],
      ['angel', 9, 8, 15, 'wait'], ['angel', 3, 3, 15, 'wait'], ['angel', 16, 3, 15, 'wait'], ['seraph', 4, 4, 15, 'wait'],
      ['seraph', 15, 4, 15, 'wait'], ['angel', 8, 1, 16, 'stay'], ['angel', 10, 1, 16, 'stay'], ['leijun', 9, 0, 18, 'stay'],
    ],
    reinforce: [],
    supply: ['vulnerary', 'goldPlate'],
    villages: {},
    talks: {
      'ishia>kael': [['ishia', '凱爾，你為什麼這麼拚命？你明明可以逃走，隱姓埋名地活下去。'], ['kael', '因為我想要一個不論是人、是龍、還是神，都能一起笑的世界。'], ['ishia', '……千年前，也有人對我說過一樣的話。']],
      'nora>ishia': [['nora', '神族的審判官大人，為什麼要幫我們？'], ['ishia', '我只是……想確認一件事。確認千年前那個人說的話，是不是真的。']],
    },
    intro: [
      ['#', '天庭。浮在雲海之上的神之國度。'],
      ['#', '這裡沒有大地，只有被光之橋連接的浮島。一步踏空，便會墜入無盡的雲海。'],
    ],
    opening: [
      ['ishia', '浮島之間只能走光之橋。會飛的人可以直接越過虛空——我也是。'],
      ['aolin', '天上是我們龍騎士的主場！'],
      ['@', '雷鈞', '伊希雅！妳竟然把凡人帶上天庭！'],
      ['ishia', '雷鈞將軍。我想讓您親眼看看——人類不全是維克托那樣的人。'],
      ['@', '雷鈞', '千年前妳也是這麼說的。妳為了那個魔族王子背叛神族，害得天裂之戰差點輸掉！'],
      ['lise', '魔族王子……？'],
      ['ishia', '……'],
      ['@', '雷鈞', '凡人們，拿出你們的力量吧！若你們能勝過我的天兵，神族就重新承認誓約！'],
      ['mei', '小心，天兵的聖光對我這種亡魂特別有效……'],
    ],
    bossTalk: { leijun: [['leijun', '人與龍之子……讓我看看，你的劍是否配得上那面旗！']] },
    bossDeath: [['leijun', '好劍……好一個隼旗……神族……認輸了。']],
    ending: [
      ['@', '雷鈞', '我承認你們的力量。神族將重新守護誓約——但魔淵的封印已經鬆動，只剩你們能阻止維克托。'],
      ['ishia', '凱爾……我有話要告訴大家。'],
      ['ishia', '千年前，我愛上了魔族的王子，賽洛斯。他是魔族中唯一主張和平的人。'],
      ['ishia', '天裂之戰最後，是我親手將魔淵封印……連同他和他的子民一起。'],
      ['ishia', '他一定恨我。恨了一千年。'],
      ['hizuki', '……恨一個人恨一千年，那就是說，愛了一千年吧。'],
      ['tak', '喔，緋月難得說出這麼有道理的話。'],
      ['hizuki', '閉嘴啦！'],
      ['kael', '伊希雅，一起去魔淵吧。不管是要戰鬥還是和解，都要親眼面對他。'],
      ['ishia', '……嗯。'],
    ],
    after: {},
  },
  // ======================================================================== 8
  {
    title: '第八章　魔淵之門', goal: '擊敗魔將 瑪蒂絲', theme: THEMES.abyss, music: ['danger', 'boss', 'danger'],
    map: [
      'lll##kkkkTkkkk##llll',
      'll###kpkkkkkpk###lll',
      'l....kkkkkkkkk....ll',
      '..ll...........ll..l',
      '.lll..mm...mm..lll..',
      '..l..mm.....mm..l...',
      '......l..k..l.......',
      'mm..lll.kkk.lll..mmm',
      '....l....k....l.....',
      '..........,.........',
      '.ll..mm..,,,..mm..ll',
      'lll......,.,......ll',
      'l..,,,,,,,..,,,,,,.l',
      '...,..........,.....',
    ],
    hm: [
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '00000000010000000000',
      '00000000111000000000',
      '00000000010000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[9, 13], [10, 13], [8, 13], [11, 13], [7, 13], [12, 13], [9, 12], [10, 12], [6, 13], [13, 13], [5, 13]],
    enemies: [
      ['demon', 5, 9, 16, 'charge'], ['demon', 14, 9, 16, 'charge'], ['imp', 3, 6, 16, 'charge'], ['imp', 16, 6, 16, 'charge'],
      ['wraith', 8, 10, 16, 'charge'], ['demon', 4, 3, 17, 'wait'], ['demon', 14, 3, 17, 'wait'], ['imp', 9, 3, 17, 'wait'],
      ['wraith', 2, 2, 17, 'wait'], ['demon', 8, 1, 17, 'stay'], ['demon', 10, 1, 17, 'stay'],
      ['zeros', 9, 7, 15, 'stay'], ['matisse', 9, 0, 19, 'stay'],
    ],
    reinforce: [{ turn: 3, units: [['imp', 0, 9, 16, 'charge'], ['imp', 19, 9, 16, 'charge'], ['demon', 0, 13, 16, 'charge']], say: [['matisse', '從魔淵深處湧出來吧，我的孩子們！']] }],
    supply: ['vulnerary', 'elixir'],
    villages: {},
    talks: {
      'ishia>zeros': [
        ['zeros', '……伊希雅。妳終於來了。'],
        ['ishia', '賽洛斯……'],
        ['zeros', '一千年。我在黑暗裡數了一千年的心跳，每一下都在想，妳為什麼要那麼做。'],
        ['ishia', '因為只有那樣，戰爭才會結束。我以為……封印你，是保護你唯一的方法。'],
        ['zeros', '保護？妳知道魔淵有多冷嗎？'],
        ['ishia', '……我知道。因為這一千年，我的心也在那裡。'],
        ['zeros', '……'],
        ['zeros', '維克托答應我，打開魔淵就讓我的子民重見天日。但他根本不在乎魔族——他只想吞噬魔淵之力，自己成神。'],
        ['zeros', '瑪蒂絲已經是他的傀儡了。伊希雅……這一次，我們一起結束這場戰爭吧。'],
        ['ishia', '……嗯！'],
      ],
      'kael>zeros': [
        ['zeros', '人與龍之子……你的眼神，跟千年前的隼旗之主一樣。'],
        ['kael', '你就是伊希雅說的那個人吧。她一直在等你。'],
        ['zeros', '……讓她來跟我說話。'],
      ],
    },
    intro: [
      ['#', '魔淵之門。千年前封印魔族的深淵入口。'],
      ['#', '封印的裂縫中，黑色的熔岩不斷湧出。'],
    ],
    opening: [
      ['matisse', '歡迎來到魔淵，隼旗的小鬼們。維克托大人正在深淵之心進行儀式，很快他就會成為新的神。'],
      ['aolin', '魔族的大本營……熔岩到處都是，只有會飛的人能自由行動。'],
      ['ishia', '……那裡。廣場中央的那個人。'],
      ['zeros', '……'],
      ['ishia', '賽洛斯……！'],
      ['matisse', '王子殿下，殺了那個神族的女人吧。千年前就是她把我們封進黑暗的！'],
      ['kael', '伊希雅，去跟他「對話」吧。我們會替妳開路！'],
    ],
    bossTalk: { matisse: [['matisse', '王子殿下也背叛了嗎……無所謂！維克托大人會給我更強大的力量！']] },
    bossDeath: [['matisse', '維克托大人……您答應過……魔族的……未來……']],
    ending: [
      ['zeros', '瑪蒂絲……她只是太想讓族人離開黑暗了。'],
      ['zeros', '深淵之心就在前面。維克托正在吞噬千年來積累的魔淵之力。再不阻止他，三界都會被黑暗吞沒。'],
      ['mei', '終於……要結束了。'],
      ['barton', '冥，等這一切結束……'],
      ['mei', '……嗯。我知道。到時候，我就該走了。'],
      ['hizuki', '塔克，你要是死了，我就把你的墳燒掉喔。'],
      ['tak', '那我更不能死了。……等打完仗，我們一起回森林吧。'],
      ['hizuki', '……笨蛋。'],
      ['kael', '神、仙、人、妖、龍、鬼、魔——七族都在這裡了。走吧，最後一戰！'],
    ],
    after: { join: ['zeros'] },
  },
  // ======================================================================== 9
  {
    title: '終章　隼旗之誓', goal: '擊敗魔神 維克托', theme: THEMES.abyss, music: ['danger', 'boss', 'finalboss'], final: true,
    map: [
      'vvvvvvvkkTkkvvvvvvvv',
      'vvvvvvkkkkkkkvvvvvvv',
      'vvvvvkkpkkkpkkvvvvvv',
      'vvvlvkkkkkkkkkvlvvvv',
      'vvlllvvvbbbvvvlllvvv',
      'vvkkkvvvkkkvvvkkkvvv',
      'vkkmkkbbkkkbbkkmkkvv',
      'vkkkkkvvkkkvvkkkkkvv',
      'vvbvvvvvbbbvvvvvbvvv',
      'vkkkkvvkkkkkvvkkkkvv',
      'vkkkkkkkkmkkkkkkkkvv',
      'vvkkkkkkkkkkkkkkkvvv',
      'vvvkkkkkkkkkkkkkvvvv',
      'vvvvvvkkkkkkvvvvvvvv',
    ],
    hm: [
      '22222223332222222222',
      '22222222222222222222',
      '22222222222222222222',
      '22222222222222222222',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '11111111111111111111',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
      '00000000000000000000',
    ],
    slots: [[8, 12], [9, 12], [10, 12], [11, 12], [7, 12], [12, 12], [8, 13], [9, 13], [10, 13], [11, 13], [6, 12], [13, 12]],
    enemies: [
      ['demon', 3, 9, 18, 'charge'], ['demon', 16, 9, 18, 'charge'], ['imp', 2, 6, 18, 'charge'], ['imp', 17, 6, 18, 'charge'],
      ['wraith', 9, 9, 18, 'charge'], ['angel', 4, 5, 19, 'wait'], ['angel', 15, 5, 19, 'wait'], ['demon', 9, 5, 19, 'wait'],
      ['wraith', 6, 2, 19, 'wait'], ['wraith', 13, 2, 19, 'wait'], ['demon', 8, 1, 20, 'stay'], ['demon', 10, 1, 20, 'stay'],
      ['victor', 9, 0, 22, 'stay'],
    ],
    reinforce: [
      { turn: 3, units: [['imp', 0, 10, 18, 'charge'], ['imp', 19, 7, 18, 'charge']], say: [['victor', '魔淵啊，再給我更多的力量！']] },
      { turn: 6, units: [['demon', 1, 9, 19, 'charge'], ['demon', 17, 9, 19, 'charge']] },
    ],
    supply: ['elixir', 'elixir'],
    villages: {},
    talks: {
      'barton>mei': [['barton', '冥，最後一戰了。'], ['mei', '嗯。巴頓，這十年……謝謝你沒有忘記我。'], ['barton', '我這輩子都不會忘記。']],
      'ishia>zeros': [['zeros', '伊希雅，這次不管發生什麼，我都不會再放開妳的手。'], ['ishia', '……我也是。']],
      'tak>hizuki': [['hizuki', '塔克，你的手在發抖喔。'], ['tak', '是、是興奮！……緋月，等一切結束，我有話想跟妳說。'], ['hizuki', '……現在說也可以啊，笨蛋。']],
    },
    intro: [
      ['#', '深淵之心。'],
      ['#', '天空與大地在這裡裂開，千年的黑暗化為漩渦，吞噬著一切光芒。'],
    ],
    opening: [
      ['victor', '來了啊，萬族的烏合之眾。神、仙、妖、龍、鬼、魔……還有人類的叛徒。'],
      ['victor', '看看我！魔淵之力已經在我體內！從今以後，人類不再需要任何種族的施捨！'],
      ['kael', '維克托！你的仇恨，是魔族種下的謊言。你恨的龍族，從來沒有殺死你的妻子！'],
      ['victor', '……那又如何！那些高高在上的種族，從來沒有正眼看過人類！'],
      ['ishia', '所以神族也有錯。我們只會俯視，從來不曾伸出手。'],
      ['nora', '仙族也是。我們總是選擇旁觀。'],
      ['aolin', '龍族被仇恨蒙蔽了十年。'],
      ['zeros', '魔族被黑暗逼瘋了千年。'],
      ['kael', '每個種族都犯過錯。正因為這樣，我們才需要彼此！這就是隼旗之誓！'],
      ['victor', '漂亮話！就用你們的血，染黑那面旗吧！'],
    ],
    bossTalk: { victor: [['victor', '我的妻子死的那天，沒有任何一個神、任何一條龍來救她！'], ['kael', '那這一次——讓我來救你，維克托！']] },
    bossDeath: [['victor', '……原來……我一直……恨錯了人……瑪莉……我……來見妳了……']],
    ending: [
      ['#', '維克托倒下的瞬間，魔淵的漩渦停止了轉動。'],
      ['zeros', '魔淵之力……在消散。被困在黑暗中的魔族……第一次看見了光。'],
      ['ishia', '凱爾，現在。用你的血，重新立下誓約吧。'],
      ['kael', '我，凱爾，雷恩與瑟菈之子，在此重立隼旗之誓——'],
      ['kael', '神、仙、人、妖、龍、鬼、魔，七族不分高低，彼此守護，永不相棄！'],
      ['#', '隼旗在深淵之心升起。七色的光芒照亮了天空、大地與魔淵。'],
      ['mei', '……好溫暖。鎖鏈全都斷了。'],
      ['barton', '冥……'],
      ['mei', '巴頓，我該走了。下輩子……如果還能遇見你，換你先開口喔。'],
      ['barton', '……一言為定。'],
      ['#', '冥化作白色的光，隨著亡魂們一起，飄向了轉世的彼岸。'],
      ['hizuki', '塔克，你剛剛想說什麼？'],
      ['tak', '我……我喜歡妳！跟我一起回森林吧，我會幫妳把燒掉的樹都種回來！'],
      ['hizuki', '……要種一百年喔。人類活得到那麼久嗎？'],
      ['tak', '那就種到我死為止！'],
      ['hizuki', '……笨蛋。好啦。'],
      ['zeros', '伊希雅。這一次，換我陪在妳身邊一千年。'],
      ['ishia', '……不，是永遠。'],
      ['aolin', '表弟，龍族會重新回到人間。這一次，用朋友的身分。'],
      ['nora', '我也不回崑崙了。人間……比我想像的有趣太多了。'],
      ['lise', '凱爾，我們回家吧。回霜溪村。'],
      ['kael', '嗯。……父親、母親，你們看見了嗎？'],
      ['#', '於是，隼旗再次在七族的天空下飄揚。'],
      ['#', '那是一個不論是人、是龍、是神、是鬼，都能並肩而笑的時代的開始。'],
    ],
    after: {},
  },
];

// ---------- the forty-five chapters ----------
// the hand-drawn ones take their place among the others, their foes grown to fit (lvAdd) and their titles renumbered
import { MORE } from './story2.js';
import { TERRAIN, PEOPLE, CLASSES } from './data.js';
const PLACE = { 1: [0, 0], 10: [1, 5], 16: [2, 7], 21: [3, 9], 26: [4, 10], 31: [5, 12], 35: [6, 14], 42: [7, 18], 45: [8, 19] };
const NUM = (n) => { const d = '零一二三四五六七八九'; return n <= 10 ? (n === 10 ? '十' : d[n]) : n < 20 ? '十' + d[n - 10] : d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : ''); };
export const CHAPTERS = [];
for (let n = 1; n <= 45; n++) {
  if (PLACE[n]) { const [i, add] = PLACE[n], ch = HAND[i]; ch.lvAdd = add; if (n !== 45) ch.title = '第' + NUM(n) + '章　' + ch.title.split('　')[1]; CHAPTERS.push(ch); }
  else CHAPTERS.push(MORE[n]);
}

// ---------- the first chapters: half the foes hold their ground ----------
// in chapters 1-5 every other foe that would charge waits instead, stirring only once one of ours comes within its
// reach: the field can be taken a group at a time, by whoever reads the ranges (shown when the cursor rests on a foe)
for (const [i, ch] of CHAPTERS.entries()) {
  if (i + 1 > 5) break;
  let k = 0;
  for (const e of ch.enemies) if (e[4] === 'charge' && k++ % 2) e[4] = 'wait';
}

// ---------- markets and merchants (shop.js) ----------
// a chapter with no village gets a market stall on plain ground three steps from where the party starts (found by
// walking: no cliff of two or more, no wall or water); merchants are met in chapters 3, 7, 11, ...
for (const [i, ch] of CHAPTERS.entries()) {
  const n = i + 1;
  if (n >= 3 && n % 4 === 3) ch.merchant = true;
  if (ch.map.some((r) => r.includes('V'))) continue;
  const MW = ch.map[0].length, MH = ch.map.length, h = (x, y) => (ch.hm && ch.hm[y] ? +ch.hm[y][x] || 0 : 0);
  const taken = new Set([...ch.slots, ...ch.enemies.map((e) => [e[1], e[2]])].map(([x, y]) => x + ',' + y));
  const [sx, sy] = ch.slots[0], seen = new Map([[sx + ',' + sy, 0]]), q = [[sx, sy]];
  let spot = null;
  while (q.length) {
    const [x, y] = q.shift(), d = seen.get(x + ',' + y);
    if (!spot && d >= 3 && '.,ksgc'.includes(ch.map[y][x]) && !taken.has(x + ',' + y)) spot = [x, y, d];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || seen.has(nx + ',' + ny)) continue;
      if (TERRAIN[ch.map[ny][nx]].cost === Infinity || Math.abs(h(nx, ny) - h(x, y)) > 1) continue;
      seen.set(nx + ',' + ny, d + 1); q.push([nx, ny]);
    }
  }
  if (spot) ch.map[spot[1]] = ch.map[spot[1]].slice(0, spot[0]) + 'M' + ch.map[spot[1]].slice(spot[0] + 1);
}

// ---------- the waves: every chapter but those to be held gets foes coming in, in batches ----------
// the story starts gently: chapters 1-3 one small wave (turn 4), 4-8 two (turns 3 and 6), then three (3, 5, 7) and from
// chapter 20 four (and 9); three to six foes each from chapter 4 on. They come in from the map's far edges (the top
// row and the sides of its upper half), away from where the party started; on a road to an exit they are pursuers,
// from the sides and the bottom corners, never near the way out. After those, more keep coming while the goal stands
// (battle.js: endlessWave, from ch.waveKinds)
for (const [i, ch] of CHAPTERS.entries()) {
  if (ch.type === 'survive') continue;
  const n = i + 1, kinds = ch.enemies.filter((e) => !PEOPLE[e[0]] && !(e[5] && e[5].boss));
  if (!kinds.length) continue;
  ch.waveKinds = kinds.map(([cls, , , lv]) => [cls, lv]);
  const MW = ch.map[0].length, MH = ch.map.length, far = (x, y) => Math.min(...ch.slots.map(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y)));
  const edge = [], exits = [];
  ch.map.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'X') exits.push([x, y]); }));
  if (ch.type === 'escape') {
    for (let y = 0; y < MH; y++) edge.push([0, y], [MW - 1, y]);
    for (let x = 1; x < MW - 1; x++) edge.push([x, MH - 1]);
  } else {
    for (let x = 0; x < MW; x++) edge.push([x, 0]);
    for (let y = 1; y < MH / 2; y++) edge.push([0, y], [MW - 1, y]);
  }
  const awayFromExit = (x, y) => exits.every(([ex, ey]) => Math.abs(ex - x) + Math.abs(ey - y) >= 6);
  const turns = n <= 3 ? [4] : n <= 8 ? [3, 6] : n < 20 ? [3, 5, 7] : [3, 5, 7, 9], size = n <= 3 ? 2 : 3 + Math.floor(n / 12);
  turns.forEach((t, w) => {
    const units = [];
    for (let j = 0; j < size; j++) {
      const [cls, , , lv] = kinds[(w * 3 + j) % kinds.length], fly = (CLASSES[cls].skills || []).includes('fly');
      const spots = edge.filter(([x, y]) => { const T = TERRAIN[ch.map[y][x]]; return (T.cost !== Infinity || (fly && T.fly)) && far(x, y) >= (ch.type === 'escape' ? 5 : 7) && awayFromExit(x, y) && !units.some((u) => u[1] === x && u[2] === y); });
      if (!spots.length) continue;
      const [x, y] = spots[(n * 7 + w * 5 + j * 11) % spots.length];
      units.push([cls, x, y, lv, 'charge']);
    }
    if (units.length) ch.reinforce.push({ turn: t, units });
  });
}
