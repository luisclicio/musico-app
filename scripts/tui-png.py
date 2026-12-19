"""Draws a terminal screenshot (nsh's JSON grid of cells) as a PNG, through
an SVG that rsvg-convert renders: python3 tui-png.py shot.json out.png"""
import json, subprocess, sys
from xml.sax.saxutils import escape

BG, FG = '#16191f', '#d6d7da'
NAMED = {'black': '#16191f', 'red': '#ff6170', 'green': '#8fc21f', 'yellow': '#e3c069', 'blue': '#7aaeff',
         'magenta': '#ae97de', 'cyan': '#5ee0c8', 'gray': '#9a9ea5', 'darkgray': '#3a3e46', 'lightred': '#ff8a95',
         'lightgreen': '#b4e04a', 'lightyellow': '#f0d48a', 'lightblue': '#93beff', 'lightmagenta': '#c9b8ff',
         'lightcyan': '#7ae7d3', 'white': '#eeeff1'}
BOX = {'│': 'ud', '─': 'lr', '┌': 'rd', '┐': 'ld', '└': 'ru', '┘': 'lu', '├': 'udr', '┤': 'udl', '┬': 'lrd', '┴': 'lru',
       '╭': 'rd', '╮': 'ld', '╰': 'ru', '╯': 'lu'}
CW, CH, PAD, SIZE = 9, 19, 24, 15


def colour(c, default):
    return default if c in (None, 'reset') else NAMED.get(c.lower(), c)


def main(src, out):
    shot = json.load(open(src))
    rows = shot['rows']
    w, h = len(rows[0]) * CW + 2 * PAD, len(rows) * CH + 2 * PAD
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">',
             f'<rect width="{w}" height="{h}" rx="12" fill="{BG}"/>']
    for y, row in enumerate(rows):
        for x, cell in enumerate(row):
            bg = colour(cell['bg'], None)
            # Text on the strong selection (a hex fill: the accent) is the
            # theme's dark `primary-foreground`, which the grid reports as a
            # named colour or `reset`.
            fg = BG if cell['bg'].startswith('#') else colour(cell['fg'], FG)
            mods = cell['modifiers']
            if 'reversed' in mods:
                fg, bg = bg or BG, fg
            px, py = PAD + x * CW, PAD + y * CH
            if bg:
                parts.append(f'<rect x="{px}" y="{py}" width="{CW}" height="{CH}" fill="{bg}"/>')
            sym = cell['symbol']
            if sym in BOX:
                # Box drawing as lines: a font's glyphs leave gaps between rows.
                cx, cy = px + CW / 2, py + CH / 2
                ends = {'l': (px, cy), 'r': (px + CW, cy), 'u': (cx, py), 'd': (cx, py + CH)}
                op = ' opacity="0.55"' if 'dim' in mods else ''
                for e in BOX[sym]:
                    x2, y2 = ends[e]
                    parts.append(f'<line x1="{cx}" y1="{cy}" x2="{x2}" y2="{y2}" stroke="{fg}" stroke-width="1"{op}/>')
            elif sym.strip():
                style = ' font-weight="bold"' if 'bold' in mods else ''
                style += ' opacity="0.55"' if 'dim' in mods else ''
                style += ' text-decoration="underline"' if 'underlined' in mods else ''
                parts.append(f'<text x="{px}" y="{py + CH - 5}" fill="{fg}"{style}>{escape(sym)}</text>')
    parts.append('</svg>')
    svg = '\n'.join(parts).replace('<svg ', f'<svg font-family="Adwaita Mono" font-size="{SIZE}" ', 1)
    subprocess.run(['rsvg-convert', '-o', out], input=svg.encode(), check=True)


main(*sys.argv[1:3])
