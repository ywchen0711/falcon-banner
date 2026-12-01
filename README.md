# 隼旗戰記 Falcon Banner

An original tactics RPG in Chinese, in the spirit of the classic grid strategy games: forty-five chapters in five parts.

Kael, a young man raised in the border village of Frostbrook, leads its few fighters against the Black Fang bandits,
and learns why they came looking for him.

- **LPC pixel characters with a paper doll.** Every soldier is stacked from Universal LPC layers. Armour, helmets,
  capes and weapons show on them on the map, in their fights and in the equipment screen, which shows a piece on the
  soldier as soon as the cursor rests on it.
- **Fights on the map.** The attacker turns to the foe and swings, thrusts, shoots or casts with the LPC animation of
  the weapon in hand; arrows and fireballs fly across the squares.
- **Classic rules.** Move and attack ranges, the weapon triangle (sword > axe > lance > sword), hit, crit and double
  attacks, a battle forecast, counterattacks, experience and level-ups, forest and fort bonuses.
- **Seven races, forty-five chapters.** Gods, immortals, humans, yokai, dragons, the dead and demons; nineteen heroes
  to recruit, each with gifts (flight, blink, passing through foes, drain, charm, blessing, dragon's blood). Nine
  chapters are drawn by hand, the other thirty-six are built by `js/mapgen.js` from a kind of place and a seed.
- **Heights and a turning view.** The higher side hits harder and bows reach further; Q / E turn the view.
- **Goals:** defeat the leader, take the throne, escape, rout, or hold out for a number of turns.
- **The story so far and who everyone is** can be read from the title, the preparations and the map menu.

Controls: arrows move, Z/Enter confirm, X back, C a soldier's details, M music.

Run it from any static web server (for example `python -m http.server`) and open `index.html`.
For testing, `index.html?battle` goes straight to the battle and `?fast` shows each line of talk at once.

Building the character layers: `python tools/lpc_build.py` (needs a clone of the generator without file contents at
C:/lpc/ulpc: `git clone --filter=blob:none --no-checkout https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator.git ulpc`).

Art: LPC (CC-BY-SA 3.0 / GPL 3.0). Music: Juhani Junkala and others. See CREDITS.md and CREDITS-LPC.md.
