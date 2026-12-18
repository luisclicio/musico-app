"""Where each click goes. (frame, kind, label, destination); the first match wins."""

RULES = [
    (None, 'close', '*', 'back'),
    # phones
    ('phone-*', 'nav', 'Todas as faixas', 'phone-library'),
    ('phone-*', 'nav', 'Pastas', 'phone-folders'),
    ('phone-*', 'button', 'Tocando agora', 'phone-now-playing'),
    ('phone-*', 'icon', 'list-ordered', 'phone-queue'),
    ('phone-*', 'icon', 'chevron-down', 'phone-library'),
    ('phone-playlist', 'icon', 'chevron-left', 'phone-playlists'),
    ('phone-*', 'icon', 'chevron-left', 'phone-library'),
    ('phone-playlist', 'icon', 'ellipsis-vertical', 'phone-playlist-menu'),
    ('phone-playlist-menu', 'menu', '*', 'phone-playlist'),
    ('phone-*', 'button', 'Cancelar', 'phone-library'),
    ('phone-*', 'nav', 'Favoritas', 'phone-favorites'),
    ('phone-*', 'nav', 'Playlists', 'phone-playlists'),
    ('phone-*', 'nav', 'Para estudar', 'phone-playlist'),
    ('phone-*', 'icon', 'search', 'phone-search'),
    ('phone-*', 'icon', 'settings', 'phone-settings'),
    ('phone-*', 'icon', 'ellipsis', 'phone-track-menu'),
    ('phone-track-menu', 'menu', 'Adicionar à playlist', 'phone-add-playlist'),
    ('phone-*', 'menu', '*', 'phone-library'),
    ('phone-*', 'button', 'Nova playlist', 'phone-playlist-new'),
    ('phone-first-run', 'button', 'Escolher pasta', 'phone-library'),
    # TUI
    ('tui-*', 'nav', 'Todas as faixas', 'tui-library'),
    ('tui-*', 'nav', 'Pastas', 'tui-folders'),
    ('tui-*', 'nav', 'Favoritas', 'tui-favorites'),
    ('tui-*', 'nav', 'Playlists', 'tui-playlist'),
    # desktop
    (None, 'nav', 'Todas as faixas', 'all-tracks'),
    (None, 'nav', 'Pastas', 'folders'),
    (None, 'nav', 'Favoritas', 'favorites'),
    (None, 'nav', 'Para estudar', 'playlist'),
    (None, 'nav', 'Playlists', 'playlist'),
    (None, 'nav', 'Buscar', 'search'),
    (None, 'nav', 'Configurações', 'settings'),
    (None, 'nav', 'Viagem de carro', 'playlist'),
    (None, 'nav', 'Manhãs', 'playlist'),
    (None, 'icon', 'plus', 'playlist-new'),
    (None, 'icon', 'ellipsis', 'track-menu'),
    (None, 'icon', 'list-ordered', 'queue'),
    (None, 'icon', 'maximize-2', 'now-playing'),
    (None, 'button', 'Tocando agora', 'now-playing'),
    ('now-playing', 'icon', 'chevron-down', 'all-tracks'),
    ('first-run', 'button', 'Adicionar pasta', 'scanning'),
    ('track-menu', 'menu', 'Adicionar à playlist', 'track-add-playlist'),
    ('track-add-playlist', 'menu', 'Nova playlist…', 'playlist-new'),
    ('track-*', 'menu', '*', 'all-tracks'),
    ('playlist*', 'icon', 'ellipsis-vertical', 'playlist-menu'),
    ('playlist-menu', 'menu', 'Renomear', 'playlist-rename'),
    ('playlist-menu', 'menu', 'Excluir playlist', 'playlist-delete'),
    ('playlist-menu', 'menu', '*', 'playlist'),
    ('settings', 'icon', 'trash-2', 'folder-remove'),
    (None, 'nav', 'Treino', 'playlist-empty'),
    ('tray-menu', 'menu', 'Mostrar janela', 'all-tracks'),
]
# Actions that change state in place (play, favourite...) and have no screen of their own.
SILENT = ('row', 'menu', 'seg')
# Controls that change state in place (play, favourite, remove...).
SILENT_LABELS = ('heart', 'shuffle', 'skip-back', 'skip-forward', 'tocar', 'repeat', 'repeat-1', 'Tocar', 'Aleatório', 'x',
                 'Limpar', 'Varrer agora', 'Adicionar pasta', 'search')
QUIET_FRAMES = ('foundations', 'light-foundations', 'folder-remove')
