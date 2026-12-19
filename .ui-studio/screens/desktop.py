"""Desktop (Linux, GTK4 through Native Shell): 1440 × 900 window, dark by default."""
from core import *
from kit import *
from shell import *

ALL = list(range(len(TRACKS)))


def all_tracks(menu=False):
    c = Screen('Todas as faixas', 'all-tracks', 'Todas as faixas')
    Header(c, 'Todas as faixas', '3.580 faixas · 2 pastas · 238 h', play_actions)
    b = Body(c)
    TrackList(b, ALL, playing=NOW, menu_on=5 if menu else None)
    return c


def scanning():
    c = Screen('Todas as faixas — varrendo', 'scanning', 'Todas as faixas', scanning=True)
    Header(c, 'Todas as faixas', '1.204 faixas encontradas até agora', play_actions)
    TrackList(Body(c), ALL[:9], playing=NOW)


def first_run():
    c = Screen('Primeira execução', 'first-run', 'Todas as faixas', idle=True)
    e = Empty(c, 'folder-plus', 'Adicione uma pasta de músicas',
              'O Musico varre a pasta e as subpastas, e acompanha as mudanças sozinho. Você pode incluir mais pastas depois em Configurações.')
    Button(e, 'Adicionar pasta', 'primary', 'folder-plus')
    T(e, 'MP3, FLAC, OGG, Opus, M4A e WAV', 12, 'r', C['faint'])


def folders():
    c = Screen('Pastas', 'folders', 'Pastas')
    lay = F(c, 'split', row=True, fw=True, fh=True)
    tree = F(lay, 'Tree', col=True, w=280, fh=True, pad=[20, 12, 12, 12], gap=2, stroke=C['border'], sides=[0, 1, 0, 0])
    T(F(tree, 'h', row=True, fw=True, pad=[0, 8, 10, 8]), 'Pastas incluídas', 12, 'm', C['faint'])
    items = [(0, '~/Música', True, False, '3.412'), (1, 'Banda Retalho', False, False, '24'), (1, 'Clara Nunes Lima', False, False, '31'),
             (1, 'Duo Ventania', False, False, '18'), (1, 'Lívia Torres', True, True, '46'), (2, 'Ao vivo', False, False, '12'),
             (1, 'Os Paralelos', False, False, '39'), (0, '~/Downloads/Singles', False, False, '168')]
    for depth, name, open_, on, n in items:
        r = F(tree, 'Node ' + name, row=True, fw=True, h=32, pad=[0, 8, 0, 6 + depth * 16], gap=6, r=7, cross='center',
              fill=C['sunken'] if on else None)
        I(r, 'chevron-down' if open_ else 'chevron-right', 14, C['faint'])
        I(r, 'folder-open' if open_ else 'folder', 16, C['brand'] if on else C['dim'])
        T(r, name, 13, 'm' if on else 'r', C['ink'] if on else C['text'], fw=True, maxl=1)
        T(r, n, 12, 'r', C['faint'], tnum=True)
        reg(r, 'row', 'pasta')
    right = F(lay, 'Folder', col=True, fw=True, fh=True, clip=True)
    crumbs = F(right, 'crumbs', row=True, fw=True, pad=[24, 32, 0, 32], gap=6, cross='center')
    for i, p in enumerate(['Música', 'Lívia Torres']):
        if i: I(crumbs, 'chevron-right', 14, C['faint'])
        T(crumbs, p, 13, 'r', C['dim'] if i == 0 else C['text'])
    Header(right, 'Lívia Torres', '46 faixas · 1 subpasta · 3 h 12 min', play_actions, cover=ACC)
    TrackList(Body(right), [0, 1, 13], playing=NOW, folder=False)


def favorites(empty=False):
    c = Screen('Favoritas' + (' — vazia' if empty else ''), 'favorites-empty' if empty else 'favorites', 'Favoritas')
    if empty:
        Empty(c, 'heart', 'Nenhuma favorita ainda', 'Toque no coração de uma faixa, na lista ou no player, para guardá-la aqui.')
        return
    Header(c, 'Favoritas', '64 faixas · 4 h 05 min', play_actions)
    TrackList(Body(c), [i for i, t in enumerate(TRACKS) if t[4]], playing=NOW)


def playlist():
    c = Screen('Playlist — Para estudar', 'playlist', 'Para estudar')

    def acts(h):
        play_actions(h)
        IconButton(h, 'ellipsis-vertical', 'default', 32)
    Header(c, 'Para estudar', 'Playlist · 42 faixas · 2 h 48 min', acts)
    TrackList(Body(c), [10, 4, 11, 8, 2, 6], playing=None)


def search():
    c = Screen('Busca — "mar"', 'search', None, search='mar')
    Header(c, 'Resultados para "mar"', '3 faixas no título, no artista ou no nome do arquivo')
    TrackList(Body(c), [0, 13, 9], playing=NOW)


def search_empty():
    c = Screen('Busca — sem resultados', 'search-empty', None, search='xylofone')
    Empty(c, 'search', 'Nada encontrado para "xylofone"', 'A busca olha o título, o artista e o nome do arquivo das faixas nas pastas incluídas.')


def now_playing():
    root = Board('Tocando agora', 'now-playing', 1440, 900, fill=ACC_DEEP)
    Ambient(root, 1440, 900, ACC)
    top = F(root, 'top', row=True, fw=True, h=56, pad=[0, 20, 0, 20], cross='center')
    reg(IconButton(top, 'chevron-down', 'subtle', 36, C['text']), 'icon', 'recolher')
    Grow(top)
    T(top, 'Tocando de Todas as faixas', 13, 'r', C['dim'])
    Grow(top)
    reg(IconButton(top, 'list-ordered', 'subtle', 36, C['text']), 'icon', 'fila')
    WindowControls(top, bar=False)
    main = F(root, 'main', row=True, fw=True, fh=True, pad=[24, 96, 48, 96], gap=72, cross='center')
    left = F(main, 'art', col=True, w=520, gap=28)
    Cover(left, ACC, 520, 16)
    t = TRACKS[NOW]
    info = F(left, 'info', row=True, fw=True, cross='center', gap=12)
    tx = F(info, 'text', col=True, fw=True, gap=4)
    T(tx, t[0], 32, 's', C['ink']); T(tx, t[1] + ' · ~/' + t[2], 15, 'r', C['dim'])
    reg(IconButton(info, 'heart', 'subtle', 40, ACC), 'icon', 'favoritar')
    sk = F(left, 'seek', col=True, fw=True, gap=8)
    Seek(sk, 0.43, w=520, h=6)
    tm = F(sk, 'times', row=True, fw=True); T(tm, '1:42', 12, 'r', C['dim'], tnum=True); Grow(tm); T(tm, '-2:16', 12, 'r', C['dim'], tnum=True)
    ctl = F(left, 'controls', row=True, fw=True, align='between', cross='center')
    reg(IconButton(ctl, 'shuffle', 'subtle', 40, C['dim']), 'icon', 'aleatorio')
    reg(IconButton(ctl, 'skip-back', 'subtle', 48, C['ink']), 'icon', 'anterior')
    pb = F(ctl, 'Play', row=True, w=64, h=64, r=32, fill=ACC, align='center', cross='center'); I(pb, 'pause', 26, ON_ACC); reg(pb, 'icon', 'tocar')
    reg(IconButton(ctl, 'skip-forward', 'subtle', 48, C['ink']), 'icon', 'proxima')
    reg(IconButton(ctl, 'repeat-1', 'subtle', 40, ACC), 'icon', 'repetir')
    q = F(main, 'next', col=True, fw=True, fh=True, gap=4, pad=[40, 0, 0, 0])
    T(F(q, 'h', row=True, fw=True, pad=[0, 12, 12, 12]), 'A seguir', 17, 's', C['ink'])
    # The whole queue, in a list that scrolls.
    for i in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]:
        tr = TRACKS[i]
        r = F(q, 'Row ' + tr[0], row=True, fw=True, h=56, pad=[0, 12, 0, 12], gap=12, r=8, cross='center')
        Cover(r, tr[5], 40, 6)
        tt = F(r, 'text', col=True, fw=True, gap=1); T(tt, tr[0], 14, 'm', C['ink']); T(tt, tr[1], 12, 'r', C['dim'])
        T(r, tr[3], 13, 'r', C['dim'], tnum=True)
        reg(r, 'row', 'faixa')
    vol = F(root, 'volume', row=True, fw=True, h=56, pad=[0, 24, 0, 24], gap=10, cross='center', align='max')
    I(vol, 'volume-2', 18, C['dim']); Seek(vol, 0.7, w=140, color=C['text'])


def settings():
    c = Screen('Configurações', 'settings', 'Configurações')
    Header(c, 'Configurações', search=False)
    cols = F(c, 'Body', row=True, fw=True, pad=[0, 32, 32, 32], gap=32)
    left = F(cols, 'left', col=True, fw=True, gap=28)
    right = F(cols, 'right', col=True, fw=True, gap=28)
    b = left

    def section(title, sub=None):
        s = F(right if title in ('Aparência', 'Janela', 'Atualizações') else left, title, col=True, fw=True, gap=10)
        T(s, title, 15, 's', C['ink'])
        if sub: T(s, sub, 13, 'r', C['dim'], fw=True)
        return F(s, 'card', col=True, fw=True, r=12, fill=C['surface'], stroke=C['border'], clip=True)

    def line(card, title, sub, ctl, last=False):
        r = F(card, title, row=True, fw=True, pad=[12, 16, 12, 16], gap=12, cross='center', stroke=None if last else C['border'], sides=[0, 0, 1, 0])
        tx = F(r, 'text', col=True, fw=True, gap=2); T(tx, title, 14, 'm', C['ink'])
        if sub: T(tx, sub, 12, 'r', C['dim'], fw=True)
        ctl(r)

    card = section('Pastas incluídas', 'O Musico varre estas pastas e as subpastas, e acompanha arquivos novos, alterados e removidos.')
    for i, (p, n) in enumerate(FOLDERS):
        r = F(card, p, row=True, fw=True, pad=[12, 12, 12, 16], gap=12, cross='center', stroke=C['border'], sides=[0, 0, 1, 0])
        I(r, 'folder', 18, C['dim'])
        tx = F(r, 'text', col=True, fw=True, gap=2); T(tx, p, 14, 'm', C['ink']); T(tx, f'{n:,}'.replace(',', '.') + ' faixas', 12, 'r', C['dim'])
        reg(IconButton(r, 'trash-2', 'subtle', 30, C['dim']), 'icon', 'remover-pasta')
    ft = F(card, 'actions', row=True, fw=True, pad=[10, 12, 10, 12], gap=8)
    Button(ft, 'Adicionar pasta', 'default', 'folder-plus'); Button(ft, 'Varrer agora', 'subtle', 'refresh-cw')

    card = section('Listas')
    line(card, 'Não mostrar músicas repetidas', 'Mesmo título, artista e duração aparecem uma vez só, a cópia com capa. Playlists e favoritas mostram tudo.',
         lambda r: Switch(r, False), last=True)

    card = section('Aparência')
    line(card, 'Tema', None, lambda r: IconSegmented(r, [('monitor', 'Igual ao sistema'), ('moon', 'Escuro'), ('sun', 'Claro')], 0))
    line(card, 'Idioma', None, lambda r: Select(r, value='Igual ao sistema', w=180, fw=False))
    line(card, 'Cor do app', None, lambda r: Select(r, value='Azul', w=180, fw=False))
    line(card, 'Cor de destaque da capa', 'Os controles assumem a cor da capa que está tocando.', lambda r: Switch(r, True))
    line(card, 'Fundo da capa', 'A capa que está tocando, desfocada, ilumina o Tocando agora e a barra do player.', lambda r: Switch(r, True), last=True)

    card = section('Janela')
    line(card, 'Usar barra de título própria', 'Desligado, a janela usa a barra de título do sistema.', lambda r: Switch(r, True), last=True)

    card = section('Atualizações')
    line(card, 'Musico 0.1.0', 'A versão 0.2.0 está disponível.', lambda r: Button(r, 'Baixar', 'primary', icon='download'))
    line(card, 'Procurar atualizações sozinho', 'Uma vez por dia, no GitHub. A atualização só instala quando você pedir.', lambda r: Switch(r, True), last=True)

    card = section('Segundo plano')
    line(card, 'Fechar a janela deixa a música tocando', 'O Musico continua no ícone da bandeja.', lambda r: Switch(r, True))
    line(card, 'Notificação ao trocar de faixa', None, lambda r: Switch(r, True))
    line(card, 'Usar o serviço musicod', 'O TUI e a janela controlam o mesmo player. Desligado, cada um toca no próprio processo.', lambda r: Switch(r, True), last=True)


def IconSegmented(parent, options, active=0):
    """Segments of icons only; each one's name shows in a tooltip."""
    sg = F(parent, 'Segmented', row=True, h=32, pad=3, r=8, gap=2, fill=C['sunken'], cross='center')
    for i, (icon, label) in enumerate(options):
        on = i == active
        it = F(sg, 'Option ' + label, row=True, w=36, fh=True, r=6, align='center', cross='center', fill=C['surface'] if on else None)
        I(it, icon, 16, C['ink'] if on else C['dim'])
        reg(it, 'seg', label)
    return sg


def details():
    root = variant(all_tracks, 'Detalhes da faixa', 'track-details')
    m = Modal(root, 'Detalhes da faixa', w=480, primary='Fechar', secondary='')
    t = TRACKS[NOW]
    hd = F(m, 'track', row=True, fw=True, gap=12, cross='center')
    Cover(hd, ACC, 56, 8)
    tx = F(hd, 'text', col=True, fw=True, gap=2); T(tx, t[0], 16, 'm', C['ink']); T(tx, t[1], 13, 'r', C['dim'])
    rows = [('Álbum', 'Litoral'), ('Ano', '2023'), ('Gênero', 'MPB'), ('Duração', t[3]), ('Formato', 'FLAC · 44,1 kHz · 16 bits · Estéreo'),
            ('Bitrate', '912 kbit/s'), ('Tamanho', '26,8 MB'), ('Pasta', '~/' + t[2]), ('Arquivo', t[0] + '.flac')]
    lst = F(m, 'fields', col=True, fw=True, gap=0)
    for k, v in rows:
        r = F(lst, k, row=True, fw=True, pad=[4, 0, 4, 0], gap=16)
        T(F(r, 'k', row=True, w=96), k, 13, 'r', C['dim']); T(r, v, 13, 'r', C['ink'], fw=True, maxl=1)
    act = F(m, 'actions', row=True, fw=True, gap=8)
    Button(act, 'Mostrar na pasta', 'default', 'folder-open'); Button(act, 'Copiar caminho', 'subtle', 'copy')


def tray_menu():
    """The tray's menu as the system draws it (StatusNotifierItem: plain text items, no icons)."""
    root = Board('Menu da bandeja', 'tray-menu', 300, 300, fill=C['page'])
    box = F(root, 'menu', col=True, fw=True, fh=True, pad=6, gap=0, r=10, fill=C['surface'], stroke=C['border'])
    hd = F(box, 'now', col=True, fw=True, pad=[8, 12, 8, 12], gap=2)
    T(hd, 'Maré Alta', 13, 's', C['ink']); T(hd, 'Lívia Torres', 12, 'r', C['dim'])
    F(F(box, 'rule', row=True, fw=True, pad=[4, 0, 4, 0]), 'line', fw=True, h=1, fill=C['border'])
    for label in ['Pausar', 'Próxima', 'Anterior', None, 'Mostrar janela', None, 'Sair']:
        if label is None:
            F(F(box, 'rule', row=True, fw=True, pad=[4, 0, 4, 0]), 'line', fw=True, h=1, fill=C['border']); continue
        r = F(box, label, row=True, fw=True, h=32, pad=[0, 12, 0, 12], r=6, cross='center', fill=C['sunken'] if label == 'Mostrar janela' else None)
        T(r, label, 13, 'r', C['ink']); reg(r, 'menu', label)


def track_menu(sub=False):
    menu = variant(all_tracks, 'Todas as faixas — ' + ('adicionar à playlist' if sub else 'menu da faixa'),
                   'track-add-playlist' if sub else 'track-menu', True)
    p = Popover(menu, 1100 - (230 if sub else 0), 420, 250)
    MenuList(p, [('play', 'Tocar'), ('heart', 'Remover das favoritas'), ('list-plus', 'Adicionar à playlist', 'chevron-right'),
                 ('info', 'Detalhes…')], w=250)
    if sub:
        q = Popover(menu, 1124, 470, 220, 'Submenu')
        MenuList(q, [('plus', 'Nova playlist…'), None] + [('list-music', n) for n, _ in PLAYLISTS], w=220)


def playlist_menu():
    root = variant(playlist, 'Playlist — menu', 'playlist-menu')
    p = Popover(root, 1170, 92, 240)
    MenuList(p, [('pencil', 'Renomear…'), None, ('trash-2', 'Excluir playlist')], w=240)


def playlist_empty():
    c = Screen('Playlist — vazia', 'playlist-empty', 'Treino')
    Header(c, 'Treino', 'Playlist · nenhuma faixa')
    Empty(c, 'list-music', 'Playlist vazia', 'No menu ⋯ de qualquer faixa, escolha "Adicionar à playlist" e depois "Treino".')


def draw():
    with scheme('dark'):
        all_tracks()
        track_menu()
        track_menu(True)
        details()
        q = Drawer(variant(all_tracks, 'Todas as faixas — fila', 'queue'), 'Fila', '7 faixas · 26 min', w=420, primary='', secondary='')
        hd = F(q, 'now', col=True, fw=True, gap=8)
        T(hd, 'Tocando agora', 12, 'm', C['faint'])
        r = F(hd, 'row', row=True, fw=True, gap=12, cross='center', pad=8, r=8, fill=C['sunken'])
        Cover(r, ACC, 40, 6); tt = F(r, 't', col=True, fw=True, gap=1); T(tt, 'Maré Alta', 14, 'm', ACC); T(tt, 'Lívia Torres', 12, 'r', C['dim'])
        nx = F(q, 'next', col=True, fw=True, gap=2)
        h2 = F(nx, 'h', row=True, fw=True, cross='center', pad=[0, 0, 6, 0]); T(h2, 'A seguir', 12, 'm', C['faint'], fw=True)
        Button(h2, 'Limpar', 'subtle')
        for i in [1, 2, 3, 4, 5, 6, 7]:
            tr = TRACKS[i]
            r = F(nx, 'Row ' + tr[0], row=True, fw=True, h=52, pad=[0, 8, 0, 4], gap=10, r=8, cross='center')
            I(r, 'grip-vertical', 16, C['faint']); Cover(r, tr[5], 36, 5)
            tt = F(r, 't', col=True, fw=True, gap=1); T(tt, tr[0], 14, 'm', C['ink'], maxl=1, fw=True); T(tt, tr[1], 12, 'r', C['dim'], maxl=1, fw=True)
            reg(IconButton(r, 'ellipsis', 'subtle', 28, C['faint']), 'icon', 'menu-fila')
            reg(IconButton(r, 'x', 'subtle', 28, C['faint']), 'icon', 'tirar-da-fila')
        m = Modal(variant(all_tracks, 'Nova playlist', 'playlist-new'), 'Nova playlist', w=440, primary='Criar')
        Input(m, 'Ex.: Para correr', label='Nome', fw=True, value='Domingo')
        playlist_menu()
        m = Modal(variant(playlist, 'Playlist — renomear', 'playlist-rename'), 'Renomear playlist', w=440)
        Input(m, '', label='Nome', fw=True, value='Para estudar')
        m = Modal(variant(playlist, 'Playlist — excluir', 'playlist-delete'), 'Excluir "Para estudar"?', w=440, primary='Excluir', danger=True)
        T(m, 'A playlist sai do Musico. As 42 faixas continuam nas pastas e nas outras playlists.', 14, 'r', C['text'], fw=True)
        playlist_empty()
        m = Modal(variant(settings, 'Configurações — remover pasta', 'folder-remove'), 'Remover ~/Downloads/Singles?', w=460, primary='Remover', danger=True)
        T(m, 'As 168 faixas saem da biblioteca, das favoritas e das playlists. Os arquivos continuam no disco.', 14, 'r', C['text'], fw=True)
        scanning()
        first_run()
        folders()
        favorites()
        favorites(empty=True)
        playlist()
        search()
        search_empty()
        now_playing()
        settings()
        tray_menu()
    with scheme('light', ' (claro)', 'light-'):
        all_tracks()
