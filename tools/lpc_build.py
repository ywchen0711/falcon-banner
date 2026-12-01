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
        out.append((pals[ch.get('base', base)], pals[want[k]]))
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
