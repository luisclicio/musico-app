"""Icons read from the project's own icon package (config.json "icons"), scaled to the size asked."""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
CFG = json.load(open(os.path.join(PROJECT, 'config.json')))['icons']

# Known packs: where their SVG files sit inside node_modules, and how they are drawn.
PACKS = {
    'tabler': ('@tabler/icons/icons/outline', 'stroke', 2),
    'tabler-filled': ('@tabler/icons/icons/filled', 'fill', 0),
    'lucide': ('lucide-static/icons', 'stroke', 2),
    'heroicons': ('heroicons/24/outline', 'stroke', 1.5),
    'heroicons-solid': ('heroicons/24/solid', 'fill', 0),
    'phosphor': ('@phosphor-icons/core/assets/regular', 'fill', 0),
    'material-symbols': ('@material-symbols/svg-400/outlined', 'fill', 0),
    'feather': ('feather-icons/dist/icons', 'stroke', 2),
}
_pack = PACKS.get(CFG.get('pack'), (None, 'stroke', 2))
DIR = os.path.normpath(os.path.join(PROJECT, CFG['dir'])) if CFG.get('dir') else None
STYLE = CFG.get('style', _pack[1])
STROKE = CFG.get('stroke', _pack[2]) or 2 * 0.875   # the stroke the UI draws at 24px

_tok = re.compile(r'[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?')


def _transform(d, k, ox, oy):
    """Scale path data by k and move absolute coordinates by (-ox, -oy)."""
    out, cmd, i = [], None, 0
    for t in _tok.findall(d):
        if t.isalpha():
            cmd, i = t, 0; out.append(t); continue
        v = float(t); ab = cmd.isupper()
        if cmd in 'Aa':
            pos = i % 7
            if pos == 5 and ab: v -= ox
            if pos == 6 and ab: v -= oy
            if pos in (0, 1, 5, 6): v *= k
        elif cmd in 'Hh':
            v = (v - (ox if ab else 0)) * k
        elif cmd in 'Vv':
            v = (v - (oy if ab else 0)) * k
        else:
            v = (v - ((ox if i % 2 == 0 else oy) if ab else 0)) * k
        i += 1
        out.append(f'{v:.3f}'.rstrip('0').rstrip('.'))
    return ' '.join(out)


def _a(s, a):
    m = re.search(r'(?<![\w-])' + a + r'="([^"]*)"', s)
    return float(m.group(1)) if m else 0.0


def path(name, size):
    """(path data at `size`, 'stroke' or 'fill')."""
    if not DIR:
        raise SystemExit('config.json has no icons.dir: point it at a folder of SVG icons')
    f = os.path.join(DIR, name + '.svg')
    if not os.path.exists(f):
        raise SystemExit(f'no icon "{name}" in {CFG["dir"]}')
    src = open(f).read()
    vb = re.search(r'viewBox="([^"]*)"', src)
    ox, oy, vw, vh = map(float, vb.group(1).replace(',', ' ').split()) if vb else (0, 0, 24, 24)
    parts = []
    for tag, a in re.findall(r'<(path|circle|rect|line|polyline|polygon|ellipse)\b([^>]*)/?>', src):
        if 'stroke="none"' in a and 'fill=' not in a.replace('fill="none"', ''):
            continue
        if tag == 'path':
            d = re.search(r'(?<![\w-])d="([^"]*)"', a).group(1).lstrip()
            if d.startswith('m'):   # a path's first moveto is absolute; the pairs after it stay relative (l)
                mm = re.match(r'm\s*(-?[\d.]+(?:e-?\d+)?)[\s,]*(-?[\d.]+(?:e-?\d+)?)\s*,?\s*(.*)', d, re.S)
                rest = mm.group(3)
                d = f'M{mm.group(1)} {mm.group(2)}' + (('l' + rest) if rest and not rest[0].isalpha() else rest)
            parts.append(d)
        elif tag in ('circle', 'ellipse'):
            cx, cy = _a(a, 'cx'), _a(a, 'cy'); rx = _a(a, 'r') or _a(a, 'rx'); ry = _a(a, 'r') or _a(a, 'ry')
            parts.append(f'M{cx-rx} {cy}A{rx} {ry} 0 1 0 {cx+rx} {cy}A{rx} {ry} 0 1 0 {cx-rx} {cy}Z')
        elif tag == 'rect':
            x, y, w, h = _a(a, 'x'), _a(a, 'y'), _a(a, 'width'), _a(a, 'height')
            parts.append(f'M{x} {y}H{x+w}V{y+h}H{x}Z')
        elif tag == 'line':
            parts.append(f"M{_a(a,'x1')} {_a(a,'y1')}L{_a(a,'x2')} {_a(a,'y2')}")
        elif tag in ('polyline', 'polygon'):
            pts = re.search(r'points="([^"]*)"', a).group(1).replace(',', ' ').split()
            xy = [f'{pts[j]} {pts[j+1]}' for j in range(0, len(pts) - 1, 2)]
            parts.append('M' + 'L'.join(xy) + ('Z' if tag == 'polygon' else ''))
    return _transform(' '.join(parts), size / max(vw, vh), ox, oy), STYLE


# The few icons the kit draws by itself, named per pack; tokens.ICONS can override any of them.
_STD = {
    'tabler': dict(close='x', check='check', chevron='chevron-down', success='circle-check', warning='alert-triangle',
                   info='info-circle', error='alert-circle', plus='plus'),
    'lucide': dict(close='x', check='check', chevron='chevron-down', success='circle-check', warning='triangle-alert',
                   info='info', error='circle-alert', plus='plus'),
    'heroicons': dict(close='x-mark', check='check', chevron='chevron-down', success='check-circle', warning='exclamation-triangle',
                      info='information-circle', error='exclamation-circle', plus='plus'),
    'phosphor': dict(close='x', check='check', chevron='caret-down', success='check-circle', warning='warning',
                     info='info', error='warning-circle', plus='plus'),
    'material-symbols': dict(close='close', check='check', chevron='expand_more', success='check_circle', warning='warning',
                             info='info', error='error', plus='add'),
    'feather': dict(close='x', check='check', chevron='chevron-down', success='check-circle', warning='alert-triangle',
                    info='info', error='alert-circle', plus='plus'),
}


def std(role):
    import tokens
    over = getattr(tokens, 'ICONS', {})
    if role in over:
        return over[role]
    pack = (CFG.get('pack') or 'tabler').replace('-filled', '').replace('-solid', '')
    return _STD.get(pack, _STD['tabler'])[role]
