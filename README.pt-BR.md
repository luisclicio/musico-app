<p align="center">
  <img src="app/assets/icon.svg" width="96" alt="">
</p>

<h1 align="center">Musico</h1>

<p align="center">
  Um player de música simples e moderno para os seus próprios arquivos: uma janela no desktop e um app de terminal, com um player só.<br>
  <a href="README.md">Read in English</a>
</p>

![A biblioteca do Musico, no tema escuro](docs/screenshots/pt-BR-library.png)

O Musico toca as músicas das pastas que você indica. Não há contas, streaming nem páginas de artista ou álbum: só as suas faixas, as suas pastas, as favoritas e as playlists. Ele continua tocando em segundo plano, fica na bandeja, responde às teclas de mídia, e o mesmo player pode ser controlado pela janela e pelo terminal ao mesmo tempo.

Feito com [Native Shell](https://nsh.dev) (TSX sobre um núcleo em Rust). Primeiro para Linux; Windows e Android estão nos planos.

## Funcionalidades

**Biblioteca**
- Adicione pastas e o Musico encontra todas as músicas nelas e nas subpastas. Arquivos novos, alterados e apagados entram enquanto ele roda.
- MP3, FLAC, OGG Vorbis, Opus, M4A/AAC, ALAC e WAV.
- Capas das tags dos arquivos, ou de um `cover.jpg` / `folder.jpg` ao lado deles.
- Navegue por todas as faixas, por pasta, pelas favoritas ou por playlist.
- Busca por título, artista ou nome do arquivo, sem se importar com acentos.
- Opção de esconder cópias repetidas de uma música (mesmo título, artista e duração).

**Reprodução**
- Reprodução sem pausas (gapless) entre faixas com a mesma taxa de amostragem.
- Aleatório, repetir tudo, repetir uma, e uma fila que dá para reordenar arrastando, mover e limpar.
- Página "Tocando agora" com a capa grande, a fila e todos os controles.
- O app assume a cor da capa que está tocando, e a capa, desfocada, ilumina o "Tocando agora" e a barra do player. As duas coisas podem ser desligadas.
- Volume, mudo, aleatório e repetir ficam guardados.
- Atualiza sozinho: o Musico procura uma versão nova no GitHub uma vez por dia (dá para desligar), baixa quando você pede e instala ao reiniciar ou ao fechar. As atualizações são assinadas.

**Playlists e favoritas**
- Favorite qualquer faixa; as favoritas são uma playlist que está sempre lá.
- Crie, renomeie e exclua playlists; adicione faixas pelo menu de cada uma.
- Detalhes da faixa: álbum, ano, gênero, formato, taxa de bits, tamanho e arquivo, com botões para copiar o caminho e mostrar na pasta.

**Em segundo plano**
- Fechar a janela deixa a música tocando; o Musico fica na bandeja.
- Uma notificação mostra a próxima faixa enquanto a janela não está à vista.
- MPRIS: as teclas de mídia e os controles de mídia do desktop funcionam.
- O `musicod`, um pequeno serviço de player, inicia quando preciso: a janela e o terminal controlam o mesmo player, e um pode ser fechado enquanto o outro continua. Ao sair do último, a música e o serviço param. Dá para desligá-lo e tocar dentro do próprio app.

**Aparência**
- Tema escuro, claro ou o do sistema; cinco cores para o app (azul, lima, violeta, coral, aqua).
- Português e inglês, seguindo o sistema ou escolhidos nas configurações.
- Barra de título do próprio app ou a do sistema.
- Responsivo: de uma janela grande até uma estreita, nenhum controle se perde.

| Tocando agora | Configurações |
|---|---|
| ![A página Tocando agora](docs/screenshots/pt-BR-now-playing.png) | ![As configurações](docs/screenshots/pt-BR-settings.png) |

| Tema claro | Janela estreita |
|---|---|
| ![A biblioteca no tema claro](docs/screenshots/pt-BR-library-light.png) | <img src="docs/screenshots/pt-BR-narrow.png" alt="Uma janela estreita" width="260"> |

## No terminal

`musico --tui` roda o mesmo app no terminal, com tudo o que a janela tem: a biblioteca, a busca, as playlists, as favoritas, a fila, o "Tocando agora" (com a capa desenhada em células) e as configurações.

![O Musico no terminal](docs/screenshots/pt-BR-terminal-library.png)

![O Tocando agora no terminal](docs/screenshots/pt-BR-terminal-now-playing.png)

### Teclas

Aperte `?` no terminal para ver esta lista.

| Teclas | Ação |
|---|---|
| `espaço` | Tocar / pausar (sem nada tocando, toca a lista) |
| `n` `p` | Próxima / anterior |
| `←` `→` | Voltar / avançar 5 s |
| `+` `-` `0` | Aumentar / diminuir o volume, mudo |
| `s` `r` | Aleatório / repetir |
| `f` | Favoritar a faixa |
| `a` | Adicionar a uma playlist |
| `i` | Detalhes da faixa |
| `x` | Remover da playlist ou da fila |
| `K` `J` `C` | Subir / descer na fila, limpar a fila |
| `enter` | Tocar a faixa selecionada |
| `↑` `↓` / `j` `k` | Mover a seleção |
| `tab` | Trocar de painel |
| `1` `2` `3` `4` | Faixas, pastas, favoritas, playlists |
| `,` `o` | Configurações / adicionar pasta |
| `/` | Buscar |
| `q` | Mostrar a fila |
| `t` | Tocando agora |
| `m` `N` | Menu da playlist / nova playlist |
| `Q` | Sair |

Na janela, `espaço` toca e pausa, `Ctrl+F` vai para todas as faixas para buscar, e `Ctrl+N` cria uma playlist.

## Instalação

```sh
curl -fsSL https://github.com/luisclicio/musico-app/releases/latest/download/install.sh | sh
```

Isso instala o Musico para o seu usuário, sem root: o app em `~/.local/share/musico`, o comando `musico` em `~/.local/bin` e um atalho no menu de aplicativos. Rode de novo para atualizar; `sh -s -- --uninstall` remove (a biblioteca e as configurações ficam). Há builds para x86_64 e arm64; os `.tar.gz` também estão na página de [Releases](https://github.com/luisclicio/musico-app/releases).

A janela precisa do GTK 4.14 ou mais novo e do GStreamer, que as distribuições a partir de 2024 têm (Ubuntu 24.04, Debian 13, Fedora 40, Arch). A versão de terminal não precisa de nenhum dos dois.

```sh
musico               # a janela
musico --tui         # o terminal (também sem tela gráfica)
musico --no-daemon   # toca dentro do app, sem o musicod
```

No GNOME, o ícone da bandeja precisa da extensão AppIndicator.

## Compilar

São necessários Rust, CMake (o Opus é compilado junto), os headers do ALSA, GTK 4, o [`just`](https://just.systems) e a CLI do Native Shell, [`nsh`](https://nsh.dev) 0.10.

```sh
just run        # a janela, compilando o musicod antes
just tui        # a versão de terminal
just demo       # uma janela de demonstração, com faixas fictícias e player mudo
just test       # todos os testes: o núcleo, o app (headless) e o terminal
just package    # dist/musico-<versão>-linux-<arquitetura>/ e o .tar.gz
```

O `just` lista os outros comandos.

### Como é feito

- `crates/musico-core`: o motor, em Rust. Decodificação com Symphonia (e libopus), saída com cpal, a biblioteca em SQLite, o acompanhamento das pastas, o MPRIS e o protocolo do `musicod`.
- `crates/musicod`: o serviço de player. Os clientes falam com ele em linhas JSON por um socket Unix.
- `crates/musico-nshm`: a ponte que entrega o núcleo ao app em TSX.
- `app/`: a interface, um código TSX só para a janela e para o terminal.
- `.ui-studio/`: os mockups, gerados a partir de Python.

As capturas vêm da janela de demonstração (`just screenshots`); as faixas nelas são fictícias.

## Site

<https://luisclicio.github.io/musico-app/pt-BR/> (`just site` monta localmente).

## Licença

[MIT](LICENSE). O app inclui a fonte Figtree, sob a SIL Open Font License.
