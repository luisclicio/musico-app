"""TUI (nsh --target tui, ratatui): the same app in cells of 8 × 16 points, keyboard first.
Wide terminal 140 × 44, standard 80 × 24."""
from core import *
from kit import *
from shell import TRACKS, PLAYLISTS, NOW, ACC
import tokens

CW, CH = 8, 16
M = tokens.MONO


def line(parent, segs, w=None, fill=None, name='line'):
    """segs: (text, colour, bold?)."""
    r = F(parent, name, row=True, h=CH, w=w, fw=w is None, fill=fill, cross='center')
    for s in segs:
        text, col, *b = s
        text = text.replace(' ', '\u00a0')
        T(r, text, 13, 'b' if b and b[0] else 'r', col, font=M, lh='16px', ls=0)
    return r


def box(parent, title, cols=None, rows=None, focus=False, fw=False, fh=False):
    b = F(parent, 'Pane ' + title, col=True, w=cols * CW if cols else None, h=rows * CH if rows else None, fw=fw, fh=fh,
          stroke=C['brand'] if focus else C['borderStrong'], r=4, pad=[0, CW, 0, CW], clip=True)
    line(b, [(' ' + title + ' ', C['brand'] if focus else C['dim'], focus)])
    return b


def pad(s, n):
    return (s + ' ' * n)[:n]


def tracks(parent, cols, sel=2, rows=range(len(TRACKS)), folder=True):
    tw = cols - (34 if folder else 12) - 6
    line(parent, [(pad('    #  Título', tw + 5), C['faint']), (pad('Pasta', 24) if folder else '', C['faint']), ('  Dur.', C['faint'])])
    for n, i in enumerate(rows):
        t = TRACKS[i]
        on, s = i == NOW, n == sel
        mark = '▶ ' if on else '  '
        fav = '♥' if t[4] else ' '
        col = ACC if on else (C['onBrand'] if s else C['text'])
        line(parent, [(mark, ACC if not s else C['onBrand'], True), (f'{n + 1:>2}  ', C['onBrand'] if s else C['faint']),
                      (pad(t[0] + ' · ' + t[1], tw), col, on), (pad(pad('~/' + t[2], 23), 24) if folder else '', C['onBrand'] if s else C['dim']),
                      (fav + ' ', C['onBrand'] if s else ACC), (f'{t[3]:>5}', C['onBrand'] if s else C['dim'])],
             fill=C['brand'] if s else None)


def player(root, cols, wide=True):
    t = TRACKS[NOW]
    p = F(root, 'Player', col=True, fw=True, h=3 * CH, pad=[0, CW, 0, CW], stroke=C['borderStrong'], sides=[1, 0, 0, 0])
    line(p, [('▶ ', ACC, True), (t[0], C['ink'], True), (' — ' + t[1], C['dim']), ('   ♥', ACC)])
    bar = cols - 30 if wide else cols - 24
    fill = int(bar * 0.43)
    line(p, [(' 1:42 ', C['dim']), ('━' * fill, ACC), ('─' * (bar - fill), C['borderStrong']), (' 3:58 ', C['dim']),
             ('  ⤨ ', C['dim']), ('↻ ', ACC), (' vol 70%' if wide else '', C['dim'])])


def keys(root, items):
    k = F(root, 'Keys', row=True, fw=True, h=CH, pad=[0, CW, 0, CW], fill=C['side'], cross='center')
    for key, label in items:
        kk = F(k, 'key ' + key, row=True, h=CH, fill=C['sunken'], cross='center'); T(kk, ('\u00a0' + key + '\u00a0'), 13, 'b', C['ink'], font=M, lh='16px', ls=0)
        T(k, '\u00a0' + label.replace(' ', '\u00a0') + '\u00a0\u00a0', 13, 'r', C['dim'], font=M, lh='16px', ls=0)


def tabs(root, active, search=None):
    r = F(root, 'Top', row=True, fw=True, h=CH, pad=[0, CW, 0, CW], cross='center', fill=C['side'])
    b = F(r, 'brand', row=True, h=CH, fill=C['brand'], cross='center'); T(b, '\u00a0musico\u00a0', 13, 'b', C['onBrand'], font=M, lh='16px', ls=0)
    for i, name in enumerate(['Faixas', 'Pastas', 'Favoritas', 'Playlists']):
        on = name == active
        tb = F(r, 'Tab ' + name, row=True, h=CH, cross='center')
        T(tb, f'\u00a0\u00a0{i + 1}\u00a0', 13, 'r', C['faint'], font=M, lh='16px', ls=0)
        T(tb, name, 13, 'b' if on else 'r', C['brand'] if on else C['text'], font=M, lh='16px', ls=0, deco='underline' if on else None)
        reg(tb, 'nav', {'Faixas': 'Todas as faixas'}.get(name, name))
    Grow(r)
    T(r, ('/\u00a0' + search + '▏') if search else '/\u00a0buscar', 13, 'r', C['ink'] if search else C['faint'], font=M, lh='16px', ls=0)


KEYS = [('espaço', 'tocar'), ('n', 'próxima'), ('p', 'anterior'), ('f', 'favoritar'), ('a', 'adicionar'), ('q', 'fila'), ('?', 'ajuda'), ('Q', 'sair')]


TABNAME = {'Todas as faixas': 'Faixas', 'Pastas': 'Pastas', 'Favoritas': 'Favoritas'}


def library(title='TUI — Todas as faixas', slug='tui-library', queue=False, active='Todas as faixas', main_title='Todas as faixas · 3580', content=None):
    cols, rows = 140, 44
    root = Board(title, slug, cols * CW, rows * CH, fill=C['page'])
    tabs(root, TABNAME.get(active, 'Playlists'))
    mid = F(root, 'Panes', row=True, fw=True, fh=True, gap=0)
    side = box(mid, 'Biblioteca', cols=28, fh=True)
    for label, n, on in [('Todas as faixas', '3580', True), ('Pastas', '', False), ('Favoritas', '64', False)]:
        on = label == active
        line(side, [('› ' if on else '  ', C['brand']), (pad(label, 18), C['ink'] if on else C['text'], on), (f'{n:>5}', C['faint'])])
    line(side, [('', C['dim'])])
    line(side, [(' Playlists', C['faint'])])
    for name, n in PLAYLISTS:
        on = name == active
        line(side, [('› ' if on else '  ', C['brand']), (pad(name, 18), C['ink'] if on else C['text'], on), (f'{n:>5}', C['faint'])])
    main = box(mid, main_title, fw=True, fh=True, focus=True)
    if content: content(main)
    else: tracks(main, 140 - 28 - (44 if queue else 0) - 4, folder=not queue)
    if queue:
        q = box(mid, 'Fila · 7', cols=44, fh=True)
        line(q, [('▶ ', ACC, True), ('Maré Alta', ACC, True)])
        line(q, [('', C['dim'])])
        for n, i in enumerate([1, 2, 3, 4, 5, 6, 7]):
            line(q, [(f'{n + 1:>2}  ', C['faint']), (pad(TRACKS[i][0], 30), C['text']), (TRACKS[i][3], C['dim'])])
    player(root, cols)
    keys(root, KEYS)


NARROW_KEYS = [('espaço', 'tocar'), ('tab', 'seções'), ('q', 'fila'), ('/', 'buscar'), ('?', 'ajuda')]


def narrow():
    """Under 100 columns one pane fills the width: the list, or (Tab) the sections, or (q) the queue."""
    cols, rows = 80, 24
    root = Board('TUI — 80 × 24', 'tui-narrow', cols * CW, rows * CH, fill=C['page'])
    tabs(root, 'Faixas', search='mar')
    main = box(root, 'Busca "mar" · 3', fw=True, fh=True, focus=True)
    tracks(main, cols - 4, sel=0, rows=[0, 13, 9], folder=False)
    player(root, cols, wide=False)
    keys(root, NARROW_KEYS)


def narrow_sections():
    cols, rows = 80, 24
    root = Board('TUI — 80 × 24, seções', 'tui-narrow-sections', cols * CW, rows * CH, fill=C['page'])
    tabs(root, 'Faixas')
    main = box(root, 'Seções', fw=True, fh=True, focus=True)
    W = cols - 4
    items = [('Biblioteca', None, 'h'), ('Todas as faixas', '3580', ''), ('Pastas', '', ''), ('Favoritas', '64', ''), ('', None, 'h'),
             ('Playlists', None, 'h')] + [(n, str(c), '') for n, c in PLAYLISTS] + [('', None, 'h'), ('Configurações', '', '')]
    for name, right, kind in items:
        if kind == 'h':
            line(main, [(name or ' ', C['faint'])]); continue
        on = name == 'Viagem de carro'
        here = name == 'Todas as faixas'
        col = C['onBrand'] if on else C['text']
        line(main, [(('› ' if here else '  ') + pad(name, W - 8), col, here or on), (f'{right:>5}', C['onBrand'] if on else C['faint'])],
             fill=C['brand'] if on else None)
    player(root, cols, wide=False)
    keys(root, [('enter', 'abrir'), ('tab', 'lista'), ('q', 'fila'), ('?', 'ajuda')])


def narrow_queue():
    cols, rows = 80, 24
    root = Board('TUI — 80 × 24, fila', 'tui-narrow-queue', cols * CW, rows * CH, fill=C['page'])
    tabs(root, 'Faixas')
    main = box(root, 'Fila · 7', fw=True, fh=True, focus=True)
    W = cols - 4
    line(main, [('▸ Maré Alta · Lívia Torres', ACC, True)])
    for n, i in enumerate([1, 2, 3, 4, 5, 6, 7]):
        t = TRACKS[i]
        on = n == 1
        line(main, [(f'{n + 1:>2}  ', C['onBrand'] if on else C['faint']), (pad(t[0] + ' · ' + t[1], W - 10), C['onBrand'] if on else C['text']),
                    (f'{t[3]:>5}', C['onBrand'] if on else C['dim'])], fill=C['brand'] if on else None)
    player(root, cols, wide=False)
    keys(root, [('enter', 'tocar'), ('x', 'tirar'), ('K J', 'mover'), ('C', 'limpar'), ('esc', 'voltar')])


def narrow_now_playing():
    cols, rows = 80, 24
    root = Board('TUI — 80 × 24, tocando agora', 'tui-narrow-now-playing', cols * CW, rows * CH, fill=C['page'])
    tabs(root, '')
    info = F(root, 'info', col=True, fw=True, fh=True, pad=[CH, 2 * CW, 0, 2 * CW])
    t = TRACKS[NOW]
    line(info, [(t[0], C['ink'], True), ('   ♥', ACC)])
    line(info, [(t[1], C['dim'])])
    line(info, [('', C['dim'])])
    line(info, [(' 1:42 ', C['dim']), ('━' * 26, ACC), ('─' * 36, C['borderStrong']), (' 3:58', C['dim'])])
    line(info, [('⤨ aleatório: não   ', C['dim']), ('↻ repetir: todas   ', ACC), ('vol 70%', C['dim'])])
    line(info, [('', C['dim'])])
    line(info, [('A seguir', C['faint'])])
    for n, i in enumerate(range(1, 10)):
        line(info, [(f'{n + 1:>2}  ', C['faint']), (pad(TRACKS[i][0] + ' · ' + TRACKS[i][1], 62), C['text']), (TRACKS[i][3], C['dim'])])
    keys(root, [('espaço', 'pausar'), ('n p', 'faixa'), ('← →', '5 s'), ('s r', 'modos'), ('esc', 'voltar')])


def help_overlay():
    library('TUI — Ajuda', 'tui-help')
    root = ROOT[0]
    W, H = 140 * CW, 44 * CH
    w, h = 64 * CW, 27 * CH
    hb = F(root, 'Help', col=True, x=(W - w) // 2, y=(H - h) // 2, w=w, h=h, fill=C['surface'], stroke=C['brand'], r=4, pad=[0, 2 * CW, 0, 2 * CW], absolute=True)
    line(hb, [(' Atalhos ', C['brand'], True)])
    for k, d in [('espaço', 'tocar / pausar'), ('n  p', 'próxima / anterior'), ('←  →', 'voltar / avançar 5 s'), ('+  -', 'volume'),
                 ('s  r', 'aleatório / repetir'), ('f', 'favoritar a faixa'), ('a', 'adicionar à playlist'), ('i', 'detalhes da faixa'),
                 ('enter', 'tocar a faixa selecionada'), ('x', 'tirar da playlist ou da fila'), ('K  J', 'mover na fila'), ('C', 'limpar a fila'),
                 ('1 2 3 4', 'faixas, pastas, favoritas, playlists'), (',', 'configurações'), ('/', 'buscar'), ('q', 'mostrar a fila'),
                 ('tab', 'trocar de painel'), ('Q', 'sair'), ('', ''), ('esc', 'fechar')]:
        line(hb, [(pad(k, 12), C['brand'], True), (d, C['text'])])
    reg(hb, 'close', 'esc')


def popup(root, title, cols, rows, items, sel=0, hint=None, body=None):
    W, H = 140 * CW, 44 * CH
    w, h = cols * CW, rows * CH
    pb = F(root, 'Popup ' + title, col=True, x=(W - w) // 2, y=(H - h) // 2, w=w, h=h, fill=C['surface'], stroke=C['brand'], r=4,
           pad=[0, CW, 0, CW], absolute=True)
    line(pb, [(' ' + title + ' ', C['brand'], True)])
    for n, it in enumerate(items):
        on = n == sel
        line(pb, [(' ' + pad(it, cols - 4), C['onBrand'] if on else C['text'], on)], fill=C['brand'] if on else None)
    if body: body(pb)
    Grow(pb)
    if hint: line(pb, [(hint, C['faint'])])
    reg(pb, 'close', 'esc')
    return pb


def folders_view(main):
    W = 140 - 28 - 4
    rows = [(0, '▾ ~/Música', '3412'), (1, '▸ Banda Retalho', '24'), (1, '▸ Clara Nunes Lima', '31'), (1, '▸ Duo Ventania', '18'),
            (1, '▾ Lívia Torres', '46'), (2, '▸ Ao vivo', '12'), (2, '  Maré Alta.flac', '3:58'), (2, '  Janela Aberta.flac', '4:12'),
            (2, '  Domingo Lento.mp3', '4:27'), (1, '▸ Os Paralelos', '39'), (0, '▸ ~/Downloads/Singles', '168')]
    for n, (d, name, right) in enumerate(rows):
        on = n == 4
        playing = 'Maré Alta' in name
        col = C['onBrand'] if on else (ACC if playing else (C['text'] if name.strip().startswith(('▸', '▾')) else C['dim']))
        line(main, [('  ' * d + pad(name, W - 8 - 2 * d), col, on or playing), (f'{right:>6}', C['onBrand'] if on else C['faint'])],
             fill=C['brand'] if on else None)


def favorites_view(main):
    tracks(main, 140 - 28 - 4, sel=1, rows=[i for i, t in enumerate(TRACKS) if t[4]])


def playlist_view(main):
    tracks(main, 140 - 28 - 4, sel=0, rows=[10, 4, 11, 8, 2, 6])


def now_playing():
    cols, rows = 140, 44
    root = Board('TUI — Tocando agora', 'tui-now-playing', cols * CW, rows * CH, fill=C['page'])
    tabs(root, '')
    m = F(root, 'main', row=True, fw=True, fh=True, pad=[2 * CH, 8 * CW, 0, 8 * CW], gap=6 * CW)
    art = F(m, 'Cover', col=True, w=40 * CW, h=20 * CH, fill=ACC, r=0)
    for _ in range(20):
        line(art, [('░' * 40, '#FFFFFF33')])
    t = TRACKS[NOW]
    info = F(m, 'info', col=True, fw=True)
    line(info, [(t[0], C['ink'], True), ('   ♥', ACC)])
    line(info, [(t[1], C['dim'])])
    line(info, [('~/' + t[2] + '/Maré Alta.flac', C['faint'])])
    line(info, [('FLAC · 44,1 kHz · 16 bit · 912 kbps', C['faint'])])
    line(info, [('', C['dim'])])
    line(info, [('1:42 ', C['dim']), ('━' * 24, ACC), ('─' * 32, C['borderStrong']), (' 3:58', C['dim'])])
    line(info, [('', C['dim'])])
    line(info, [('⤨ aleatório: não   ', C['dim']), ('↻ repetir: todas   ', ACC), ('vol 70%', C['dim'])])
    line(info, [('', C['dim'])])
    line(info, [('A seguir', C['faint'])])
    for n, i in enumerate(range(1, 14)):
        line(info, [(f'{n + 1:>2}  ', C['faint']), (pad(TRACKS[i][0] + ' · ' + TRACKS[i][1], 44), C['text']), (TRACKS[i][3], C['dim'])])
    keys(root, [('espaço', 'pausar'), ('n', 'próxima'), ('p', 'anterior'), ('← →', '5 s'), ('s', 'aleatório'), ('r', 'repetir'), ('esc', 'voltar')])


def first_run():
    cols, rows = 140, 44
    root = Board('TUI — Primeira execução', 'tui-first-run', cols * CW, rows * CH, fill=C['page'])
    tabs(root, 'Faixas')
    m = F(root, 'main', col=True, fw=True, fh=True, align='center', cross='center')
    b = F(m, 'Pane', col=True, w=72 * CW, stroke=C['brand'], r=4, pad=[CH, 2 * CW, CH, 2 * CW])
    line(b, [('Nenhuma pasta incluída', C['ink'], True)])
    line(b, [('', C['dim'])])
    line(b, [('Digite o caminho de uma pasta de músicas. O Musico varre', C['text'])])
    line(b, [('as subpastas e acompanha as mudanças sozinho.', C['text'])])
    line(b, [('', C['dim'])])
    line(b, [('Pasta: ', C['dim']), ('~/Música▏', C['ink'])], fill=C['sunken'])
    line(b, [('', C['dim'])])
    line(b, [('enter', C['brand'], True), (' incluir   ', C['dim']), ('tab', C['brand'], True), (' completar caminho   ', C['dim']), ('Q', C['brand'], True), (' sair', C['dim'])])
    k = F(root, 'Player', col=True, fw=True, h=3 * CH, pad=[0, CW, 0, CW], stroke=C['borderStrong'], sides=[1, 0, 0, 0])
    line(k, [('■ Nada tocando', C['faint'])])
    keys(root, [('?', 'ajuda'), ('Q', 'sair')])


def scanning():
    library('TUI — Varrendo', 'tui-scanning')
    root = ROOT[0]
    s = F(root, 'Scan', row=True, x=60 * CW, y=41 * CH, w=79 * CW, h=CH, fill=C['side'], absolute=True)
    line(s, [('⟳ varrendo ~/Música  ', C['brand']), ('████████', C['brand']), ('░' * 16, C['borderStrong']), ('  1204/3580', C['dim'])])


def draw():
    with scheme('dark'):
        library()
        library('TUI — Fila aberta', 'tui-queue', queue=True)
        narrow()
        narrow_sections()
        narrow_queue()
        narrow_now_playing()
        library('TUI — Pastas', 'tui-folders', active='Pastas', main_title='Pastas · 2 incluídas', content=folders_view)
        library('TUI — Favoritas', 'tui-favorites', active='Favoritas', main_title='Favoritas · 64', content=favorites_view)
        library('TUI — Playlist', 'tui-playlist', active='Para estudar', main_title='Para estudar · 42', content=playlist_view)
        library('TUI — Adicionar à playlist', 'tui-add-playlist')
        popup(ROOT[0], 'Adicionar "Concreto e Flor" a', 40, 10, [p[0] for p in PLAYLISTS] + ['Favoritas', '+ Nova playlist…'], sel=0,
              hint=' enter adicionar · esc cancelar')
        library('TUI — Nova playlist', 'tui-playlist-new', active='Para estudar', main_title='Para estudar · 42', content=playlist_view)
        popup(ROOT[0], 'Nova playlist', 48, 6, [], hint=' enter criar · esc cancelar',
              body=lambda pb: (line(pb, [('', C['dim'])]), line(pb, [(' Nome: ', C['dim']), ('Domingo▏', C['ink'])], fill=C['sunken'], name='input')))
        library('TUI — Menu da playlist', 'tui-playlist-menu', active='Para estudar', main_title='Para estudar · 42', content=playlist_view)
        popup(ROOT[0], 'Para estudar', 36, 7, ['Tocar', 'Renomear…', 'Excluir playlist…'], sel=1, hint=' enter · esc')
        library('TUI — Excluir playlist', 'tui-playlist-delete', active='Para estudar', main_title='Para estudar · 42', content=playlist_view)
        popup(ROOT[0], 'Excluir "Para estudar"?', 48, 6, ['As 42 faixas continuam nas pastas.'], sel=-1, hint=' y excluir · n cancelar')
        library('TUI — Detalhes da faixa', 'tui-details')
        t = TRACKS[2]
        fields = [('Título', t[0]), ('Artista', t[1]), ('Álbum', 'Litoral'), ('Ano', '2023'), ('Duração', t[3]),
                  ('Formato', 'FLAC · 44,1 kHz · 16 bits · Estéreo'), ('Bitrate', '912 kbit/s'), ('Tamanho', '22,1 MB'),
                  ('Pasta', '~/' + t[2]), ('Arquivo', t[0] + '.flac')]
        popup(ROOT[0], 'Detalhes da faixa', 60, 15, [], hint=' o mostrar na pasta · c copiar caminho · esc fechar',
              body=lambda pb: [line(pb, [(' ' + pad(k, 10), C['dim']), (v, C['ink'])]) for k, v in fields])
        now_playing()
        scanning()
        first_run()
        help_overlay()
