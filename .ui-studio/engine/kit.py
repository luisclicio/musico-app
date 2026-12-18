"""Components drawn after the project's UI kit (config.json "kit" -> kits/<kit>.json) with the project's tokens.

Same names and parameters for every kit; the spec decides heights, radii and styles. A screen should use
these rather than drawing controls by hand, so a kit change redraws the whole design."""
import json, os
from core import F, T, I, Grow, reg, C, TONES, S, shadow, lit
from icons import std
import tokens

HERE = os.path.dirname(os.path.abspath(__file__))
_cfg = json.load(open(os.path.join(os.path.dirname(HERE), 'config.json')))
K = json.load(open(os.path.join(HERE, 'kits', _cfg['kit'] + '.json')))
R = K['radius']
L = {'cancel': 'Cancel', 'save': 'Save', 'close': 'Close'}
L.update(getattr(tokens, 'LABELS', {}))
ON_BRAND = '#FFFFFF'


def _on_brand():
    return C.get('onBrand', ON_BRAND)


def Button(parent, label, kind='default', icon=None, right=None, size='sm', fw=False):
    """kind: primary, default, subtle, light, danger."""
    h, fs = K['control'][size], K['text'][size]
    bg, fg, st = {
        'primary': (C['brand'], _on_brand(), None),
        'default': (C['surface'] if K['button']['default'] == 'outline' else C['sunken'], C['text'], C['borderStrong']),
        'subtle': (None, C['text'], None),
        'light': (C['brandSoft'], C['brandText'], None),
        'danger': (C['red'], _on_brand(), None),
    }[kind]
    b = F(parent, 'Button ' + (label or icon), row=True, h=h, w=h if not label else None, fw=fw, fill=bg, stroke=st, r=R['control'],
          gap=6, cross='center', align='center', pad=[0, 12, 0, 10 if icon else 12] if label else 0,
          shadow=shadow(K['button']['shadow']) if kind in ('primary', 'default') else None)
    if icon: I(b, icon, 16, fg)
    if label: T(b, label, fs, K['button']['weight'], fg)
    if right: I(b, right, 14, fg)
    return reg(b, 'button', label or icon)


def IconButton(parent, icon, kind='subtle', size=32, c=None):
    bg = {'subtle': None, 'default': C['surface'], 'light': C['brandSoft']}[kind]
    b = F(parent, 'IconButton ' + icon, row=True, w=size, h=size, r=R['control'], fill=bg, align='center', cross='center',
          stroke=C['borderStrong'] if kind == 'default' else None)
    I(b, icon, 18 if size >= 32 else 16, c or C['dim'])
    return reg(b, 'icon', icon)


def Badge(parent, text, tone='gray'):
    bg, fg = TONES[tone]
    st = K['badge']
    b = F(parent, 'Badge ' + text, row=True, h=22, pad=[0, 8, 0, 8], r=R['badge'], fill=None if st == 'outline' else bg,
          stroke=fg if st == 'outline' else None, cross='center')
    T(b, text, 12, 'm', fg, lh='16px')
    return b


def Avatar(parent, initials, size=28, tone='brand'):
    bg, fg = TONES[tone]
    a = F(parent, 'Avatar ' + initials, row=True, w=size, h=size, r=size / 2, fill=bg, align='center', cross='center')
    T(a, initials, max(10, round(size * 0.38)), 's', fg, lh='100%', ls=0)
    return a


def _field(parent, label, w, fw, desc=None):
    if not label:
        return parent, w, fw
    holder = F(parent, 'Field ' + label, col=True, gap=6, w=w, fw=fw and not w)
    T(holder, label, K['input']['label'][0], K['input']['label'][1], C['text'])
    return holder, None, True


def Input(parent, placeholder='', icon=None, w=None, fw=False, value=None, right=None, label=None, desc=None, size='sm', error=None):
    holder, w2, fw2 = _field(parent, label, w, fw)
    b = F(holder, 'Input', row=True, h=K['control'][size], w=w2, fw=fw2, fill=C[K['input']['fill']] if K['input']['fill'] else None,
          stroke=C['red'] if error else (C[K['input']['stroke']] if K['input']['stroke'] else None), r=R['control'], gap=8, pad=[0, 10, 0, 10], cross='center')
    if icon: I(b, icon, 16, C['faint'])
    T(b, value or placeholder, K['text'][size], 'r', C['text'] if value else C['faint'], fw=True, maxl=1)
    if right: I(b, right, 14, C['faint'])
    if error: T(holder, error, 12, 'r', C['red'], fw=True)
    elif desc: T(holder, desc, 12, 'r', C['dim'], fw=True)
    return b


def Select(parent, label=None, value='', placeholder='', w=None, fw=True, desc=None, icon=None):
    return Input(parent, placeholder, None, w=w, fw=fw and not w, value=value or None, right=icon or std('chevron'), label=label, desc=desc)


def Textarea(parent, label, value='', h=88, placeholder=''):
    holder, _, _ = _field(parent, label, None, True)
    b = F(holder, 'Textarea', col=True, fw=True, h=h, pad=[8, 10, 8, 10], r=R['control'],
          fill=C[K['input']['fill']] if K['input']['fill'] else None, stroke=(C[K['input']['stroke']] if K['input']['stroke'] else None))
    T(b, value or placeholder, 13, 'r', C['text'] if value else C['faint'], fw=True)
    return holder


def Checkbox(parent, on=False, size=16):
    b = F(parent, 'Checkbox', row=True, w=size, h=size, r=R['check'], fill=C['brand'] if on else C['surface'],
          stroke=None if on else C['borderStrong'], align='center', cross='center')
    if on: I(b, std('check'), 12, _on_brand(), sw=2.5)
    return b


def Check(parent, label, on=False, desc=None):
    r = F(parent, 'Check ' + label, row=True, gap=10, fw=bool(desc))
    Checkbox(r, on)
    tx = F(r, 'text', col=True, gap=2, fw=bool(desc))
    T(tx, label, 13, 'm' if desc else 'r', C['ink'])
    if desc: T(tx, desc, 12, 'r', C['dim'], fw=True)
    return r


def Radio(parent, label, on=False, desc=None, card=False):
    r = F(parent, 'Radio ' + label, row=True, fw=card, gap=10, pad=12 if card else 0, r=R['card'] - 2 if card else None,
          stroke=(C['brand'] if on else C['border']) if card else None, fill=C['brandSoft'] if on and card else None)
    F(r, 'dot', row=True, w=16, h=16, r=8, fill=C['surface'], stroke=C['brand'] if on else C['borderStrong'], sw=5 if on else 1)
    tx = F(r, 'text', col=True, fw=card, gap=2)
    T(tx, label, 13, 'm', C['ink'])
    if desc: T(tx, desc, 12, 'r', C['dim'], fw=card)
    return reg(r, 'seg', label)


def Switch(parent, on=True, label=None):
    w, h = K['switch']
    holder = F(parent, 'Switch ' + (label or ''), row=True, gap=10, cross='center') if label else parent
    s = F(holder, 'Switch', row=True, w=w, h=h, r=h / 2, pad=2, fill=C['brand'] if on else C['borderStrong'],
          align='max' if on else 'min', cross='center')
    F(s, 'thumb', w=h - 4, h=h - 4, r=(h - 4) / 2, fill='#FFFFFF', shadow=shadow('sm'))
    if label: T(holder, label, 13, 'r', C['ink'])
    return s


def Tabs(parent, items, active=0, counts=None, fw=True):
    """Each tab is registered as kind 'tab' with its label, so links.py can send it to the tab's frame."""
    pill = K['tabs'] == 'pill'
    t = F(parent, 'Tabs', row=True, h=36 if pill else 40, fw=fw and not pill, gap=2 if pill else 20, pad=3 if pill else None,
          r=R['control'] if pill else None, fill=C['sunken'] if pill else None,
          stroke=None if pill else C['border'], sides=None if pill else [0, 0, 1, 0], cross='center' if pill else 'max')
    for i, it in enumerate(items):
        on = i == active
        if pill:
            tab = F(t, 'Tab ' + it, row=True, fh=True, pad=[0, 12, 0, 12], gap=6, r=R['control'] - 2, cross='center',
                    fill=C['surface'] if on else None, shadow=shadow('sm') if on else None)
        else:
            tab = F(t, 'Tab ' + it, row=True, fh=True, gap=6, cross='center', stroke=C['brand'] if on else None, sw=2,
                    sides=[0, 0, 1, 0] if on else None)
        T(tab, it, 14 if not pill else 13, 'm' if on or pill else 'r', C['ink'] if on else C['dim'])
        if counts and counts[i] is not None:
            Badge(tab, str(counts[i]), 'brand' if on else 'gray')
        reg(tab, 'tab', it)
    return t


def Segmented(parent, options, active=0, icons=None):
    out = K['segmented'] == 'outline'
    s = F(parent, 'Segmented', row=True, h=K['control']['sm'], pad=0 if out else 3, r=R['control'], gap=0 if out else 2,
          fill=None if out else C['sunken'], stroke=C['borderStrong'] if out else None, cross='center', clip=True)
    for i, o in enumerate(options):
        on = i == active
        it = F(s, 'Option ' + o, row=True, fh=True, pad=[0, 10, 0, 10], r=0 if out else R['control'] - 2, gap=6, cross='center',
               fill=(C['brandSoft'] if out else C['surface']) if on else None, shadow=shadow('sm') if on and not out else None)
        if icons: I(it, icons[i], 15, C['ink'] if on else C['dim'])
        T(it, o, 13, 'm', C['ink'] if on else C['dim'])
        reg(it, 'seg', o)
    return s


def Card(parent, name='Card', pad=16, gap=12, w=None, fw=False, h=None, fh=False, row=False, fill=None):
    return F(parent, name, col=not row, row=row, pad=pad, gap=gap, w=w, fw=fw, h=h, fh=fh, fill=fill or C['surface'],
             stroke=C['border'], r=R['card'], shadow=shadow(K['card']['shadow']))


def Divider(parent, vertical=False, h=None):
    return F(parent, 'Divider', w=1, h=h or 20, fill=C['border']) if vertical else F(parent, 'Divider', h=1, fw=True, fill=C['border'])


def Kbd(parent, text):
    k = F(parent, 'Kbd', row=True, h=20, pad=[0, 5, 0, 5], r=5, fill=C['surface'], stroke=C['border'], cross='center')
    T(k, text, 11, 'm', C['dim'], lh='100%')
    return k


def Progress(parent, pct, tone='brand', w=200):
    bar = F(parent, 'Progress', h=6, w=w, r=3, fill=C['sunken'], row=True)
    F(bar, 'value', h=6, w=max(2, round(w * pct)), r=3, fill=C['brand'] if tone == 'brand' else TONES[tone][1])
    return bar


def Skeleton(parent, w=None, h=12, fw=False):
    return F(parent, 'Skeleton', w=w, h=h, fw=fw, r=6, fill=C['sunken'])


def Alert(parent, text, tone='blue', icon=None, title=None):
    a = F(parent, 'Alert', row=True, fw=True, gap=10, pad=[10, 12, 10, 12], r=R['control'], fill=TONES[tone][0])
    I(a, icon or std({'amber': 'warning', 'red': 'error', 'green': 'success'}.get(tone, 'info')), 16, TONES[tone][1])
    tx = F(a, 'text', col=True, fw=True, gap=2)
    if title: T(tx, title, 13, 's', TONES[tone][1])
    T(tx, text, 13, 'r', C['text'], fw=True)
    return a


def Empty(parent, icon, title, text, action=None, action_icon=None):
    e = F(parent, 'Empty', col=True, fw=True, fh=True, gap=10, cross='center', align='center', pad=40)
    b = F(e, 'mark', row=True, w=48, h=48, r=R['card'], fill=C['sunken'], align='center', cross='center'); I(b, icon, 24, C['dim'])
    T(e, title, 16, 's', C['ink'])
    T(e, text, 14, 'r', C['dim'], w=380, align='center')
    if action: Button(e, action, 'primary', action_icon or std('plus'))
    return e


def Table(parent, cols, rows, name='Table', rowh=52, select=False, link=None):
    """cols: [(title, width or 'fill', 'right'?)]. rows: lists of cells, each a str or fn(cell).
    Rows are registered as kind 'row' with `link` (or the table's name) as the label."""
    t = F(parent, name, col=True, fw=True, fill=C['surface'], stroke=C['border'], r=R['card'], clip=True)

    def line(cells, head, last=False):
        r = F(t, 'Head' if head else 'Row', row=True, fw=True, h=36 if head else rowh, fill=C['sunken'] if head else None,
              pad=[0, 16, 0, 16], gap=16, cross='center', stroke=None if last else C['border'], sides=[0, 0, 1, 0])
        if not head: reg(r, 'row', link or name)
        if select: Checkbox(r)
        for (title, width, *al), cell in zip(cols, cells):
            right = bool(al) and al[0] == 'right'
            cw = F(r, 'Cell', row=True, fw=width == 'fill', w=None if width == 'fill' else width, gap=8, cross='center',
                   align='max' if right else None, fh=True)
            if head: T(cw, title, 12, 'm', C['dim'])
            elif callable(cell): cell(cw)
            else: T(cw, str(cell), 13, 'r', C['text'], maxl=None if right else 1, fw=not right, tnum=right)
    line([c[0] for c in cols], True)
    for i, rw in enumerate(rows):
        line(rw, False, i == len(rows) - 1)
    return t


# ---------- overlays: drawn over a variant() of the screen under them ----------
def _size(root):
    fr = next(v for v in S.frames.values() if v['id'] == root)
    return fr['w'], fr['h']


def Scrim(root):
    w, h = _size(root)
    return reg(F(root, 'Scrim', x=0, y=0, w=w, h=h, fill=getattr(tokens, 'SCRIM', '#0000004D'), absolute=True), 'close', 'scrim')


def _head(box, title, sub=None):
    hd = F(box, 'Header', row=True, fw=True, pad=[18, 16, 14, 20], gap=10, stroke=C['border'], sides=[0, 0, 1, 0])
    tt = F(hd, 'title', col=True, fw=True, gap=4)
    T(tt, title, 17, 's', C['ink'])
    if sub: T(tt, sub, 13, 'r', C['dim'], fw=True)
    reg(IconButton(hd, std('close'), 'subtle', 30), 'close', 'x')


def _foot(box, primary, secondary, danger=False):
    ft = F(box, 'Footer', row=True, fw=True, pad=[12, 20, 12, 20], gap=8, cross='center', stroke=C['border'], sides=[1, 0, 0, 0])
    Grow(ft)
    if secondary: reg(Button(ft, secondary, 'default'), 'close', secondary)
    if primary: reg(Button(ft, primary, 'danger' if danger else 'primary'), 'close', primary)
    return ft


def Modal(root, title, sub=None, w=520, primary=None, secondary=None, danger=False, y=None, h=None):
    """Body of a centred dialog over `root`. Its buttons and the scrim close it (kind 'close')."""
    W, H = _size(root)
    primary = L['save'] if primary is None else primary
    secondary = L['cancel'] if secondary is None else secondary
    Scrim(root)
    box = F(root, 'Modal ' + title, col=True, w=w, h=h, x=(W - w) // 2, y=y if y is not None else H // 8, fill=C['surface'],
            r=R['overlay'], shadow=shadow('md'), absolute=True, clip=True)
    _head(box, title, sub)
    body = F(box, 'Body', col=True, fw=True, fh=bool(h), pad=20, gap=16)
    if primary or secondary: _foot(box, primary, secondary, danger)
    return body


def Drawer(root, title, sub=None, w=520, primary=None, secondary=None):
    W, H = _size(root)
    primary = L['save'] if primary is None else primary
    secondary = L['cancel'] if secondary is None else secondary
    Scrim(root)
    box = F(root, 'Drawer ' + title, col=True, w=w, h=H, x=W - w, y=0, fill=C['surface'], shadow=shadow('md'), absolute=True, clip=True)
    _head(box, title, sub)
    body = F(box, 'Body', col=True, fw=True, fh=True, pad=20, gap=16, clip=True)
    if primary or secondary: _foot(box, primary, secondary)
    return body


def Sheet(root, title, h=520, primary=None):
    """Bottom sheet for phone frames."""
    W, H = _size(root)
    Scrim(root)
    box = F(root, 'Sheet ' + title, col=True, w=W, h=h, x=0, y=H - h, fill=C['surface'], r=16, shadow=shadow('md'),
            absolute=True, clip=True)
    F(F(box, 'handle row', row=True, fw=True, pad=[8, 0, 0, 0], align='center'), 'handle', w=36, h=4, r=2, fill=C['borderStrong'])
    hd = F(box, 'Header', row=True, fw=True, pad=[8, 16, 8, 20], cross='center'); T(hd, title, 17, 's', C['ink']); Grow(hd)
    reg(IconButton(hd, std('close'), 'subtle', 30), 'close', 'x')
    body = F(box, 'Body', col=True, fw=True, fh=True, pad=[8, 20, 20, 20], gap=14, clip=True)
    if primary: reg(Button(F(box, 'Footer', row=True, fw=True, pad=[0, 20, 28, 20]), primary, 'primary', size='lg', fw=True), 'close', primary)
    return body


def Popover(root, x, y, w=320, name='Popover'):
    return F(root, name, col=True, x=x, y=y, w=w, fill=C['surface'], r=R['card'], shadow=shadow('md'), stroke=C['border'], absolute=True, clip=True)


def Toast(root, text, tone='green', action=None):
    W, H = _size(root)
    t = F(root, 'Toast', row=True, x=W - 420, y=H - 84, w=380, pad=[12, 14, 12, 14], gap=10, r=R['control'] + 2, fill=C['ink'], cross='center',
          absolute=True, shadow=shadow('md'))
    I(t, std('success' if tone == 'green' else 'warning'), 18, C['page'])
    T(t, text, 13, 'r', C['page'], fw=True)
    if action: T(t, action, 13, 's', C['page'])
    return t
