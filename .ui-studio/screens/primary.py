"""Primary colour options: four directions for the app's primary (today the
Native Shell gallery's lime; the blue was picked as the default on
2026-12-18, and every option became a setting). Each draws the library in both schemes and the
now-playing page, with the cover accent off, so the primary is what shows
(play, sliders, selection, the logo tile, the backdrop's light)."""
import tokens
import shell
import screens.desktop as desktop
from core import *
from kit import *

# name, slug, idea, {scheme: (brand, brandHover, brandSoft, brandText, onBrand)}
OPTIONS = [
    ('Violeta', 'violet', 'Calma e noturna; combina com a capa desfocada e destoa das capas quentes.', {
        'dark': ('#796CDA', '#9E95E4', '#1A1924', '#9E95E4', '#100D26'),
        'light': ('#4F40BF', '#4F40BF', '#EDECF4', '#392E8A', '#FFFFFF')}),
    ('Coral', 'coral', 'Quente e enérgica, de player de música; o botão de tocar salta mais.', {
        'dark': ('#DA836C', '#E4A595', '#241B19', '#E4A595', '#26120D'),
        'light': ('#BF5A40', '#BF5A40', '#F4EDEC', '#8A412E', '#FFFFFF')}),
    ('Aqua', 'aqua', 'Fresca e limpa; perto do lima de hoje, mas menos ácida.', {
        'dark': ('#6CDAC7', '#95E4D7', '#192422', '#95E4D7', '#0D2622'),
        'light': ('#40BFA9', '#40BFA9', '#ECF4F2', '#2E8A7A', '#0D2622')}),
    ('Lima', 'lime', 'A cor da galeria do Native Shell, a primeira do app.', {
        'dark': ('#BADA6C', '#CDE495', '#212419', '#CDE495', '#1F260D'),
        'light': ('#9ABF40', '#9ABF40', '#F1F4EC', '#6F8A2E', '#1F260D')}),
]
KEYS = ('brand', 'brandHover', 'brandSoft', 'brandText', 'onBrand')


def option(name, slug, colors):
    saved = {s: dict(tokens.COLORS[s]) for s in colors}
    acc = (shell.ACC, shell.ON_ACC, desktop.ACC, desktop.ON_ACC)
    try:
        for s, vals in colors.items():
            tokens.COLORS[s].update(dict(zip(KEYS, vals)))
        for s, suffix in (('dark', ''), ('light', ' (claro)')):
            with scheme(s, f' — {name}{suffix}', f'{slug}-{s}-'):
                # The cover accent off: the primary plays the accent's part.
                shell.ACC = desktop.ACC = C['brand']
                shell.ON_ACC = desktop.ON_ACC = C['onBrand']
                desktop.all_tracks()
                if s == 'dark':
                    desktop.now_playing()
    finally:
        for s in saved:
            tokens.COLORS[s].clear(); tokens.COLORS[s].update(saved[s])
        shell.ACC, shell.ON_ACC, desktop.ACC, desktop.ON_ACC = acc


def draw():
    for name, slug, idea, colors in OPTIONS:
        option(name, slug, colors)
