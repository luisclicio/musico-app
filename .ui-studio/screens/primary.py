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
        'dark': ('#A99BFF', '#B9AEFF', '#26223F', '#B9AEFF', '#140F33'),
        'light': ('#7C6CF2', '#6C5BE6', '#ECE9FD', '#5241CC', '#FFFFFF')}),
    ('Coral', 'coral', 'Quente e enérgica, de player de música; o botão de tocar salta mais.', {
        'dark': ('#FF8A6B', '#FF9E84', '#3A231D', '#FF9E84', '#2A0E06'),
        'light': ('#F0704F', '#E35F3E', '#FDE9E3', '#B2401F', '#FFFFFF')}),
    ('Aqua', 'aqua', 'Fresca e limpa; perto do lima de hoje, mas menos ácida.', {
        'dark': ('#5EE0C8', '#7AE7D3', '#183530', '#7AE7D3', '#04201B'),
        'light': ('#22B39A', '#1BA38B', '#DDF5F0', '#0E7564', '#FFFFFF')}),
    ('Lima', 'lime', 'A cor da galeria do Native Shell, a primeira do app.', {
        'dark': ('#C4EC6A', '#D0F283', '#2B3424', '#C4EC6A', '#13160C'),
        'light': ('#B4E04A', '#A6D23C', '#E9F3D3', '#4A840A', '#13160C')}),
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
