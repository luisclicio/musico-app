"""Responsive: the same screens as the window narrows. < 1100 px: icon rail and a compact player;
< 600 px (phones, later Android): tab bar, mini player and full-screen player."""
from core import *
from kit import *
from shell import *

TABS = [('Faixas', 'list-music'), ('Pastas', 'folder'), ('Favoritas', 'heart'), ('Playlists', 'list-plus')]


def compact():
    """820 to 1100 px: the icon rail; the player bar keeps every control, shorter."""
    c = Screen('Janela média — Todas as faixas', 'compact', 'Todas as faixas', w=1000, h=680)
    Header(c, 'Todas as faixas', '3.580 faixas', compact=True)
    TrackList(Body(c, pad=[0, 16, 16, 16]), list(range(8)), playing=NOW, folder=False)


def narrow(slug='narrow', title='Janela estreita — Todas as faixas', w=760):
    """Under 820 px: the narrow bar. Under 520 px the tiny one."""
    c = Screen(title, slug, 'Todas as faixas', w=w, h=720)
    Header(c, 'Todas as faixas', '3.580 faixas', compact=True)
    TrackList(Body(c, pad=[0, 12, 12, 12]), list(range(9)), playing=NOW, folder=False, compact=True, tiny=w < 520)
    return c


def queue_body(q):
    hd = F(q, 'now', col=True, fw=True, gap=8)
    T(hd, 'Tocando agora', 12, 'm', C['faint'])
    r = F(hd, 'row', row=True, fw=True, gap=12, cross='center', pad=8, r=8, fill=C['sunken'])
    Cover(r, ACC, 40, 6); tt = F(r, 't', col=True, fw=True, gap=1); T(tt, 'Maré Alta', 14, 'm', ACC); T(tt, 'Lívia Torres', 12, 'r', C['dim'])
    nx = F(q, 'next', col=True, fw=True, gap=2)
    h2 = F(nx, 'h', row=True, fw=True, cross='center', pad=[0, 0, 6, 0]); T(h2, 'A seguir', 12, 'm', C['faint'], fw=True)
    Button(h2, 'Limpar', 'subtle')
    for i in [1, 2, 3, 4, 5, 6]:
        tr = TRACKS[i]
        r = F(nx, 'Row ' + tr[0], row=True, fw=True, h=52, pad=[0, 4, 0, 4], gap=10, r=8, cross='center')
        I(r, 'grip-vertical', 16, C['faint']); Cover(r, tr[5], 36, 5)
        tt = F(r, 't', col=True, fw=True, gap=1); T(tt, tr[0], 14, 'm', C['ink'], maxl=1, fw=True); T(tt, tr[1], 12, 'r', C['dim'], maxl=1, fw=True)
        reg(IconButton(r, 'ellipsis', 'subtle', 28, C['faint']), 'icon', 'menu-fila')
        reg(IconButton(r, 'x', 'subtle', 28, C['faint']), 'icon', 'tirar-da-fila')


def narrow_queue():
    """The queue no longer hides under 820 px: it opens over the list, as wide as fits."""
    q = Drawer(variant(narrow, 'Janela estreita — fila', 'narrow-queue'), 'Fila', '7 faixas · 26 min', w=380, primary='', secondary='')
    queue_body(q)


def narrow_now_playing(w=760, slug='narrow-now-playing', title='Janela estreita — Tocando agora'):
    """One column: every control of the bar is here (seek, volume, shuffle, repeat, favorite, queue)."""
    root = Board(title, slug, w, 720 if w > 500 else 760, fill=ACC_DEEP)
    Ambient(root, w, 720 if w > 500 else 760, ACC)
    top = F(root, 'top', row=True, fw=True, h=48, pad=[0, 8, 0, 12], cross='center')
    reg(IconButton(top, 'chevron-down', 'subtle', 36, C['text']), 'icon', 'recolher')
    Grow(top)
    if w > 500: T(top, 'Tocando de Todas as faixas', 13, 'r', C['dim'])
    Grow(top)
    reg(IconButton(top, 'list-ordered', 'subtle', 36, C['text']), 'icon', 'fila')
    WindowControls(top, bar=False)
    side = 300 if w > 500 else w - 64
    col = F(root, 'main', col=True, fw=True, fh=True, pad=[8, 32, 24, 32], gap=20, cross='center')
    Cover(col, ACC, side, 14)
    t = TRACKS[NOW]
    box = F(col, 'info', col=True, w=side + 40, gap=16)
    info = F(box, 'title', row=True, fw=True, cross='center', gap=12)
    tx = F(info, 'text', col=True, fw=True, gap=4); T(tx, t[0], 24, 's', C['ink'], maxl=1, fw=True); T(tx, t[1], 14, 'r', C['dim'], maxl=1, fw=True)
    reg(IconButton(info, 'heart', 'subtle', 40, ACC), 'icon', 'favoritar')
    sk = F(box, 'seek', col=True, fw=True, gap=6)
    Seek(sk, 0.43, w=side + 40, h=6)
    tm = F(sk, 'times', row=True, fw=True); T(tm, '1:42', 12, 'r', C['dim'], tnum=True); Grow(tm); T(tm, '-2:16', 12, 'r', C['dim'], tnum=True)
    ctl = F(box, 'controls', row=True, fw=True, align='between', cross='center')
    reg(IconButton(ctl, 'shuffle', 'subtle', 40, C['dim']), 'icon', 'aleatorio')
    reg(IconButton(ctl, 'skip-back', 'subtle', 44, C['ink']), 'icon', 'anterior')
    pb = F(ctl, 'Play', row=True, w=60, h=60, r=30, fill=ACC, align='center', cross='center'); I(pb, 'pause', 24, ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(ctl, 'skip-forward', 'subtle', 44, C['ink']), 'icon', 'proxima')
    reg(IconButton(ctl, 'repeat', 'subtle', 40, ACC), 'icon', 'repetir')
    vol = F(box, 'volume', row=True, fw=True, gap=10, cross='center')
    I(vol, 'volume-2', 18, C['dim']); Seek(vol, 0.7, w=side - 10, color=C['text'])


def tiny():
    narrow('tiny', 'Janela mínima — Todas as faixas', w=400)


def _phone(title, slug, tab, header=True):
    root = Board(title, slug, 390, 844)
    F(root, 'status', fw=True, h=44)
    if header:
        hd = F(root, 'Header', row=True, fw=True, pad=[4, 16, 12, 20], gap=4, cross='center')
        T(hd, {'Faixas': 'Todas as faixas'}.get(tab, tab), 26, 's', C['ink'], fw=True)
        reg(IconButton(hd, 'search', 'subtle', 40, C['text']), 'nav', 'Buscar')
        reg(IconButton(hd, 'settings', 'subtle', 40, C['text']), 'nav', 'Configurações')
    body = F(root, 'Body', col=True, fw=True, fh=True, clip=True)
    mini = F(root, 'Mini player', row=True, fw=True, h=64, pad=[0, 12, 0, 12], gap=12, cross='center', fill=C['surface'],
             stroke=C['border'], sides=[1, 0, 0, 0])
    reg(mini, 'button', 'Tocando agora')
    t = TRACKS[NOW]
    Cover(mini, t[5], 44, 6)
    tx = F(mini, 'text', col=True, fw=True, gap=2); T(tx, t[0], 14, 's', C['ink'], maxl=1, fw=True); T(tx, t[1], 12, 'r', C['dim'], maxl=1, fw=True)
    pb = F(mini, 'Play', row=True, w=40, h=40, r=20, fill=ACC, align='center', cross='center'); I(pb, 'pause', 18, ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(mini, 'skip-forward', 'subtle', 40, C['text']), 'icon', 'proxima')
    F(F(root, 'progress', row=True, fw=True, h=2, fill=C['sunken']), 'v', w=168, h=2, fill=ACC)
    bar = F(root, 'Tab bar', row=True, fw=True, h=82, pad=[8, 8, 26, 8], fill=C['side'], stroke=C['border'], sides=[1, 0, 0, 0])
    for label, icon in TABS:
        on = label == tab
        it = F(bar, 'Tab ' + label, col=True, fw=True, gap=4, cross='center', pad=[4, 0, 0, 0])
        I(it, icon, 22, C['brand'] if on else C['faint']); T(it, label, 11, 'm', C['ink'] if on else C['faint'])
        reg(it, 'nav', {'Faixas': 'Todas as faixas'}.get(label, label))
    return body


def _rows(body, idx, playing=NOW):
    for i in idx:
        tr = TRACKS[i]; on = i == playing
        r = F(body, 'Row ' + tr[0], row=True, fw=True, h=60, pad=[0, 8, 0, 20], gap=12, cross='center')
        Cover(r, tr[5], 44, 6)
        tx = F(r, 'text', col=True, fw=True, gap=2); T(tx, tr[0], 15, 'm', ACC if on else C['ink'], maxl=1, fw=True)
        T(tx, tr[1] + ' · ' + tr[3], 13, 'r', C['dim'], maxl=1, fw=True)
        reg(IconButton(r, 'ellipsis', 'subtle', 40, C['dim']), 'icon', 'menu-faixa')
        reg(r, 'row', 'faixa')


def phone_library():
    b = _phone('Celular — Todas as faixas', 'phone-library', 'Faixas')
    _rows(b, range(9))


def phone_folders():
    b = _phone('Celular — Pastas', 'phone-folders', 'Pastas')
    for name, n in [('Banda Retalho', 24), ('Clara Nunes Lima', 31), ('Duo Ventania', 18), ('Lívia Torres', 46), ('Os Paralelos', 39), ('Downloads/Singles', 168)]:
        r = F(b, name, row=True, fw=True, h=56, pad=[0, 16, 0, 20], gap=14, cross='center')
        I(r, 'folder', 22, C['dim'])
        tx = F(r, 't', col=True, fw=True, gap=2); T(tx, name, 15, 'm', C['ink']); T(tx, f'{n} faixas', 12, 'r', C['dim'])
        I(r, 'chevron-right', 18, C['faint']); reg(r, 'row', 'pasta')


def phone_now_playing():
    root = Board('Celular — Tocando agora', 'phone-now-playing', 390, 844, fill=ACC_DEEP)
    Ambient(root, 390, 844, ACC)
    F(root, 'status', fw=True, h=44)
    top = F(root, 'top', row=True, fw=True, h=48, pad=[0, 12, 0, 12], cross='center')
    reg(IconButton(top, 'chevron-down', 'subtle', 40, C['text']), 'icon', 'recolher'); Grow(top)
    T(top, 'Todas as faixas', 13, 'r', C['dim']); Grow(top)
    reg(IconButton(top, 'list-ordered', 'subtle', 40, C['text']), 'icon', 'fila')
    m = F(root, 'main', col=True, fw=True, fh=True, pad=[24, 28, 40, 28], gap=28)
    Cover(m, ACC, 334, 14)
    t = TRACKS[NOW]
    info = F(m, 'info', row=True, fw=True, cross='center')
    tx = F(info, 't', col=True, fw=True, gap=4); T(tx, t[0], 24, 's', C['ink']); T(tx, t[1], 15, 'r', C['dim'])
    reg(IconButton(info, 'heart', 'subtle', 44, ACC), 'icon', 'favoritar')
    sk = F(m, 'seek', col=True, fw=True, gap=8); Seek(sk, 0.43, w=334, h=5)
    tm = F(sk, 'times', row=True, fw=True); T(tm, '1:42', 12, 'r', C['dim'], tnum=True); Grow(tm); T(tm, '-2:16', 12, 'r', C['dim'], tnum=True)
    ctl = F(m, 'controls', row=True, fw=True, align='between', cross='center')
    reg(IconButton(ctl, 'shuffle', 'subtle', 44, C['dim']), 'icon', 'aleatorio')
    reg(IconButton(ctl, 'skip-back', 'subtle', 52, C['ink']), 'icon', 'anterior')
    pb = F(ctl, 'Play', row=True, w=72, h=72, r=36, fill=ACC, align='center', cross='center'); I(pb, 'pause', 28, ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(ctl, 'skip-forward', 'subtle', 52, C['ink']), 'icon', 'proxima')
    reg(IconButton(ctl, 'repeat', 'subtle', 44, ACC), 'icon', 'repetir')
    return root


def phone_favorites():
    b = _phone('Celular — Favoritas', 'phone-favorites', 'Favoritas')
    _rows(b, [i for i, t in enumerate(TRACKS) if t[4]])


def phone_playlists():
    b = _phone('Celular — Playlists', 'phone-playlists', 'Playlists')
    r = F(b, 'Nova', row=True, fw=True, h=60, pad=[0, 16, 0, 20], gap=14, cross='center')
    ic = F(r, 'icon', row=True, w=44, h=44, r=8, fill=C['sunken'], align='center', cross='center'); I(ic, 'plus', 22, C['brand'])
    T(r, 'Nova playlist', 15, 'm', C['ink'], fw=True); reg(r, 'button', 'Nova playlist')
    for name, n in PLAYLISTS:
        r = F(b, name, row=True, fw=True, h=60, pad=[0, 16, 0, 20], gap=14, cross='center')
        ic = F(r, 'icon', row=True, w=44, h=44, r=8, fill=C['sunken'], align='center', cross='center'); I(ic, 'list-music', 20, C['dim'])
        tx = F(r, 't', col=True, fw=True, gap=2); T(tx, name, 15, 'm', C['ink']); T(tx, f'{n} faixas', 12, 'r', C['dim'])
        I(r, 'chevron-right', 18, C['faint']); reg(r, 'nav', 'Para estudar')


def phone_playlist():
    root = Board('Celular — Para estudar', 'phone-playlist', 390, 844)
    b = _phone_inner(root, 'Para estudar', 'Playlists', back=True, sub='42 faixas · 2 h 48 min')
    _rows(b, [10, 4, 11, 8, 2, 6], playing=None)


def phone_search():
    b = _phone('Celular — Busca', 'phone-search', 'Faixas', header=False)
    hd = F(b, 'search', row=True, fw=True, pad=[4, 16, 12, 16], gap=8, cross='center')
    Input(hd, '', 'search', fw=True, value='mar', size='lg', right='x')
    reg(Button(hd, 'Cancelar', 'subtle'), 'nav', 'Todas as faixas')
    T(F(b, 'n', row=True, fw=True, pad=[0, 20, 4, 20]), '3 faixas', 12, 'r', C['faint'])
    _rows(b, [0, 13, 9])


def phone_settings():
    root = Board('Celular — Configurações', 'phone-settings', 390, 844)
    F(root, 'status', fw=True, h=44)
    hd = F(root, 'Header', row=True, fw=True, pad=[4, 12, 12, 8], gap=4, cross='center')
    reg(IconButton(hd, 'chevron-left', 'subtle', 40, C['text']), 'nav', 'Todas as faixas')
    T(hd, 'Configurações', 20, 's', C['ink'], fw=True)
    b = F(root, 'Body', col=True, fw=True, fh=True, pad=[4, 16, 24, 16], gap=20, clip=True)

    def group(title, rows):
        g = F(b, title, col=True, fw=True, gap=8); T(F(g, 'h', row=True, fw=True, pad=[0, 4, 0, 4]), title, 13, 'm', C['faint'])
        card = F(g, 'card', col=True, fw=True, r=12, fill=C['surface'], clip=True)
        for n, (label, sub, ctl) in enumerate(rows):
            r = F(card, label, row=True, fw=True, pad=[12, 14, 12, 16], gap=12, cross='center', stroke=None if n == len(rows) - 1 else C['border'], sides=[0, 0, 1, 0])
            tx = F(r, 't', col=True, fw=True, gap=2); T(tx, label, 15, 'r', C['ink'], fw=True)
            if sub: T(tx, sub, 12, 'r', C['dim'], fw=True)
            ctl(r)
    group('Pastas incluídas', [('~/Música', '3.412 faixas', lambda r: I(r, 'chevron-right', 18, C['faint'])),
                               ('~/Downloads/Singles', '168 faixas', lambda r: I(r, 'chevron-right', 18, C['faint'])),
                               ('Adicionar pasta', None, lambda r: I(r, 'folder-plus', 18, C['brand']))])
    group('Listas', [('Não mostrar músicas repetidas', None, lambda r: Switch(r, False))])
    group('Aparência', [('Tema', 'Igual ao sistema', lambda r: I(r, 'chevron-right', 18, C['faint'])),
                        ('Cor de destaque da capa', None, lambda r: Switch(r, True))])


def _phone_inner(root, title, tab, back=False, sub=None):
    F(root, 'status', fw=True, h=44)
    hd = F(root, 'Header', row=True, fw=True, pad=[4, 12, 8, 8], gap=4, cross='center')
    reg(IconButton(hd, 'chevron-left', 'subtle', 40, C['text']), 'nav', 'Playlists')
    Grow(hd); IconButton(hd, 'ellipsis-vertical', 'subtle', 40, C['text'])
    tt = F(root, 'title', col=True, fw=True, pad=[0, 20, 12, 20], gap=4)
    T(tt, title, 26, 's', C['ink'])
    if sub: T(tt, sub, 13, 'r', C['dim'])
    body = F(root, 'Body', col=True, fw=True, fh=True, clip=True)
    mini = F(root, 'Mini player', row=True, fw=True, h=64, pad=[0, 12, 0, 12], gap=12, cross='center', fill=C['surface'], stroke=C['border'], sides=[1, 0, 0, 0])
    reg(mini, 'button', 'Tocando agora')
    t = TRACKS[NOW]; Cover(mini, t[5], 44, 6)
    tx = F(mini, 'text', col=True, fw=True, gap=2); T(tx, t[0], 14, 's', C['ink'], maxl=1, fw=True); T(tx, t[1], 12, 'r', C['dim'], maxl=1, fw=True)
    pb = F(mini, 'Play', row=True, w=40, h=40, r=20, fill=ACC, align='center', cross='center'); I(pb, 'pause', 18, ON_ACC); reg(pb, 'icon', 'tocar')
    bar = F(root, 'Tab bar', row=True, fw=True, h=82, pad=[8, 8, 26, 8], fill=C['side'], stroke=C['border'], sides=[1, 0, 0, 0])
    for label, icon in TABS:
        on = label == tab
        it = F(bar, 'Tab ' + label, col=True, fw=True, gap=4, cross='center', pad=[4, 0, 0, 0])
        I(it, icon, 22, C['brand'] if on else C['faint']); T(it, label, 11, 'm', C['ink'] if on else C['faint'])
        reg(it, 'nav', {'Faixas': 'Todas as faixas'}.get(label, label))
    return body


def phone_first_run():
    b = _phone('Celular — Primeira execução', 'phone-first-run', 'Faixas')
    e = Empty(b, 'folder-plus', 'Adicione uma pasta de músicas', 'O Musico varre a pasta e as subpastas, e acompanha as mudanças.')
    F(e, 'g', w=1, h=4)
    Button(e, 'Escolher pasta', 'primary', 'folder-plus', size='lg')


def draw():
    with scheme('dark'):
        compact()
        narrow()
        narrow_queue()
        narrow_now_playing()
        tiny()
        narrow_now_playing(400, 'tiny-now-playing', 'Janela mínima — Tocando agora')
        phone_library()
        phone_folders()
        phone_now_playing()
        s = Sheet(variant(phone_now_playing, 'Celular — Fila', 'phone-queue'), 'Fila', h=560)
        for i in [1, 2, 3, 4, 5, 6]:
            tr = TRACKS[i]
            r = F(s, 'Row ' + tr[0], row=True, fw=True, h=52, gap=12, cross='center')
            Cover(r, tr[5], 40, 6)
            tt = F(r, 't', col=True, fw=True, gap=1); T(tt, tr[0], 15, 'm', C['ink']); T(tt, tr[1], 12, 'r', C['dim'])
            I(r, 'grip-vertical', 18, C['faint'])
        phone_favorites()
        phone_playlists()
        phone_playlist()
        phone_search()
        phone_settings()
        phone_first_run()
        s = Sheet(variant(phone_library, 'Celular — Menu da faixa', 'phone-track-menu'), 'Café Frio', h=420)
        MenuList(s, [('play', 'Tocar'), ('heart', 'Remover das favoritas'), ('list-plus', 'Adicionar à playlist', 'chevron-right'),
                     ('info', 'Detalhes…')], w=350)
        s = Sheet(variant(phone_library, 'Celular — Adicionar à playlist', 'phone-add-playlist'), 'Adicionar à playlist', h=460)
        MenuList(s, [('plus', 'Nova playlist…'), None] + [('list-music', n) for n, _ in PLAYLISTS], w=350)
        s = Sheet(variant(phone_playlist, 'Celular — Menu da playlist', 'phone-playlist-menu'), 'Para estudar', h=330)
        MenuList(s, [('pencil', 'Renomear…'), ('trash-2', 'Excluir playlist')], w=350)
        s = Sheet(variant(phone_playlists, 'Celular — Nova playlist', 'phone-playlist-new'), 'Nova playlist', h=300, primary='Criar')
        Input(s, '', label='Nome', fw=True, value='Domingo', size='lg')
