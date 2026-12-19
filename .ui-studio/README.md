# Musico — design

Mockups gerados por código (`screens/*.py`) para o player do Musico: desktop Linux (GTK4 via Native Shell),
layouts responsivos (janela estreita e celular, base da versão Android) e TUI (`nsh --target tui`).

## Base visual
- Kit `nsh` (`engine/kits/nsh.json`) e tokens de `examples/nsh-gallery-ui/theme.json` do Native Shell:
  fundo #16191F, destaque verde-limão #C4EC6A, raios 7/10/12 px.
- Ícones: Lucide (`lucide-static`, mesmo pacote da galeria do nsh), instalado em `.ui-studio/node_modules`.
- Fonte: Adwaita Sans (fonte do sistema no GNOME); Adwaita Mono no TUI, em células de 8 × 16.
- Escuro por padrão, com um gêmeo claro. A cor de destaque do player (`ACC` em `shell.py`) vem da capa que está tocando.

## Referências
| Tela | Referências e o que cada uma inspira |
|---|---|
| Lista de faixas | Spotify desktop (barra lateral e player embaixo), Apple Music no macOS (lista limpa com capa pequena), galeria do nsh (densidade e estilo dos controles) |
| Tocando agora | Spotify e Apple Music (capa grande, cor e fundo tirados da capa), Amberol (player focado e simples). O fundo é a capa ampliada e desfocada (`filter: blur()`; o blur de fundo o Linux não desenha) sob um véu na cor da página; a barra do player leva um brilho fraco da capa atrás da faixa |
| Pastas | Rhythmbox e foobar2000 (navegar pela árvore de pastas), Nautilus (trilha de navegação) |
| TUI | ncspot (painéis e abas numeradas), cmus (fila e lista de atalhos), lazygit (barra de teclas no rodapé) |
| Landing | herdr.dev (o comando de instalação no topo, com botão de copiar), ghostty.org (o próprio app como imagem principal, sob o título), zed.dev (recursos em cartões curtos de uma frase, e uma seção por tema), Amberol em apps.gnome.org (requisitos e instalação diretos, sem números inventados) |
| Celular | Spotify e YouTube Music no Android (mini player sobre a barra de abas, fila em sheet) |

## Páginas e quadros
- **00 Foundations**: foundations, light-foundations
- **01 Desktop** (1440 × 900):
  - Biblioteca: all-tracks, track-menu, track-add-playlist, queue, scanning, first-run, folders, favorites, favorites-empty
  - Playlists: playlist, playlist-menu, playlist-new, playlist-rename, playlist-delete, playlist-empty
  - Busca: search, search-empty
  - Configurações: settings, folder-remove
  - Outras: now-playing, tray-menu, light-all-tracks
- **02 Responsivo**:
  - Janela estreita (820 × 640): compact
  - Celular, abas (390 × 844): phone-library, phone-folders, phone-favorites, phone-playlists, phone-playlist
  - Celular, outras telas: phone-search, phone-settings, phone-first-run, phone-now-playing
  - Celular, folhas que sobem de baixo: phone-queue, phone-track-menu, phone-add-playlist, phone-playlist-menu, phone-playlist-new
- **03 TUI** (140 × 44 e 80 × 24):
  - Telas: tui-library, tui-queue, tui-narrow, tui-folders, tui-favorites, tui-playlist, tui-now-playing, tui-scanning, tui-first-run
  - Pop-ups: tui-help, tui-add-playlist, tui-playlist-new, tui-playlist-menu, tui-playlist-delete

- **06 Landing** (página do GitHub Pages): landing (1440 × 3180), landing-phone (390 × 4110).
  Topo com o comando de instalação e a janela do app desenhada com as peças do shell; recursos; terminal; instalar; rodapé.
  Os links (GitHub, versões, âncoras, copiar, English) saem do protótipo: ficam sem destino de propósito.

## Fluxos
Desktop (all-tracks), Primeira execução (first-run), Janela estreita (compact), Celular (phone-library), TUI (tui-library), Landing (landing), Landing no celular (landing-phone).

## Como reconstruir
`FIGCRAFT=<caminho do figcraft> ./.ui-studio/build.sh` gera `design.figcraft` e `previews/`.
Com `--no-render`, só confere o desenho e os links.

Mudanças na engine copiada:
- `icons.py`: o primeiro `m` de um caminho SVG passou a ser tratado como absoluto.
- `build.py`: aceita `SILENT_LABELS`.
- `kit.py`: aceita campos sem borda.

## Synced with the app (2026-12-18)

The mockups follow what the app does:
- The search field sits under each section's title, not in the sidebar. Playlists in the sidebar show no count.
- The header has no Play or Shuffle button. With nothing loaded, the player bar's play plays the list on screen.
- The window draws its own title bar (minimize, maximize, close); a setting switches to the system's.
- With nothing playing, the player bar keeps the heart in place, disabled.
- Track menu: Tocar, Favoritar, Adicionar à playlist, Detalhes… (new `track-details` frame). Playlist menu: Renomear…, Excluir playlist.
- Settings: Pastas, Listas (hide repeated songs), Aparência (theme as icons, cover accent), Janela (own title bar).
- "Segundo plano" (close keeps playing, notification, musicod) is planned with the tray and the daemon; it is not in the app yet.
- TUI: help gains `i` for details, the playlist menu loses "Tocar em ordem aleatória", and `tui-details` is new.

## Small windows and terminals (proposed 2026-12-18, not in the app yet)

No control disappears without a way to reach it:
- 820 to 1100 px (`compact`): icon rail; the player bar keeps every control, shorter.
- Under 820 px (`narrow`): a thin progress line over the bar; the track opens Tocando agora; heart, previous, play, next, queue and expand. The queue opens over the list (`narrow-queue`); the now-playing page is one column with seek, volume, shuffle and repeat (`narrow-now-playing`).
- Under 520 px (`tiny`): track, play, next and expand; rows drop the heart and the length (in the ⋯ menu and the details).
- TUI under 100 columns: one pane fills the width: the list, the sections on Tab (every playlist and Configurações), the queue on q (x, K J, C). The now-playing page drops the cover.
- TUI keys added for parity: K J move in the queue, C clears it, `,` opens the settings.

## Brand (page 04, `screens/brand.py`)

The monogram, chosen on 2026-12-18 from four options (Onda, Disco, Monograma, Pasta): the app icon, small sizes, the one-colour tray glyph on dark and light panels and the logo. The build writes its SVGs to `build/brand/option-3/`; `wordmark.py` writes the name as Figtree outlines (`build/brand/wordmark.svg`). The app copies them to `app/assets/icon.svg`, `app/src/ui/brand/` and `app/src/assets/tray.svg`.
