"""Musico's frame around every screen: sidebar (wide or icon rail), content, player bar.
Sample data is fictitious. ACC is the accent taken from the current track's cover."""
from core import *
from kit import *

# ---------- sample data (fictitious) ----------
# (title, artist, folder, duration, favourite, cover colour)
TRACKS = [
    ('Maré Alta', 'Lívia Torres', 'Música/Lívia Torres', '3:58', True, '#F2A65A'),
    ('Janela Aberta', 'Lívia Torres', 'Música/Lívia Torres', '4:12', False, '#F2A65A'),
    ('Concreto e Flor', 'Os Paralelos', 'Música/Os Paralelos', '3:21', True, '#6FA8DC'),
    ('Sinal Fraco', 'Os Paralelos', 'Música/Os Paralelos', '2:47', False, '#6FA8DC'),
    ('Noite de Quarta', 'Duo Ventania', 'Música/Duo Ventania', '5:03', False, '#B48EDB'),
    ('Café Frio', 'Rafa Moreno', 'Downloads/Singles', '3:09', True, '#E07B7B'),
    ('Trem das Seis', 'Banda Retalho', 'Música/Banda Retalho', '4:36', False, '#7BC4A4'),
    ('Ladeira', 'Banda Retalho', 'Música/Banda Retalho', '3:44', False, '#7BC4A4'),
    ('Pó de Estrela', 'Clara Nunes Lima', 'Música/Clara Nunes Lima', '4:01', True, '#E3C35A'),
    ('Voltar pra Casa', 'Clara Nunes Lima', 'Música/Clara Nunes Lima', '3:33', False, '#E3C35A'),
    ('Ruído Branco', 'Fio Terra', 'Downloads/Singles', '6:18', False, '#8C96A8'),
    ('Primeira Luz', 'Duo Ventania', 'Música/Duo Ventania', '3:52', False, '#B48EDB'),
    ('Asfalto Quente', 'Rafa Moreno', 'Downloads/Singles', '2:58', False, '#E07B7B'),
    ('Domingo Lento', 'Lívia Torres', 'Música/Lívia Torres', '4:27', True, '#F2A65A'),
]
PLAYLISTS = [('Para estudar', 42), ('Viagem de carro', 27), ('Manhãs', 18), ('Treino', 33)]
FOLDERS = [('~/Música', 3412), ('~/Downloads/Singles', 168)]
NOW = 0                       # index of the track playing
ACC = '#F2A65A'               # accent from the playing cover
ON_ACC = '#1C1307'
ACC_DEEP = '#2A2018'          # cover accent, mixed into the page (now-playing background)

NAV = [('Todas as faixas', 'list-music'), ('Pastas', 'folder'), ('Favoritas', 'heart')]


def Cover(parent, color, size=40, r=6):
    """Cover art placeholder: the cover's colour with a disc mark (real covers come from the tags)."""
    c = F(parent, 'Cover', row=True, w=size, h=size, r=r, fill=color, align='center', cross='center', clip=True)
    F(c, 'disc', w=size * 0.55, h=size * 0.55, r=size, fill='#FFFFFF33')
    return c


def Ambient(root, w, h, color, strength=1.0):
    """The playing cover, enlarged and heavily blurred, behind a page (the app's filter: blur(), not a backdrop blur,
    which Linux does not draw). A scrim in the page's colour keeps text legible over it."""
    a = F(root, 'Ambient', w=w, h=h, x=0, y=0, absolute=True, clip=True, fill=C['page'])
    side = max(w, h) * 0.9
    art = F(a, 'cover blurred', w=side, h=side, x=-side * 0.2, y=-side * 0.25, r=side * 0.1, fill=color, blur=round(side * 0.18),
            opacity=0.9 * strength)
    F(art, 'disc', w=side * 0.55, h=side * 0.55, x=side * 0.22, y=side * 0.22, r=side, fill='#FFFFFF33')
    F(a, 'cover echo', w=side * 0.7, h=side * 0.7, x=w - side * 0.45, y=h - side * 0.5, r=side, fill=color, blur=round(side * 0.2),
      opacity=0.45 * strength)
    F(a, 'scrim', w=w, h=h, x=0, y=0, fill=C['page'] + ('99' if strength >= 1 else 'B3'))
    return a


# ---------- sidebar ----------
def _nav_item(side, label, icon, on, rail=False, right=None):
    it = F(side, 'Nav ' + label, row=True, fw=not rail, w=44 if rail else None, h=36, pad=0 if rail else [0, 10, 0, 10], gap=10, r=7,
           cross='center', align='center' if rail else None, fill=C['sunken'] if on else None)
    I(it, icon, 18, C['brand'] if on else C['dim'])
    if not rail:
        T(it, label, 14, 'm' if on else 'r', C['ink'] if on else C['text'], fw=True, maxl=1)
        if right: T(it, right, 12, 'r', C['faint'], tnum=True)
    reg(it, 'nav', label)
    return it


def Sidebar(lay, active, rail=False, search=None, scanning=False):
    side = F(lay, 'Sidebar', col=True, w=64 if rail else 248, fh=True, pad=[14, 10, 12, 10] if rail else [16, 12, 12, 12], gap=2,
             fill=C['side'], stroke=C['border'], sides=[0, 1, 0, 0], cross='center' if rail else None)
    if rail:
        lg = F(side, 'logo', row=True, w=36, h=36, r=9, fill=C['brand'], align='center', cross='center')
        _mark(lg, 18)
        F(side, 'gap', w=1, h=10)
        for label, icon in NAV:
            _nav_item(side, label, icon, label == active, rail=True)
        F(side, 'rule', w=28, h=1, fill=C['border'])
        _nav_item(side, 'Playlists', 'list-music', active in [p[0] for p in PLAYLISTS], rail=True)
        F(side, 'space', w=1, fh=True)
        _nav_item(side, 'Configurações', 'settings', active == 'Configurações', rail=True)
        return side
    brand = F(side, 'brand', row=True, fw=True, h=36, gap=10, pad=[0, 6, 0, 6], cross='center')
    lg = F(brand, 'logo', row=True, w=26, h=26, r=7, fill=C['brand'], align='center', cross='center'); _mark(lg, 18)
    T(brand, 'musico', 19, 's', C['ink'], ls=-0.3)  # the wordmark (app: ui/brand/wordmark.svg)
    F(side, 'gap', w=1, h=8)
    for label, icon in NAV:
        _nav_item(side, label, icon, label == active, right={'Todas as faixas': '3.580', 'Favoritas': '64'}.get(label))
    hd = F(side, 'Playlists head', row=True, fw=True, h=36, pad=[14, 4, 0, 10], cross='center')
    T(hd, 'Playlists', 12, 'm', C['faint'], fw=True)
    reg(IconButton(hd, 'plus', 'subtle', 26, C['dim']), 'icon', 'nova-playlist')
    for name, n in PLAYLISTS:
        _nav_item(side, name, 'list-music', name == active)
    F(side, 'space', w=1, fh=True)
    if scanning:
        card = F(side, 'Scan', col=True, fw=True, pad=12, gap=8, r=10, fill=C['surface'], stroke=C['border'])
        r = F(card, 'row', row=True, fw=True, gap=8, cross='center'); I(r, 'refresh-cw', 14, C['brand'])
        T(r, 'Varrendo ~/Música', 13, 'm', C['ink'], fw=True)
        Progress(card, 0.34, w=200)
        T(card, '1.204 de 3.580 arquivos', 12, 'r', C['dim'], tnum=True)
    _nav_item(side, 'Configurações', 'settings', active == 'Configurações')
    return side


# ---------- player bar ----------
def Seek(parent, pct, w=None, fw=False, h=4, color=None):
    bar = F(parent, 'Seek', row=True, w=w, fw=fw, h=h, r=h / 2, fill=C['sunken'], cross='center')
    width = w or 400
    F(bar, 'value', w=round(width * pct), h=h, r=h / 2, fill=color or ACC)
    return bar


def _FullBar(root, w, compact=False, idle=False):
    bar = F(root, 'Player', row=True, fw=True, h=84, pad=[0, 20, 0, 16], gap=20, cross='center', fill=C['side'],
            stroke=C['border'], sides=[1, 0, 0, 0], clip=True)
    t = TRACKS[NOW]
    if not idle:
        glow = F(bar, 'cover glow', w=w, h=84, x=0, y=0, absolute=True, clip=True)
        F(glow, 'blur', w=260, h=260, x=-60, y=-88, r=130, fill=t[5], blur=70, opacity=0.35)
    left = F(bar, 'Track', row=True, w=200 if compact else 300, gap=12, cross='center')
    if idle:
        e = F(left, 'Cover', row=True, w=52, h=52, r=8, fill=C['sunken'], align='center', cross='center'); I(e, 'music', 20, C['faint'])
        tx = F(left, 'text', col=True, fw=True, gap=2)
        T(tx, 'Nada tocando', 14, 'm', C['ink'], maxl=1, fw=True); T(tx, 'Escolha uma faixa para tocar', 13, 'r', C['dim'], maxl=1, fw=True)
        # Kept in place, disabled: the bar does not move when a track starts.
        I(F(left, 'fav', row=True, w=32, h=32, align='center', cross='center'), 'heart', 18, C['border'])
    else:
        reg(Cover(left, t[5], 52, 8), 'button', 'Tocando agora')
        tx = F(left, 'text', col=True, fw=True, gap=2)
        T(tx, t[0], 14, 's', C['ink'], maxl=1, fw=True); T(tx, t[1], 13, 'r', C['dim'], maxl=1, fw=True)
        reg(IconButton(left, 'heart', 'subtle', 32, ACC), 'icon', 'favoritar')
    mid = F(bar, 'Controls', col=True, fw=True, gap=6, cross='center')
    ctl = F(mid, 'buttons', row=True, gap=compact and 4 or 10, cross='center')
    reg(IconButton(ctl, 'shuffle', 'subtle', 32, C['dim']), 'icon', 'aleatorio')
    reg(IconButton(ctl, 'skip-back', 'subtle', 34, C['text']), 'icon', 'anterior')
    # Idle, play plays the list on screen from its first track.
    pb = F(ctl, 'Play', row=True, w=40, h=40, r=20, fill=C['brand'] if idle else ACC, align='center', cross='center')
    I(pb, 'play' if idle else 'pause', 18, C['onBrand'] if idle else ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(ctl, 'skip-forward', 'subtle', 34, C['text']), 'icon', 'proxima')
    rp = IconButton(ctl, 'repeat', 'subtle', 32, ACC); reg(rp, 'icon', 'repetir')
    # Medium windows keep every control, shorter.
    sk = F(mid, 'seek row', row=True, w=340 if compact else 520, gap=10, cross='center')
    T(sk, '0:00' if idle else '1:42', 12, 'r', C['dim'], tnum=True)
    Seek(sk, 0 if idle else 0.43, w=260 if compact else 440)
    T(sk, '0:00' if idle else t[3], 12, 'r', C['dim'], tnum=True)
    right = F(bar, 'Extras', row=True, gap=4, cross='center', align='max', w=190 if compact else 300)
    reg(IconButton(right, 'list-ordered', 'subtle', 32, C['dim']), 'icon', 'fila')
    I(F(right, 'vol', row=True, w=32, h=32, align='center', cross='center'), 'volume-2', 18, C['dim'])
    Seek(right, 0.7, w=64 if compact else 110, color=C['text'])
    F(right, 'gap', w=6, h=1)
    reg(IconButton(right, 'maximize-2', 'subtle', 32, C['dim']), 'icon', 'expandir')
    return bar


def PlayerBar(root, w, compact=False, idle=False):
    """Full from 820 px; under it the narrow bar (every control kept: the rest on the now-playing page);
    under 520 px the tiny one."""
    if w >= 820:
        return _FullBar(root, w, compact=compact, idle=idle)
    return NarrowBar(root, w, tiny=w < 520, idle=idle)


def NarrowBar(root, w, tiny=False, idle=False):
    """A thin progress line on top; the track (it opens Tocando agora), then the controls that fit.
    What does not fit is one press away: the now-playing page has seek, volume, shuffle and repeat."""
    t = TRACKS[NOW]
    wrap = F(root, 'Player', col=True, fw=True, fill=C['side'], stroke=C['border'], sides=[1, 0, 0, 0], clip=True)
    if not idle:
        glow = F(wrap, 'cover glow', w=w, h=71, x=0, y=0, absolute=True, clip=True)
        F(glow, 'blur', w=220, h=220, x=-50, y=-75, r=110, fill=t[5], blur=60, opacity=0.35)
    track = F(wrap, 'progress', row=True, fw=True, h=3, fill=C['sunken'])
    if not idle: F(track, 'value', w=round(w * 0.43), h=3, fill=ACC)
    bar = F(wrap, 'row', row=True, fw=True, h=68, pad=[0, 8, 0, 12], gap=6 if tiny else 8, cross='center')
    left = F(bar, 'Track', row=True, fw=True, gap=10, cross='center')
    if idle:
        e = F(left, 'Cover', row=True, w=44, h=44, r=8, fill=C['sunken'], align='center', cross='center'); I(e, 'music', 18, C['faint'])
        T(left, 'Nada tocando', 13, 'm', C['ink'], maxl=1, fw=True)
    else:
        Cover(left, t[5], 44, 8)
        tx = F(left, 'text', col=True, fw=True, gap=1)
        T(tx, t[0], 14, 's', C['ink'], maxl=1, fw=True); T(tx, t[1], 12, 'r', C['dim'], maxl=1, fw=True)
    reg(left, 'button', 'Tocando agora')
    if not tiny:
        reg(IconButton(bar, 'heart', 'subtle', 36, C['faint'] if idle else ACC), 'icon', 'favoritar')
        reg(IconButton(bar, 'skip-back', 'subtle', 36, C['text']), 'icon', 'anterior')
    pb = F(bar, 'Play', row=True, w=40, h=40, r=20, fill=C['brand'] if idle else ACC, align='center', cross='center')
    I(pb, 'play' if idle else 'pause', 18, C['onBrand'] if idle else ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(bar, 'skip-forward', 'subtle', 36, C['text']), 'icon', 'proxima')
    if not tiny:
        reg(IconButton(bar, 'list-ordered', 'subtle', 36, C['dim']), 'icon', 'fila')
    reg(IconButton(bar, 'chevron-up', 'subtle', 36, C['dim']), 'icon', 'expandir')
    return wrap


def _mark(parent, size):
    """The app's mark (the monogram), in the brand's ink, as the app tints it."""
    from screens.brand import Mark
    Mark(parent, 3, size, mono=C['onBrand'])


# ---------- screen ----------
def Screen(title, slug, active, w=1440, h=900, rail=None, search=None, scanning=False, idle=False):
    rail = w < 1100 if rail is None else rail
    root = Board(title, slug, w, h)
    lay = F(root, 'layout', row=True, fw=True, fh=True)
    Sidebar(lay, active, rail=rail, search=search, scanning=scanning)
    content = F(lay, 'Content', col=True, fw=True, fh=True, clip=True)
    WindowControls(content)
    PlayerBar(root, w, compact=w < 1100, idle=idle)
    global _SEARCH
    _SEARCH = search
    return content


_SEARCH = None


def WindowControls(parent, bar=True):
    """The title bar the app draws: it drags the window; minimize, maximize, close at the end."""
    b = F(parent, 'Title bar', row=True, fw=bar, h=36, pad=[0, 8, 0, 8], gap=2, cross='center', align='max')
    for icon, name in (('minus', 'minimizar'), ('square', 'maximizar'), ('x', 'fechar')):
        reg(IconButton(b, icon, 'subtle', 28, C['dim']), 'icon', name)
    return b


def Header(parent, title, sub=None, actions=None, cover=None, compact=False, search=True):
    """The section's title and summary; the search field under it (the app keeps it there, not in the sidebar)."""
    wrap = F(parent, 'Header', col=True, fw=True, pad=[8, 24, 16, 24] if compact else [8, 32, 18, 32], gap=14)
    h = F(wrap, 'title row', row=True, fw=True, gap=16, cross='center')
    if cover: Cover(h, cover, 72, 10)
    tt = F(h, 'title', col=True, fw=True, gap=4)
    T(tt, title, 24 if compact else 28, 's', C['ink'], maxl=1, fw=True)
    if sub: T(tt, sub, 13, 'r', C['dim'])
    if actions: actions(h)
    if search:
        f = Input(wrap, 'Buscar por título, artista ou arquivo', 'search', fw=True, value=_SEARCH)
        reg(f, 'nav', 'Buscar')
    return h


def Body(parent, gap=0, pad=None):
    return F(parent, 'Body', col=True, fw=True, fh=True, pad=pad if pad is not None else [0, 24, 24, 24], gap=gap, clip=True)


def play_actions(h, compact=False):
    """No header buttons: the player bar's play plays the list on screen."""


# ---------- track list ----------
def TrackList(parent, rows, playing=None, folder=True, compact=False, menu_on=None, tiny=False):
    """rows: indexes into TRACKS. playing: the index in TRACKS that is playing."""
    t = F(parent, 'Tracks', col=True, fw=True, gap=0)
    hd = F(t, 'Head', row=True, fw=True, h=32, pad=[0, 12, 0, 12], gap=14, cross='center', stroke=C['border'], sides=[0, 0, 1, 0])
    T(F(hd, 'n', row=True, w=24), '#', 12, 'r', C['faint'])
    T(F(hd, 'title', row=True, fw=True), 'Título', 12, 'r', C['faint'])
    if folder: T(F(hd, 'folder', row=True, w=230), 'Pasta', 12, 'r', C['faint'])
    if not tiny:
        F(hd, 'fav', w=28, h=1)
        T(F(hd, 'dur', row=True, w=56, align='max'), 'Duração', 12, 'r', C['faint'])
    F(hd, 'more', w=28, h=1)
    F(t, 'gap', w=1, h=8)
    for n, i in enumerate(rows):
        tr = TRACKS[i]
        on = i == playing
        r = F(t, 'Row ' + tr[0], row=True, fw=True, h=52, pad=[0, 12, 0, 12], gap=14, r=8, cross='center',
              fill=C['sunken'] if (on or i == menu_on) else None)
        reg(r, 'row', 'faixa')
        c = F(r, 'n', row=True, w=24)
        if on: I(c, 'audio-lines', 16, ACC)
        else: T(c, str(n + 1), 13, 'r', C['faint'], tnum=True)
        ti = F(r, 'title', row=True, fw=True, gap=12, cross='center')
        Cover(ti, tr[5], 36, 5)
        tx = F(ti, 'text', col=True, fw=True, gap=1)
        T(tx, tr[0], 14, 'm', ACC if on else C['ink'], maxl=1, fw=True); T(tx, tr[1], 12, 'r', C['dim'], maxl=1, fw=True)
        if folder: T(F(r, 'folder', row=True, w=230), '~/' + tr[2], 13, 'r', C['dim'], maxl=1, fw=True)
        if not tiny:  # under 520 px: favorite and length in the ⋯ menu and the details
            reg(IconButton(r, 'heart', 'subtle', 28, ACC if tr[4] else C['faint']), 'icon', 'favoritar')
            T(F(r, 'dur', row=True, w=56, align='max'), tr[3], 13, 'r', C['dim'], tnum=True)
        reg(IconButton(r, 'ellipsis', 'subtle', 28, C['dim']), 'icon', 'menu-faixa')
    return t


def MenuList(parent, items, w=240):
    """items: (icon, label, right) or None for a rule."""
    m = F(parent, 'Menu', col=True, w=w, pad=6, gap=0)
    for it in items:
        if it is None:
            F(F(m, 'rule', row=True, fw=True, pad=[5, 0, 5, 0]), 'line', fw=True, h=1, fill=C['border']); continue
        icon, label, right = (list(it) + [None])[:3]
        row = F(m, 'Item ' + label, row=True, fw=True, h=34, pad=[0, 10, 0, 10], gap=10, r=6, cross='center')
        if icon: I(row, icon, 16, C['dim'])
        T(row, label, 13, 'r', C['ink'], fw=True)
        if right: I(row, right, 14, C['faint'])
        reg(row, 'menu', label)
    return m
