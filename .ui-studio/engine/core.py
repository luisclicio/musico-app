"""The scene: pages, frames, text and icons described with no design tool in mind.

Screens call F (frame), T (text) and I (icon), or the kit's components built on them. Every clickable
piece is registered with reg(); build.py turns the registrations into links through the project's rules.
A backend (backends/<name>.py) writes the scene in its tool's format."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
sys.path.insert(0, PROJECT)

import tokens  # noqa: E402  the project's tokens.py

# ---------- tokens and colour scheme ----------
C = dict(tokens.COLORS['light'])
TONES = {}
SCHEME = ['light']


def _tones():
    TONES.clear()
    for t in tokens.TONES:
        TONES[t] = (C[t + 'Soft'], C[t + 'Text'] if t + 'Text' in C else C[t])


_tones()


def lit(c):
    """A colour written by hand: its dark twin from tokens.REMAP when drawing in the dark scheme."""
    if SCHEME[0] == 'dark' and isinstance(c, str):
        return getattr(tokens, 'REMAP', {}).get(c.upper(), c)
    return c


def set_scheme(name):
    SCHEME[0] = name
    C.clear(); C.update(tokens.COLORS[name])
    _tones()


FONT = tokens.FONT
WEIGHT = {'r': 400, 'm': 500, 's': 600, 'b': 700}


def shadow(level):
    return [dict(s) for s in tokens.SHADOWS.get(level, [])] if level else None


# ---------- the scene ----------
class Scene:
    def __init__(self):
        self.pages = []      # {'name', 'slug', 'bg', 'nodes': [...]}
        self.n = 0
        self.frames = {}     # slug -> {'id', 'title', 'page'}
        self.order = []
        self.regs = []       # (id, kind, label, slug)
        self.direct = []     # (id, dest slug or 'back')
        self.flows = []      # (name, start slug)

    def page(self, name, slug):
        self.pages.append({'name': name, 'slug': slug, 'bg': lit(tokens.CANVAS), 'nodes': []})

    def node(self, typ, parent, name, props, **geom):
        self.n += 1
        self.pages[-1]['nodes'].append({'id': self.n, 'type': typ, 'parent': parent, 'name': name, 'props': props, **geom})
        return self.n

    def set(self, nid, **props):
        for nd in self.pages[-1]['nodes']:
            if nd['id'] == nid:
                nd['props'].update(props)


S = Scene()
CUR = [None]                 # slug of the frame being drawn
PAGE_X = [0]
ROOT = [None]
OVERRIDE = [None]            # (title, slug) for the next Board: variants
PREFIX = ['', '']            # title suffix and slug prefix, while drawing a scheme twin
GAP = 120


def page(name, slug):
    S.page(name, slug)
    PAGE_X[0] = 0


def reg(nid, kind, label):
    """Mark a clickable piece; links.py decides where it goes."""
    S.regs.append((nid, kind, label, CUR[0]))
    return nid


def link(nid, dest):
    """A link written by hand: dest is a frame's slug or 'back'."""
    S.direct.append((nid, dest))
    return nid


def flow(name, start):
    S.flows.append((name, start))


# ---------- primitives ----------
def F(parent=None, name='', w=None, h=None, x=None, y=None, row=False, col=False, fill=None, gap=None, pad=None,
      r=None, stroke=None, sw=1, align=None, cross=None, fw=False, fh=False, hugw=False, hugh=False, clip=None,
      shadow=None, absolute=False, wrap=None, sides=None, dash=None, opacity=None, blur=None):
    """Frame. blur: a layer blur radius (the frame and its content). row/col: auto layout. fw/fh: fill the parent; hugw/hugh: hug the content.
    align: main axis (min, center, max, between); cross: cross axis (min, center, max)."""
    p = {'fill': lit(fill) if fill else None}
    if row: p['layout'] = 'row'
    if col: p['layout'] = 'column'
    if gap is not None: p['gap'] = gap
    if pad is not None: p['padding'] = pad if isinstance(pad, list) else [pad] * 4
    if r is not None: p['radius'] = r
    if stroke:
        p['stroke'] = lit(stroke); p['strokeWidth'] = sw
        if sides: p['strokeSides'] = sides
        if dash: p['dash'] = dash
    if align: p['align'] = align
    if cross: p['cross'] = cross
    if shadow: p['shadow'] = shadow
    if blur: p['blur'] = blur
    if clip is not None: p['clip'] = clip
    if wrap: p['wrap'] = True
    if absolute: p['absolute'] = True
    if opacity is not None: p['opacity'] = opacity
    p['sizeH'] = 'fill' if fw else 'hug' if hugw else None
    p['sizeV'] = 'fill' if fh else 'hug' if hugh else None
    if (row or col) and w is None and not fw: p['sizeH'] = p['sizeH'] or 'hug'
    if (row or col) and h is None and not fh: p['sizeV'] = p['sizeV'] or 'hug'
    return S.node('frame', parent, name or None, p, w=w, h=h, x=x, y=y)


def T(parent, text, size=14, wt='r', c=None, fw=False, w=None, lh=None, align=None, name=None, ls=None, tnum=False,
      maxl=None, deco=None, font=None):
    """Text. wt: r, m, s, b. fw: fill the parent's width and wrap. maxl: lines before an ellipsis."""
    p = {'font': font or FONT, 'size': size, 'weight': WEIGHT[wt], 'fill': lit(c) or C['text'],
         'lineHeight': lh or ('140%' if size <= 14 else '125%')}
    if ls is not None: p['letterSpacing'] = ls
    elif size >= 20: p['letterSpacing'] = '-1.5%'
    if align: p['textAlign'] = align
    if tnum: p['tabular'] = True
    if deco: p['decoration'] = deco
    if fw: p['sizeH'] = 'fill'; p['wrap'] = True
    if maxl: p['maxLines'] = maxl
    if w: p['wrap'] = True
    return S.node('text', parent, name or text[:40], p, w=w, text=text)


def I(parent, name, size=16, c=None, sw=None):
    """Icon from the project's icon pack, drawn as a vector."""
    import icons
    path, style = icons.path(name, size)
    box = F(parent, 'icon ' + name, w=size, h=size)
    col = lit(c) or C['dim']
    if style == 'fill':
        p = {'fill': col}
    else:
        base = sw or icons.STROKE
        p = {'fill': None, 'stroke': col, 'strokeWidth': base * size / 24 * (1.2 if size < 20 else 1), 'cap': 'round', 'join': 'round'}
    S.node('vector', box, name, p, x=0, y=0, path=path)
    return box


def Grow(parent):
    return F(parent, 'space', w=1, h=1, fw=True)


def Row(parent, gap=12, name='row', **kw):
    return F(parent, name, row=True, fw=True, gap=gap, **kw)


def Col(parent, gap=12, name='column', **kw):
    return F(parent, name, col=True, fw=True, gap=gap, **kw)


# ---------- frames on the canvas ----------
def Board(title, slug, w=1440, h=900, fill=None, y=0):
    """A top-level frame, laid out as a column. Screens are boards with the project's shell inside (shell.py)."""
    if OVERRIDE[0]:
        title, slug = OVERRIDE[0]; OVERRIDE[0] = None
    base = slug
    title, slug = title + PREFIX[0], PREFIX[1] + slug
    if slug in S.frames:
        raise SystemExit(f'two frames named "{slug}"')
    x = PAGE_X[0]; PAGE_X[0] += w + GAP
    f = F(None, title, w=w, h=h, x=x, y=y, col=True, fill=fill or C['page'], clip=True)
    S.frames[slug] = {'id': f, 'title': title, 'page': S.pages[-1]['slug'], 'w': w, 'h': h, 'base': base, 'prefix': PREFIX[1]}
    S.order.append(slug)
    CUR[0] = slug; ROOT[0] = f
    return f


def variant(fn, title, slug, *args, **kw):
    """Draw fn() again under another frame name and return its root, to put something over it."""
    OVERRIDE[0] = (title, slug)
    fn(*args, **kw)
    return ROOT[0]


TAB = [0]


def tab_view(fn, tab, title, slug):
    """Draw fn() with tab `tab` active; screens read TAB[0] to pick the tab and its rows."""
    TAB[0] = tab
    try:
        return variant(fn, title, slug)
    finally:
        TAB[0] = 0


class scheme:
    """with scheme('dark', ' (dark)', 'dark-'): draw twins of screens in another colour scheme."""
    def __init__(self, name, title_suffix='', slug_prefix=''):
        self.a = (name, title_suffix, slug_prefix)

    def __enter__(self):
        set_scheme(self.a[0]); PREFIX[:] = [self.a[1], self.a[2]]
        S.pages[-1]['bg'] = lit(tokens.CANVAS)

    def __exit__(self, *e):
        set_scheme('light'); PREFIX[:] = ['', '']
