"""Builds the paper-doll layers from the Universal LPC Spritesheet Character Generator. Its file list comes from a
clone without file contents (git clone --filter=blob:none --no-checkout, at C:/lpc/ulpc); the files used are fetched
from GitHub as needed and kept in C:/lpc/cache.

    python tools/lpc_build.py
        assets/lpc/<key>.png     one picture per piece (a body, a hairstyle, a shirt, a sword...): every layer of the
                                 piece and every animation the game uses, stacked top to bottom, recoloured as asked
        assets/lpc/catalog.json  { key: { layers: [{ z, a: { anim: [y, frame size, frames, rows] } }] } }
        CREDITS-LPC.md           the artists and licences of every piece used

Pieces are listed in PIECES below as key: (definition, body type, colour). The colour is a variant name when the
definition has variant files, else a palette name (or {color_1: .., color_2: ..} for pieces with two) that the base
colours are swapped for. The game stacks pieces by z in the browser (js/doll.js), so a costume change is a new stack.
"""
import json, os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

ULPC, CACHE = 'C:/lpc/ulpc', 'C:/lpc/cache'
REPO = 'https://raw.githubusercontent.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'lpc')
# the animations the game plays, their frames and rows (rows: up, left, down, right; hurt has only the one)
ANIMS = {'walk': (9, 4), 'slash': (6, 4), 'thrust': (8, 4), 'shoot': (13, 4), 'spellcast': (7, 4), 'hurt': (6, 1)}
# the oversized animations some weapons have: which of ours each stands for, and its frame size
CUSTOM = {'slash_128': ('slash', 128), 'slash_oversize': ('slash', 192), 'thrust_oversize': ('thrust', 192), 'walk_128': ('walk', 128)}

M, F = 'male', 'female'
PIECES = {
    # bodies and heads, by skin
    **{f'body_{b}_{s}': ('body/body', b, s) for b in (M, F) for s in ('light', 'olive', 'taupe', 'bronze', 'amber')},
    **{f'head_m_{s}_{e}': ('head/heads/human/heads_human_male', M, {'color_1': s, 'color_2': e}) for s, e in
       (('light', 'blue'), ('olive', 'brown'), ('taupe', 'brown'), ('bronze', 'gray'), ('amber', 'green'), ('light', 'brown'))},
    **{f'head_f_{s}_{e}': ('head/heads/human/heads_human_female', F, {'color_1': s, 'color_2': e}) for s, e in
       (('light', 'green'), ('light', 'purple'), ('amber', 'brown'))},
    # hair
    'hair_messy1_chestnut': ('hair/short/hair_messy1', M, 'chestnut'),
    'hair_ponytail_blonde': ('hair/braids/hair_ponytail', F, 'blonde'),
    'hair_long_violet': ('hair/long/hair_long', F, 'violet'),
    'hair_buzzcut_gray': ('hair/bald/hair_buzzcut', M, 'gray'),
    'hair_bedhead_ginger': ('hair/short/hair_bedhead', M, 'ginger'),
    'hair_buzzcut_black': ('hair/bald/hair_buzzcut', M, 'black'),
    'hair_messy1_dark_brown': ('hair/short/hair_messy1', M, 'dark_brown'),
    'hair_bedhead_black': ('hair/short/hair_bedhead', M, 'black'),
    'beard_gray': ('hair/beards/beards_beard', M, 'gray'),
    'beard_black': ('hair/beards/beards_beard', M, 'black'),
    'beard_ginger': ('hair/beards/beards_beard', M, 'ginger'),
    # clothes
    'shirt_m_navy': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'navy'),
    'shirt_m_white': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'white'),
    'tunic_f_forest': ('torso/shirts/torso_clothes_tunic', F, 'forest'),
    'robe_f_purple': ('torso/shirts/torso_clothes_robe', F, 'purple'),
    'vest_m_gray': ('torso/shirts/sleeveless/torso_clothes_sleeveless', M, 'gray'),
    'vest_m_brown': ('torso/shirts/sleeveless/torso_clothes_sleeveless', M, 'brown'),
    'vest_m_maroon': ('torso/shirts/sleeveless/torso_clothes_sleeveless', M, 'maroon'),
    'pants_m_brown': ('legs/pants/legs_pants', M, 'brown'),
    'pants_m_charcoal': ('legs/pants/legs_pants', M, 'charcoal'),
    'pants_m_tan': ('legs/pants/legs_pants', M, 'tan'),
    'pants_f_tan': ('legs/pants/legs_pants', F, 'tan'),
    'boots_m_brown': ('feet/boots/feet_boots_basic', M, 'brown'),
    'boots_f_brown': ('feet/boots/feet_boots_basic', F, 'brown'),
    'boots_m_black': ('feet/boots/feet_boots_basic', M, 'black'),
    'shoes_m_black': ('feet/shoes/feet_shoes_basic', M, 'black'),
    'shoes_f_black': ('feet/shoes/feet_shoes_basic', F, 'black'),
    # armour, helmets and capes (equipment: they change how the wearer looks)
    **{f'leather_{b[0]}': ('torso/armour/torso_armour_leather', b, {'color_1': 'leather', 'color_2': 'iron'}) for b in (M, F)},
    **{f'chain_{b[0]}': ('torso/torso_chainmail', b, 'iron') for b in (M, F)},
    **{f'plate_{b[0]}': ('torso/armour/torso_armour_plate', b, 'steel') for b in (M, F)},
    **{f'platelegs_{b[0]}': ('legs/legs_armour', b, 'steel') for b in (M, F)},
    'cap_leather': ('headwear/hats/caps/hat_cap_leather', M, 'leather'),
    'helm_nasal': ('headwear/helmets/helmets/hat_helmet_nasal', M, 'iron'),
    'helm_horned': ('headwear/helmets/helmets/hat_helmet_horned', M, 'iron'),
    'helm_barbarian': ('headwear/helmets/helmets/hat_helmet_barbarian', M, {'color_1': 'iron', 'color_2': 'brown'}),
    'wizard_purple': ('headwear/hats/magic/hat_magic_wizard', F, 'purple'),
    'cape_red': ('torso/cape/cape_solid', M, 'red'),
    'cape_blue': ('torso/cape/cape_solid', M, 'blue'),
    'cape_ragged_black': ('torso/cape/cape_tattered', M, 'black'),
    # weapons
    'sword_iron': ('weapons/sword/weapon_sword_arming', M, 'iron'),
    'sword_steel': ('weapons/sword/weapon_sword_arming', M, 'steel'),
    'sword_silver': ('weapons/sword/weapon_sword_arming', M, 'silver'),
    'longsword': ('weapons/sword/weapon_sword_longsword', M, 'longsword'),
    'saber': ('weapons/sword/weapon_sword_saber', M, 'saber'),
    'dagger': ('weapons/sword/weapon_sword_dagger', M, 'dagger'),
    'spear_iron': ('weapons/polearm/weapon_polearm_spear', M, 'iron'),
    'spear_steel': ('weapons/polearm/weapon_polearm_spear', M, 'steel'),
    'axe': ('weapons/blunt/weapon_blunt_waraxe', M, 'waraxe'),
    'bow_wood': ('weapons/ranged/bow/weapon_ranged_bow_normal', M, 'medium'),
    'bow_long': ('weapons/ranged/bow/weapon_ranged_bow_recurve', M, 'dark'),
    'arrow': ('weapons/ranged/bow/weapon_ranged_bow_arrow', M, 'arrow'),
    'staff_fire': ('weapons/magic/weapon_magic_simple', M, 'simple'),
    # ---------- the other races ----------
    # 仙 immortals: pointed ears; 妖 foxes: fur ears and a tail; 龍 dragon-kin: lizard heads, wings and tails;
    # 鬼 the dead: skeletons and pale ghosts; 神 celestials: white wings and gold; 魔 demons: horns, bat wings, violet skin
    'ears_elf_light': ('head/ears/head_ears_elven', F, 'light'),
    'ears_elf_m_light': ('head/ears/head_ears_elven', M, 'light'),
    'ears_fox_orange': ('head/furry_ears/top/head_ears_wolf', F, {'color_1': 'orange', 'color_2': 'white'}),
    'ears_fox_white': ('head/furry_ears/top/head_ears_wolf', F, {'color_1': 'white', 'color_2': 'pink'}),
    'tail_fox_orange': ('body/tails/tail_wolf_fluffy', F, 'orange'),
    'tail_fox_white': ('body/tails/tail_wolf_fluffy', F, 'white'),
    'hair_long_carrot': ('hair/long/hair_long', F, 'carrot'),
    'hair_long_white': ('hair/long/hair_long_straight', F, 'white'),
    'hair_long_platinum': ('hair/long/hair_long', F, 'platinum'),
    'hair_ponytail_raven': ('hair/braids/hair_high_ponytail', F, 'raven'),
    'hair_messy1_raven': ('hair/short/hair_messy1', M, 'raven'),
    'hair_messy1_white': ('hair/short/hair_messy1', M, 'white'),
    'hair_bedhead_platinum': ('hair/short/hair_bedhead', M, 'platinum'),
    'beard_white': ('hair/beards/beards_beard', M, 'white'),
    'kimono_red': ('torso/dresses/kimono/dress_kimono', F, 'red'),
    'kimono_white': ('torso/dresses/kimono/dress_kimono', F, 'white'),
    'robe_f_white': ('torso/shirts/torso_clothes_robe', F, 'white'),
    'robe_f_black': ('torso/shirts/torso_clothes_robe', F, 'black'),
    'shirt_m_black': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'black'),
    'shirt_m_red': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'red'),
    'shirt_m_teal': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'teal'),
    'pants_m_black': ('legs/pants/legs_pants', M, 'black'),
    'pants_m_white': ('legs/pants/legs_pants', M, 'white'),
    'pants_m_navy': ('legs/pants/legs_pants', M, 'navy'),
    'pants_f_black': ('legs/pants/legs_pants', F, 'black'),
    'boots_f_black': ('feet/boots/feet_boots_basic', F, 'black'),
    'cape_white': ('torso/cape/cape_solid', M, 'white'),
    'cape_black': ('torso/cape/cape_solid', M, 'black'),
    'cape_purple': ('torso/cape/cape_solid', M, 'purple'),
    'head_f_pale': ('head/heads/human/heads_human_female', F, {'color_1': 'fur_white', 'color_2': 'blue'}),
    'body_female_pale': ('body/body', F, 'fur_white'),
    'head_m_elder_light': ('head/heads/human/heads_human_male_elderly', M, {'color_1': 'light', 'color_2': 'gray'}),
    'body_male_lavender': ('body/body', M, 'lavender'),
    'head_m_lavender': ('head/heads/human/heads_human_male', M, {'color_1': 'lavender', 'color_2': 'red'}),
    'body_female_lavender': ('body/body', F, 'lavender'),
    'head_f_lavender': ('head/heads/human/heads_human_female', F, {'color_1': 'lavender', 'color_2': 'red'}),
    'horns_black': ('head/appendages/head_horns_curled', M, 'black'),
    'horns_back_black': ('head/appendages/head_horns_backwards', M, 'black'),
    'wings_bat_black': ('body/wings/wings_bat', M, 'black'),
    'wings_bat_red': ('body/wings/wings_bat', M, 'red'),
    'wings_white': ('body/wings/wings_feathered', M, 'white'),
    'wings_gold': ('body/wings/wings_feathered', M, 'gold'),
    'body_male_blue': ('body/body', M, 'blue'),
    'head_lizard_blue': ('head/heads/reptile/heads_lizard_male', M, 'blue'),
    'wings_lizard_blue': ('body/lizard/wings_lizard', M, 'blue'),
    'tail_lizard_blue': ('body/lizard/tail_lizard', M, 'blue'),
    'body_male_green': ('body/body', M, 'dark_green'),
    'head_lizard_green': ('head/heads/reptile/heads_lizard_male', M, 'dark_green'),
    'tail_lizard_green': ('body/lizard/tail_lizard', M, 'dark_green'),
    'wings_lizard_green': ('body/lizard/wings_lizard', M, 'dark_green'),
    'body_male_copper': ('body/body', M, 'fur_copper'),
    'head_lizard_copper': ('head/heads/reptile/heads_lizard_male', M, 'fur_copper'),
    'wings_lizard_copper': ('body/lizard/wings_lizard', M, 'fur_copper'),
    'tail_lizard_copper': ('body/lizard/tail_lizard', M, 'fur_copper'),
    'body_male_orcgreen': ('body/body', M, 'green'),
    'head_orc_green': ('head/heads/fantasy/heads_orc_male', M, 'green'),
    'head_orc_lavender': ('head/heads/fantasy/heads_orc_male', M, 'lavender'),
    'body_skeleton': ('body/special/body_skeleton', M, 'white'),
    'head_skeleton': ('head/heads/undead/heads_skeleton', M, 'white'),
    'body_zombie': ('body/special/body_zombie', M, 'zombie'),
    'head_zombie': ('head/heads/undead/heads_zombie', M, 'zombie'),
    'head_vampire': ('head/heads/undead/heads_vampire', M, 'fur_white'),
    'head_wolf_brown': ('head/heads/beast/heads_wolf_male', M, 'fur_brown'),
    'body_male_fur': ('body/body', M, 'fur_brown'),
    **{f'plate_gold_{b[0]}': ('torso/armour/torso_armour_plate', b, 'gold') for b in (M, F)},
    **{f'platelegs_gold_{b[0]}': ('legs/legs_armour', b, 'gold') for b in (M, F)},
    **{f'plate_dark_{b[0]}': ('torso/armour/torso_armour_plate', b, 'iron') for b in (M, F)},
    **{f'platelegs_dark_{b[0]}': ('legs/legs_armour', b, 'iron') for b in (M, F)},
    'helm_gold': ('headwear/helmets/helmets/hat_helmet_armet', M, 'gold'),
    'helm_dark': ('headwear/helmets/helmets/hat_helmet_armet', M, 'iron'),
    'helm_legion': ('headwear/helmets/helmets/hat_helmet_legion', M, 'steel'),
    'crown_gold': ('headwear/hats/formal/hat_formal_crown', M, 'gold'),
    'tiara_gold': ('headwear/hats/formal/hat_formal_tiara', F, 'gold'),
    'katana': ('weapons/sword/weapon_sword_katana', M, 'katana'),
    'scythe': ('weapons/polearm/weapon_polearm_scythe', M, 'scythe'),
    'trident_dark': ('weapons/polearm/weapon_polearm_trident', M, 'dark'),
    'halberd': ('weapons/polearm/weapon_polearm_halberd', M, 'halberd'),
    'dragonspear': ('weapons/polearm/weapon_polearm_dragonspear', M, 'steel'),
    'mace': ('weapons/blunt/weapon_blunt_mace', M, 'mace'),
    'rapier': ('weapons/sword/weapon_sword_rapier', M, 'rapier'),
    # the friends met later
    'body_male_pale': ('body/body', M, 'fur_white'),
    'hair_long_blonde': ('hair/long/hair_long', F, 'blonde'),
    'hair_long_raven': ('hair/long/hair_long_straight', F, 'raven'),
    'hair_bedhead_blue': ('hair/short/hair_bedhead', M, 'blue'),
    'robe_f_red': ('torso/shirts/torso_clothes_robe', F, 'red'),
    'tunic_f_blue': ('torso/shirts/torso_clothes_tunic', F, 'blue'),
    'vest_m_black': ('torso/shirts/sleeveless/torso_clothes_sleeveless', M, 'black'),
    'shirt_m_green': ('torso/shirts/longsleeve/torso_clothes_longsleeve', M, 'green'),
}


def git(*a):
    return subprocess.run(['git', '-C', ULPC, *a], capture_output=True, text=True, encoding='utf-8', check=True).stdout


SHA = git('rev-parse', 'HEAD').strip()
FILES = set(git('ls-tree', '-r', '--name-only', 'HEAD').splitlines())


def fetch(path):
    """A file of the repository (fetched once, then from the cache)."""
    f = os.path.join(CACHE, path)
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True)
        for tries in range(5):
            try:
                with urllib.request.urlopen(f'{REPO}/{SHA}/{path}', timeout=60) as r:
                    data = r.read()
                break
            except OSError:
                if tries == 4:
                    raise
        open(f + '.part', 'wb').write(data); os.replace(f + '.part', f)
    return f


def definition(d):
    return json.load(open(fetch(f'sheet_definitions/{d}.json'), encoding='utf-8'))


def palettes(material):
    meta = json.load(open(fetch(f'palette_definitions/{material}/meta_{material}.json'), encoding='utf-8'))
    return meta['base'], json.load(open(fetch(f'palette_definitions/{material}/{material}_ulpc.json'), encoding='utf-8'))


def hexes(p):
    return [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in p]


def recolor(im, swaps):
    """Each base colour swapped for the one in the same place of the chosen palette (exact colours only)."""
    a = np.asarray(im.convert('RGBA')).copy(); rgb = a[..., :3].astype(np.int32); key = (rgb[..., 0] << 16) | (rgb[..., 1] << 8) | rgb[..., 2]
    out = rgb.copy()
    for src, dst in swaps:
        for s, t in zip(hexes(src), hexes(dst)):
            out[key == ((s[0] << 16) | (s[1] << 8) | s[2])] = t
    a[..., :3] = out.astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def swaps_for(D, color):
    """[(base palette, target palette)] for a piece recoloured by palette."""
    rc = D.get('recolors') or {}
    chans = {k: v for k, v in rc.items() if k.startswith('color_')} or ({'color_1': rc} if rc.get('material') else {})
    if not chans:
        # (no recolour listed: a piece in cloth colours, like a pair of trousers)
        chans = {'color_1': {'material': 'body' if D.get('type_name') in ('body', 'head') else 'hair' if D.get('type_name') in ('hair', 'beard') else 'cloth'}}
    want = color if isinstance(color, dict) else {'color_1': color}
    out = []
    for k, ch in chans.items():
        if k not in want:
            continue
        base, pals = palettes(ch['material'])
        b = ch.get('base', base).split('.')[-1]
        out.append((pals[b], pals[want[k]]))
    return out


def layer_files(D, body, color):
    """For each layer: its z, {anim: candidate files}, its folder and {anim: frame size} for oversized ones."""
    variants = D.get('variants') or []
    use_variant = not isinstance(color, dict) and color in variants
    layers = []
    for k, L in sorted(((k, v) for k, v in D.items() if k.startswith('layer_')), key=lambda kv: int(kv[0].split('_')[1])):
        p = L.get(body) or L.get('male')
        if not p:
            continue
        files, ca, size = {}, L.get('custom_animation'), {}
        if ca:
            if ca not in CUSTOM:
                continue
            an, size[CUSTOM[ca][0]] = CUSTOM[ca]
            files[an] = [p + f'{color}.png'] if use_variant else [p.rstrip('/') + '.png']
        else:
            for an in ANIMS:
                files[an] = [p + f'{an}/{color}.png'] if use_variant else [p + f'{an}.png']
        layers.append((L['zPos'], files, p, size))
    return layers, not use_variant


def main():
    with ThreadPoolExecutor(16) as ex:
        names = sorted({v[0] for v in PIECES.values()})
        defs = dict(zip(names, ex.map(definition, names)))
        plan = {k: (defs[d], body, color, *layer_files(defs[d], body, color)) for k, (d, body, color) in PIECES.items()}
        # every picture any piece may use that the repository has, fetched together
        want = sorted({'spritesheets/' + c for *_, layers, _ in plan.values() for _, files, _, _ in layers for cands in files.values() for c in cands} & FILES)
        list(ex.map(fetch, want))
        print(len(want), 'pictures')
    os.makedirs(OUT, exist_ok=True)
    catalog, used = {}, set()
    for k, (D, body, color, layers, rec) in plan.items():
        swaps = swaps_for(D, color) if rec else []
        strips, entry = [], []
        y = 0
        for z, files, p, size in layers:
            a = {}
            for an, cands in files.items():
                f = next((fetch('spritesheets/' + c) for c in cands if 'spritesheets/' + c in FILES), None)
                if not f:
                    continue
                im = Image.open(f).convert('RGBA')
                n, rows = ANIMS[an]
                fs = size.get(an) or im.width // n
                if fs not in (64, 128, 192) or im.height < fs * rows or im.width < fs * n:
                    print('  odd size', k, an, im.size); continue
                im = im.crop((0, 0, fs * n, fs * rows))
                if swaps:
                    im = recolor(im, swaps)
                if not im.getchannel('A').getbbox():
                    continue
                strips.append((y, im)); a[an] = [y, fs, n, rows]; y += im.height
                used.add(p)
            if a:
                entry.append({'z': z, 'a': a})
        if not entry:
            print('NOTHING for', k); continue
        sheet = Image.new('RGBA', (max(s.width for _, s in strips), y))
        for yy, s in strips:
            sheet.alpha_composite(s, (0, yy))
        sheet.save(os.path.join(OUT, f'{k}.png'), optimize=True)
        catalog[k] = {'layers': entry}
        print(k, sheet.size, ' '.join(sorted({an for e in entry for an in e['a']})))
    with open(os.path.join(OUT, 'catalog.json'), 'w', encoding='utf-8') as f:
        json.dump(catalog, f, separators=(',', ':'))
    # the credits of every piece used
    lines, seen = ['# LPC art credits', '', 'Character sprites from the Universal LPC Spritesheet Character Generator '
                   '(https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator).', ''], set()
    for D in defs.values():
        for c in D.get('credits', []):
            if c['file'] in seen or not any(p.startswith(c['file']) for p in used):
                continue
            seen.add(c['file'])
            lines.append(f"- **{c['file']}**: {', '.join(c['authors'])}. Licences: {', '.join(c['licenses'])}. " + ' '.join(c.get('urls', [])))
    open(os.path.join(ROOT, 'CREDITS-LPC.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
