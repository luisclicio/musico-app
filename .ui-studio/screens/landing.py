"""The landing page (GitHub Pages): one page in the app's own look, wide and on a phone.
It shows the app itself (drawn with the shell's pieces, as on screen), the terminal, what Musico does and how to
install it. No claims we cannot back: no downloads count, no reviews."""
from core import *
from kit import *
import shell
from shell import TRACKS, NOW, ACC, Sidebar, Header, Body, TrackList, PlayerBar, NarrowBar, WindowControls, Ambient
from screens.brand import Mark
from screens import tui
import tokens

INSTALL = 'curl -fsSL https://github.com/luisclicio/musico-app/releases/latest/download/install.sh | sh'

FEATURES = [
    ('folder', 'Suas pastas, sem importar nada', 'Inclua as pastas e o Musico acompanha: arquivos novos, alterados e removidos entram sozinhos.'),
    ('heart', 'Playlists e favoritas', 'Monte playlists, favorite uma faixa com um clique e busque por título, artista ou arquivo.'),
    ('disc-3', 'Toca em segundo plano', 'Fechar a janela deixa a música tocando, com o ícone na bandeja e os controles de mídia do sistema.'),
    ('terminal', 'Também no terminal', 'O mesmo player num layout de teclado: musico --tui, com as mesmas playlists e a mesma fila.'),
    ('audio-lines', 'Sem pausa entre faixas', 'MP3, FLAC, OGG, Opus, M4A e WAV, com a faixa seguinte emendada na anterior.'),
    ('refresh-cw', 'Atualiza sozinho', 'Uma vez por dia procura a versão nova, assinada, e instala quando você pedir.'),
]


def Glow(root, w, top, size):
    """The playing cover's light, as the app's ambient backdrop: one soft blob that fades out on its own."""
    g = F(root, 'cover glow', w=w, h=1, x=0, y=0, absolute=True, clip=False)
    F(g, 'blur', w=size, h=size * 0.8, x=(w - size) / 2, y=top, r=size, fill=ACC, blur=round(size * 0.2), opacity=0.2)


def Logo(parent, size=26, text=19):
    b = F(parent, 'logo', row=True, gap=10, cross='center')
    lg = F(b, 'mark', row=True, w=size, h=size, r=size * 0.27, fill=C['brand'], align='center', cross='center')
    Mark(lg, 3, size * 0.7, mono=C['onBrand'])
    T(b, 'musico', text, 's', C['ink'], ls=-0.3)
    return b


def Nav(parent, phone=False):
    n = F(parent, 'Nav', row=True, fw=True, h=64, pad=[0, 20 if phone else 64, 0, 20 if phone else 64], cross='center', gap=28)
    reg(Logo(n), 'nav', 'topo')
    F(n, 'space', w=1, h=1, fw=True)
    if not phone:
        for label in ('Recursos', 'Terminal', 'Instalar'):
            reg(T(n, label, 14, 'm', C['dim']), 'nav', label)
    reg(Button(n, 'GitHub', 'default', icon='code-xml'), 'nav', 'GitHub')
    return n


def Command(parent, fw=False, w=None):
    """The install command, with its copy button."""
    c = F(parent, 'Install command', row=True, fw=fw, w=w, h=48, pad=[0, 6, 0, 16], gap=12, cross='center', r=10,
          fill=C['sunken'], stroke=C['border'])
    T(c, '$', 14, 'r', C['faint'], font=tokens.MONO)
    T(c, INSTALL, 13, 'r', C['text'], font=tokens.MONO, maxl=1, fw=True)
    reg(IconButton(c, 'copy', 'subtle', 36, C['dim']), 'icon', 'copiar')
    return c


def AppWindow(parent, w, h):
    """The library window, as the app draws it."""
    win = F(parent, 'App window', col=True, w=w, h=h, r=12, fill=C['page'], stroke=C['borderStrong'], clip=True, shadow=shadow('md'))
    lay = F(win, 'layout', row=True, fw=True, fh=True)
    Sidebar(lay, 'Todas as faixas', rail=False)
    content = F(lay, 'Content', col=True, fw=True, fh=True, clip=True)
    WindowControls(content)
    Header(content, 'Todas as faixas', '3.580 faixas · 2 pastas · 238 h')
    TrackList(Body(content), list(range(len(TRACKS))), playing=NOW)
    PlayerBar(win, w, compact=w < 1100)
    return win


def PhoneApp(parent, w, h):
    """The phone layout of the same window."""
    win = F(parent, 'App on a phone', col=True, w=w, h=h, r=22, fill=C['page'], stroke=C['borderStrong'], clip=True, shadow=shadow('md'))
    content = F(win, 'Content', col=True, fw=True, fh=True, clip=True)
    Header(content, 'Todas as faixas', '3.580 faixas', compact=True)
    TrackList(Body(content, pad=[0, 12, 0, 12]), list(range(len(TRACKS))), playing=NOW, folder=False, tiny=True)
    NarrowBar(win, w, tiny=True)
    return win


def Terminal(parent, cols, rows, narrow=False):
    """The terminal layout, in cells, inside a terminal window."""
    CW, CH = tui.CW, tui.CH
    w = cols * CW
    t = F(parent, 'Terminal', col=True, w=w + 2, r=10, fill=C['page'], stroke=C['borderStrong'], clip=True, shadow=shadow('md'))
    top = F(t, 'title bar', row=True, fw=True, h=30, pad=[0, 12, 0, 12], gap=6, cross='center', fill=C['side'],
            stroke=C['border'], sides=[0, 0, 1, 0])
    for _ in range(3):
        F(top, 'dot', w=10, h=10, r=5, fill=C['borderStrong'])
    T(top, 'musico --tui', 12, 'm', C['dim'], font=tokens.MONO)
    body = F(t, 'cells', col=True, w=w, h=rows * CH)
    mid = F(body, 'Panes', row=True, fw=True, fh=True)
    if not narrow:
        side = tui.box(mid, 'Biblioteca', cols=24, fh=True)
        for label, n, on in [('Todas as faixas', '3580', True), ('Pastas', '', False), ('Favoritas', '64', False)]:
            tui.line(side, [('› ' if on else '  ', C['brand']), (tui.pad(label, 15), C['ink'] if on else C['text'], on), (f'{n:>5}', C['faint'])])
    main = tui.box(mid, 'Todas as faixas · 3580', fw=True, fh=True, focus=True)
    tui.tracks(main, cols - (24 if not narrow else 0) - 4, rows=range(min(rows - 7, len(TRACKS))), folder=not narrow)
    tui.player(body, cols, wide=not narrow)
    tui.keys(body, tui.NARROW_KEYS[:3] if narrow else tui.KEYS[:6])
    return t


def Eyebrow(parent, text):
    T(parent, text.upper(), 12, 's', C['brandText'], ls=1.2)


def Feature(parent, icon, title, text, w=None, fw=False, h=None):
    c = F(parent, 'Feature', col=True, w=w, fw=fw, h=h, gap=12, pad=24, r=12, fill=C['surface'], stroke=C['border'])
    b = F(c, 'icon', row=True, w=40, h=40, r=10, fill=C['brandSoft'], align='center', cross='center')
    I(b, icon, 20, C['brandText'])
    T(c, title, 17, 's', C['ink'], fw=True)
    T(c, text, 14, 'r', C['dim'], fw=True, lh='22px')
    return c


def Step(parent, n, title, body, fw=True):
    s = F(parent, 'Step', row=True, fw=fw, gap=16)
    T(F(s, 'n', row=True, w=28, h=28, r=14, fill=C['brandSoft'], align='center', cross='center'), str(n), 13, 's', C['brandText'])
    tx = F(s, 'text', col=True, fw=True, gap=6)
    T(tx, title, 15, 's', C['ink'], fw=True)
    body(tx)
    return s


def install_steps(col, phone=False):
    Step(col, 1, 'Rode o instalador', lambda p: (T(p, 'Ele baixa a versão mais nova, confere o SHA-256 e instala para o seu usuário, sem root.', 14, 'r', C['dim'], fw=True, lh='22px'),
                                                 Command(p, fw=True)))
    Step(col, 2, 'Abra o Musico', lambda p: (T(p, 'Pelo menu de aplicativos, ou no terminal:', 14, 'r', C['dim'], fw=True),
                                            Code(p, 'musico          # a janela\nmusico --tui    # o terminal')))
    Step(col, 3, 'Inclua suas pastas', lambda p: T(p, 'Em Configurações > Pastas. Para atualizar depois, o próprio app avisa; rodar o instalador de novo também atualiza.', 14, 'r', C['dim'], fw=True, lh='22px'))


def Code(parent, text):
    c = F(parent, 'code', col=True, fw=True, pad=[12, 16, 12, 16], r=10, fill=C['sunken'], stroke=C['border'])
    for l in text.split('\n'):
        T(c, l.replace(' ', '\u00a0'), 13, 'r', C['text'], font=tokens.MONO, lh='20px')
    return c


def Requirements(parent, fw=True):
    r = F(parent, 'Requirements', col=True, fw=fw, gap=10, pad=20, r=12, fill=C['surface'], stroke=C['border'])
    T(r, 'Requisitos', 14, 's', C['ink'])
    for icon, text in [('monitor', 'Linux x86_64 ou arm64'), ('layers', 'GTK 4.14 ou mais novo (Ubuntu 24.04, Fedora 40, Arch)'),
                       ('terminal', 'Só o terminal? Nada além de um terminal')]:
        row = F(r, 'req', row=True, fw=True, gap=10, cross='center')
        I(row, icon, 16, C['dim']); T(row, text, 13, 'r', C['text'], fw=True)
    reg(T(r, 'Prefere baixar o .tar.gz? Veja as versões no GitHub →', 13, 'm', C['brandText'], fw=True), 'nav', 'versões')
    return r


def Footer(parent, phone=False):
    f = F(parent, 'Footer', row=not phone, col=phone, fw=True, pad=[28, 20 if phone else 64, 28, 20 if phone else 64], gap=16,
          cross='min' if phone else 'center', stroke=C['border'], sides=[1, 0, 0, 0])
    Logo(f, 22, 16)
    T(f, 'Licença MIT · feito com Native Shell', 13, 'r', C['dim'], fw=not phone)
    links = F(f, 'links', row=True, gap=20)
    for l in ('GitHub', 'Versões', 'English'):
        reg(T(links, l, 13, 'm', C['dim']), 'nav', l)
    return f


def wide():
    W = 1440
    root = Board('Landing', 'landing', W, 3180)
    Glow(root, W, -260, 1000)
    Nav(root)

    hero = F(root, 'Hero', col=True, fw=True, pad=[72, 160, 0, 160], gap=24, cross='center')
    Eyebrow(hero, 'Player de música para Linux')
    T(hero, 'Suas músicas, das suas pastas.\nSimples assim.', 60, 'b', C['ink'], align='center', lh='68px', ls=-1.2)
    T(hero, 'Um player leve e bonito, na janela e no terminal, que toca em segundo plano e não pede\npara você organizar nada.',
      19, 'r', C['dim'], align='center', lh='30px')
    acts = F(hero, 'actions', row=True, gap=12, cross='center')
    Command(acts, w=850)
    T(hero, 'Versão 0.1.0 · grátis e de código aberto', 13, 'r', C['faint'])
    F(hero, 'gap', w=1, h=24)
    AppWindow(hero, 1120, 680)

    feats = F(root, 'Recursos', col=True, fw=True, pad=[120, 160, 0, 160], gap=40)
    head = F(feats, 'head', col=True, fw=True, gap=12)
    Eyebrow(head, 'Recursos')
    T(head, 'O que um player precisa, e nada que atrapalhe.', 36, 'b', C['ink'], ls=-0.6)
    grid = F(feats, 'grid', row=True, fw=True, gap=20, wrap=True)
    for icon, title, text in FEATURES:
        Feature(grid, icon, title, text, w=(W - 320 - 40) / 3, h=196)

    term = F(root, 'Terminal', row=True, fw=True, pad=[120, 160, 0, 160], gap=56, cross='center')
    tx = F(term, 'text', col=True, w=290, gap=16)
    Eyebrow(tx, 'Terminal')
    T(tx, 'O mesmo Musico, sem tirar a mão do teclado.', 32, 'b', C['ink'], fw=True, lh='40px', ls=-0.5)
    T(tx, 'Por SSH, num servidor sem tela ou só porque você prefere: musico --tui abre a biblioteca, a fila e as playlists em painéis.',
      15, 'r', C['dim'], fw=True, lh='24px')
    T(tx, 'Janela e terminal tocam pelo mesmo serviço, o musicod: pause num, a música para no outro.', 15, 'r', C['dim'], fw=True, lh='24px')
    Terminal(term, 96, 22)

    inst = F(root, 'Instalar', row=True, fw=True, pad=[120, 160, 120, 160], gap=56)
    left = F(inst, 'steps', col=True, fw=True, gap=28)
    Eyebrow(left, 'Instalar')
    T(left, 'Um comando, e está instalado.', 32, 'b', C['ink'], ls=-0.5)
    install_steps(left)
    Requirements(F(inst, 'side', col=True, w=380, pad=[64, 0, 0, 0]))

    Footer(root)


def phone():
    W = 390
    root = Board('Landing — celular', 'landing-phone', W, 4110)
    Glow(root, W, -120, 520)
    Nav(root, phone=True)

    hero = F(root, 'Hero', col=True, fw=True, pad=[40, 20, 0, 20], gap=18)
    Eyebrow(hero, 'Player de música para Linux')
    T(hero, 'Suas músicas, das suas pastas. Simples assim.', 36, 'b', C['ink'], fw=True, lh='42px', ls=-0.8)
    T(hero, 'Um player leve e bonito, na janela e no terminal, que toca em segundo plano e não pede para você organizar nada.',
      16, 'r', C['dim'], fw=True, lh='25px')
    Command(hero, fw=True)
    T(hero, 'Versão 0.1.0 · grátis e de código aberto', 13, 'r', C['faint'])
    F(hero, 'gap', w=1, h=12)
    shot = F(hero, 'shot', row=True, fw=True, align='center')
    PhoneApp(shot, 320, 600)

    feats = F(root, 'Recursos', col=True, fw=True, pad=[72, 20, 0, 20], gap=24)
    Eyebrow(feats, 'Recursos')
    T(feats, 'O que um player precisa, e nada que atrapalhe.', 26, 'b', C['ink'], fw=True, lh='32px', ls=-0.4)
    for icon, title, text in FEATURES:
        Feature(feats, icon, title, text, fw=True, h=186)

    term = F(root, 'Terminal', col=True, fw=True, pad=[72, 20, 0, 20], gap=16)
    Eyebrow(term, 'Terminal')
    T(term, 'O mesmo Musico, sem tirar a mão do teclado.', 26, 'b', C['ink'], fw=True, lh='32px', ls=-0.4)
    T(term, 'musico --tui abre a biblioteca, a fila e as playlists em painéis. Janela e terminal tocam pelo mesmo serviço.',
      15, 'r', C['dim'], fw=True, lh='24px')
    Terminal(term, 43, 16, narrow=True)

    inst = F(root, 'Instalar', col=True, fw=True, pad=[72, 20, 64, 20], gap=24)
    Eyebrow(inst, 'Instalar')
    T(inst, 'Um comando, e está instalado.', 26, 'b', C['ink'], fw=True, ls=-0.4)
    install_steps(inst, phone=True)
    Requirements(inst)

    Footer(root, phone=True)


def draw():
    with scheme('dark'):
        wide()
        phone()
