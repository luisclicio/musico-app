"""The brand: the monogram (chosen from four options on 2026-12-18) as the
app icon, the tray glyph and the logo. The mark is shapes in a 100×100 box,
drawn here as vectors and written as SVG files (build/brand/option-3/) for
the app (app/assets/icon.svg, app/src/ui/brand/mark.svg, app/src/assets/tray.svg).

A shape is (path, 'fill' or 'stroke', role, stroke width). Roles: 'bg' (the
icon's tile, left out of the one-colour tray glyph), 'fg' and 'accent'."""
import os
from core import *
from kit import *
import icons

LIME, INK, PAPER = '#7AAEFF', '#0A1730', '#F5F7F2'  # LIME: the app's primary (blue since 2026-12-18)
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rr(x, y, w, h, r):
    """A rounded rectangle as path data."""
    return (f'M{x + r} {y} H{x + w - r} A{r} {r} 0 0 1 {x + w} {y + r} V{y + h - r} A{r} {r} 0 0 1 {x + w - r} {y + h} '
            f'H{x + r} A{r} {r} 0 0 1 {x} {y + h - r} V{y + r} A{r} {r} 0 0 1 {x + r} {y} Z')


def circle(cx, cy, r):
    return f'M{cx - r} {cy} A{r} {r} 0 1 0 {cx + r} {cy} A{r} {r} 0 1 0 {cx - r} {cy} Z'


TILE = rr(0, 0, 100, 100, 23)


def monograma():
    m = 'M26 72 V46 A12 12 0 0 1 50 46 V72 M50 46 A12 12 0 0 1 74 46 V72'
    return [(TILE, 'fill', 'bg', 0), (m, 'stroke', 'fg', 11), (circle(74, 28, 6), 'fill', 'fg', 0)]


MARKS = {3: monograma}
# Tile and glyph colours per option: (bg, fg).
COLOURS = {3: (LIME, INK)}


# One-colour glyphs for the tray, where a hole cannot be a second colour:
# drawn as outlines where the colour mark has holes.
TRAY = {}


def shapes(opt, mono):
    return TRAY[opt]() if mono and opt in TRAY else MARKS[opt]()


def Mark(parent, opt, size, mono=None, name='mark'):
    """The mark at `size` px; `mono` draws only the glyph in that colour (the tray)."""
    bg, fg = COLOURS[opt]
    box = F(parent, name, w=size, h=size)
    k = size / 100
    for d, kind, role, sw in shapes(opt, mono):
        if mono and role == 'bg' and d == TILE:
            continue
        col = mono if mono else (bg if role == 'bg' else fg)
        if mono and role == 'bg':
            col = None  # holes in a one-colour glyph: left as the panel's colour below
        p = {'fill': lit(col) if col else None} if kind == 'fill' else \
            {'fill': None, 'stroke': lit(col) if col else None, 'strokeWidth': sw * k, 'cap': 'round', 'join': 'round'}
        if col is None:
            continue
        S.node('vector', box, role, p, x=0, y=0, path=icons._transform(d, k, 0, 0))
    return box


def svg(opt, mono=False):
    """The mark as an SVG file: the tile in colour, or the tray's template (black glyph, holes cut)."""
    bg, fg = COLOURS[opt]
    parts = []
    for d, kind, role, sw in shapes(opt, mono):
        if mono and role == 'bg' and d == TILE:
            continue
        col = '#000' if mono else (bg if role == 'bg' else fg)
        if mono and role == 'bg':
            col = '#fff'  # a hole: the panel shows through once the template is painted
            continue
        attrs = f'fill="{col}"' if kind == 'fill' else f'fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"'
        parts.append(f'<path d="{d}" {attrs}/>')
    # The one-colour glyph is cut to the monogram's bounds, so it fills the
    # space it is given (the sidebar's chip, the tray).
    box = '18 18 64 64' if mono and opt == 3 else '0 0 100 100'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}">{"".join(parts)}</svg>\n'


def write_files():
    for opt in MARKS:
        out = os.path.join(HERE, 'build', 'brand', f'option-{opt}')
        os.makedirs(out, exist_ok=True)
        open(os.path.join(out, 'icon.svg'), 'w').write(svg(opt))
        open(os.path.join(out, 'tray.svg'), 'w').write(svg(opt, mono=True))


def sheet(opt, title, idea, ref):
    """One option's page: the icon large and small, the tray glyph on dark and light panels, the logo with the name."""
    root = Board(f'Marca — {title}', 'brand', 1200, 470)
    head = F(root, 'head', col=True, fw=True, pad=[32, 40, 8, 40], gap=4)
    T(head, f'Marca — {title}', 24, 's', C['ink'])
    T(head, f'{idea} Referência: {ref}.', 14, 'r', C['dim'], fw=True)
    row = F(root, 'row', row=True, fw=True, pad=[24, 40, 0, 40], gap=40)
    big = F(row, 'Ícone do app', col=True, gap=10)
    Mark(big, opt, 256)
    T(big, 'Ícone do app (1024 px)', 12, 'r', C['dim'])
    right = F(row, 'right', col=True, fw=True, gap=28)
    small = F(right, 'Tamanhos', col=True, gap=10)
    T(small, 'Tamanhos pequenos', 13, 'm', C['ink'])
    sz = F(small, 'sizes', row=True, gap=20, cross='max')
    for s in (64, 48, 32, 24, 16):
        Mark(sz, opt, s, name=f'{s}px')
    tray = F(right, 'Bandeja', col=True, gap=10)
    T(tray, 'Bandeja (monocromático)', 13, 'm', C['ink'])
    panels = F(tray, 'panels', row=True, gap=16)
    for fill, ink, label in ((INK, '#FFFFFF', 'painel escuro'), (PAPER, '#000000', 'painel claro')):
        p = F(panels, label, row=True, h=36, pad=[0, 14, 0, 14], gap=14, r=8, fill=fill, cross='center')
        for s in (24, 22, 16):
            Mark(p, opt, s, mono=ink, name=f'tray {s}')
        T(p, '12:40', 13, 'm', ink)
    logo = F(right, 'Logotipo', col=True, gap=10)
    T(logo, 'Logotipo', 13, 'm', C['ink'])
    lr = F(logo, 'logos', row=True, gap=16)
    for fill, ink in ((INK, '#FFFFFF'), (PAPER, INK)):
        l = F(lr, 'logo', row=True, pad=[18, 24, 18, 20], gap=14, r=12, fill=fill, cross='center')
        Mark(l, opt, 44)
        T(l, 'musico', 34, 's', ink, ls=-0.5)


OPTIONS = [
    (3, 'Monograma', 'O "m" de musico desenhado com traços arredondados e um ponto: marca própria.', 'Amberol (GNOME) e Plexamp'),
]


def draw():
    write_files()
    with scheme('dark'):
        for o in OPTIONS:
            sheet(*o)
