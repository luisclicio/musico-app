// Every `ui` component in its variants, sizes and states: where new
// components are reviewed, in light and dark, before screens use them.
// Open it with `nsh run src/Gallery.tsx`.
import { mount, Scroll, signal, Text, View, type JSX } from "nsh";
import { Window } from "nsh/desktop";
import {
  Badge,
  Button,
  Cover,
  Dialog,
  Empty,
  IconButton,
  IconSlot,
  ListRow,
  Menu,
  MenuItem,
  MenuSeparator,
  NavItem,
  Progress,
  SearchField,
  SectionTitle,
  Separator,
  Slider,
  Submenu,
  TextField,
  type ButtonVariant,
} from "./ui";

function Section(props: { title: string; children: JSX.Element }) {
  return (
    <View class="gap-3">
      <Text class="text-sm font-semibold text-foreground">{props.title}</Text>
      {props.children}
    </View>
  );
}

const variants: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

export function Gallery() {
  const nav = signal("all");
  const position = signal(42);
  const query = signal("");
  const dialog = signal(false);
  const name = signal("Para estudar");
  const playing = signal(1);
  const shuffle = signal(false);

  return (
    <Scroll class="flex-1 bg-background">
      <View class="gap-8 p-6">
        <Section title="Botões">
          <View class="gap-2">
            {variants.map((v) => (
              <View class="flex-row items-center gap-2">
                <Button label="Pequeno" variant={v} size="sm" />
                <Button label="Médio" variant={v} icon="plus" />
                <Button label="Grande" variant={v} size="lg" />
                <Button label="Desativado" variant={v} disabled />
                <Button label="Selecionado" variant={v} selected />
              </View>
            ))}
          </View>
        </Section>

        <Section title="Botões de ícone">
          <View class="flex-row items-center gap-2">
            <IconButton icon="skip-back" label="Anterior" />
            <IconButton icon="play-filled" label="Tocar" variant="primary" round size="lg" />
            <IconButton icon="skip-forward" label="Próxima" />
            <IconButton
              icon="shuffle"
              label="Aleatório"
              selected={shuffle()}
              onPress={() => shuffle.update((s) => !s)}
            />
            <IconButton icon="heart" label="Favoritar" size="sm" />
            <IconButton icon="ellipsis" label="Mais ações" variant="secondary" />
            <IconButton icon="trash-2" label="Excluir" variant="danger" />
            <IconButton icon="x" label="Fechar" disabled />
          </View>
        </Section>

        <Section title="Navegação">
          <View class="w-60 gap-0.5 rounded-(--radius-card) bg-sidebar p-2">
            <NavItem label="Todas as faixas" icon="list-music" count={427} selected={nav() === "all"} onPress={() => nav.set("all")} />
            <NavItem label="Pastas" icon="folder" selected={nav() === "folders"} onPress={() => nav.set("folders")} />
            <NavItem label="Favoritas" icon="heart" count={12} selected={nav() === "fav"} onPress={() => nav.set("fav")} />
            <SectionTitle label="Playlists" trailing={<IconButton icon="plus" label="Nova playlist" size="sm" />} />
            <NavItem label="Para estudar" icon="list-ordered" count={18} selected={nav() === "p1"} onPress={() => nav.set("p1")} />
          </View>
        </Section>

        <Section title="Linhas">
          <View class="w-[480px] gap-0.5">
            {["Maré Alta", "Janela Aberta", "Concreto e Flor"].map((title, i) => (
              <ListRow
                title={title}
                subtitle="Lívia Torres"
                selected={playing() === i}
                onPress={() => playing.set(i)}
                leading={<Cover size="row" />}
                trailing={
                  <View class="flex-row items-center gap-2">
                    <Text class="text-xs tabular-nums text-muted-foreground">3:58</Text>
                    <IconButton icon="heart" label="Favoritar" size="sm" />
                  </View>
                }
              />
            ))}
            <Separator />
            <ListRow title="Lívia Torres" subtitle="12 faixas" leading={<IconSlot name="folder" />} onPress={() => {}} />
          </View>
        </Section>

        <Section title="Campos">
          <View class="w-80 gap-3">
            <SearchField value={query()} placeholder="Buscar faixas" onChange={(v) => query.set(v)} />
            <TextField label="Nome" value={name()} onChange={(v) => name.set(v)} />
            <TextField label="Nome" value="" onChange={() => {}} error="A playlist precisa de um nome." />
          </View>
        </Section>

        <Section title="Sliders e progresso">
          <View class="w-80 gap-3">
            <Slider label="Posição" value={position()} max={238} onChange={(v) => position.set(v)} />
            <Slider label="Volume" value={0.7} max={1} step={0.01} />
            <Slider label="Desativado" value={20} max={100} disabled />
            <Progress label="Varrendo" value={0.4} />
            <Progress label="Carregando" />
          </View>
        </Section>

        <Section title="Menus e diálogo">
          <View class="flex-row gap-2">
            <Menu trigger={<IconButton icon="ellipsis" label="Ações da faixa" variant="secondary" />}>
              <MenuItem label="Tocar a seguir" icon="list-end" onSelect={() => {}} />
              <MenuItem label="Favoritar" icon="heart" onSelect={() => {}} />
              <Submenu label="Adicionar à playlist" icon="list-plus">
                <MenuItem label="Nova playlist…" icon="plus" onSelect={() => {}} />
                <MenuSeparator />
                <MenuItem label="Para estudar" onSelect={() => {}} />
              </Submenu>
              <MenuSeparator />
              <MenuItem label="Remover da playlist" icon="trash-2" destructive onSelect={() => {}} />
            </Menu>
            <Button label="Renomear…" onPress={() => dialog.set(true)} />
          </View>
          <Dialog
            open={dialog()}
            title="Renomear playlist"
            confirm="Renomear"
            onConfirm={() => dialog.set(false)}
            onClose={() => dialog.set(false)}
          >
            <TextField label="Nome" value={name()} onChange={(v) => name.set(v)} autoFocus />
          </Dialog>
        </Section>

        <Section title="Estados">
          <View class="h-64 flex-row gap-4">
            <View class="flex-1 rounded-(--radius-card) border border-border">
              <Empty
                icon="folder-plus"
                title="Nenhuma pasta ainda"
                description="Adicione uma pasta com músicas para montar sua biblioteca."
                action={<Button label="Adicionar pasta" variant="primary" icon="folder-plus" />}
              />
            </View>
            <View class="flex-1 rounded-(--radius-card) border border-border">
              <Empty icon="search" title="Nada encontrado" description="Tente outro título, artista ou nome de arquivo." />
            </View>
          </View>
          <View class="flex-row gap-2">
            <Badge label="427" />
            <Badge label="FLAC" />
          </View>
        </Section>
      </View>
    </Scroll>
  );
}

mount(() => <Window id="gallery" title="Musico · componentes">{Gallery}</Window>);
