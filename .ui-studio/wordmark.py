"""Writes the "musico" wordmark as outlines (build/brand/wordmark.svg), from
the Figtree the app ships, so it looks the same everywhere and the app
can tint it. Needs fontTools: `python -m venv /tmp/v && /tmp/v/bin/pip install
fonttools && /tmp/v/bin/python .ui-studio/wordmark.py`."""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, '..', 'app', 'src', 'ui', 'fonts', 'Figtree.ttf')
TEXT, WEIGHT, TRACKING = 'musico', 600, -0.5 / 34  # as the mockups' logo: semibold, -0.5 pt at 34 pt

font = TTFont(FONT)
if 'fvar' in font:
    from fontTools.varLib.instancer import instantiateVariableFont
    font = instantiateVariableFont(font, {'wght': WEIGHT})
glyphs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
upm = font['head'].unitsPerEm

svg_pen = SVGPathPen(glyphs)
bounds = BoundsPen(glyphs)
x = 0
for ch in TEXT:
    name = cmap[ord(ch)]
    # Font units are y-up; SVG is y-down.
    glyphs[name].draw(TransformPen(svg_pen, (1, 0, 0, -1, x, 0)))
    glyphs[name].draw(TransformPen(bounds, (1, 0, 0, -1, x, 0)))
    x += hmtx[name][0] + TRACKING * upm
x0, y0, x1, y1 = bounds.bounds
pad = 0
out = os.path.join(HERE, 'build', 'brand', 'wordmark.svg')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0 - pad:.0f} {y0 - pad:.0f} {x1 - x0 + 2 * pad:.0f} {y1 - y0 + 2 * pad:.0f}">'
                     f'<path d="{svg_pen.getCommands()}" fill="#000"/></svg>\n')
print(out, f'{x1 - x0:.0f}x{y1 - y0:.0f}')
