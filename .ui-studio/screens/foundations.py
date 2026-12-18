"""Foundations: the tokens and the kit's components as the design uses them."""
from core import *
from kit import *
import tokens


def draw():
    with scheme('dark'):
        _draw()
    with scheme('light', ' (claro)', 'light-'):
        _draw()


def _draw():
    root = Board('Foundations', 'foundations', h=1100)
    body = F(root, 'body', col=True, fw=True, pad=48, gap=40)
    T(body, 'Foundations', 32, 's', C['ink'])
    sw = Row(body, 12, 'colours', wrap=True)
    for k in ('page', 'side', 'surface', 'sunken', 'border', 'ink', 'text', 'dim', 'brand', 'brandSoft', 'red', 'amber', 'green', 'blue', 'violet'):
        c = F(sw, k, col=True, w=120, gap=6)
        F(c, 'swatch', w=120, h=64, r=10, fill=C[k], stroke=C['border'])
        T(c, k, 12, 'm', C['ink']); T(c, C[k], 12, 'r', C['dim'])
    ty = Col(body, 8, 'type')
    for s, w, t in ((32, 's', 'Page title'), (24, 's', 'Screen title'), (17, 's', 'Section title'), (14, 'r', 'Body text, the size most of the interface reads at.'), (12, 'r', 'Caption and helper text')):
        T(ty, t, s, w, C['ink'] if s > 14 else C['text'])
    r = Row(body, 10, 'buttons', cross='center')
    for k in ('primary', 'default', 'light', 'subtle', 'danger'):
        Button(r, k.capitalize(), k)
    Button(r, 'With icon', 'primary', std('plus'))
    r = Row(body, 16, 'fields')
    Input(r, 'Placeholder', label='Text field', w=280)
    Select(r, label='Select', value='An option', w=240)
    Input(r, '', label='With error', value='wrong value', error='This needs fixing', w=240)
    r = Row(body, 24, 'controls', cross='center')
    Check(r, 'Checkbox', True); Check(r, 'Unchecked'); Radio(r, 'Radio', True); Switch(r, True, 'Switch'); Switch(r, False)
    Segmented(r, ['Day', 'Week', 'Month'], 1)
    r = Row(body, 8, 'badges', cross='center')
    for t in tokens.TONES:
        Badge(r, t.capitalize(), t)
    Tabs(body, ['Overview', 'Activity', 'Settings'], 0, counts=[None, 4, None], fw=True)
    r = Row(body, 16, 'cards')
    for tone in ('blue', 'amber', 'green'):
        c = Card(r, fw=True); Alert(c, 'An alert inside a card, in the ' + tone + ' tone.', tone)
