// Settings: the library's folders, and updating the library.
import { platform, Scroll, Text, View } from "nsh";
import { Button, IconButton, ListRow, IconSlot, SectionTitle, SwitchRow } from "../ui";
import { setTitleBarMode, titleBarMode } from "../window";
import type { Store } from "../store";
import { dialog } from "./dialogs";

export function Settings(props: { store: Store }) {
  const store = props.store;
  return (
    <Scroll class="flex-1" fadingEdgeLength={{ start: 12 }}>
      <View class="max-w-2xl gap-6 px-3 pb-6">
        <View class="gap-2">
          <SectionTitle label="Pastas da biblioteca" />
          <Text class="px-3 text-sm text-muted-foreground">
            As músicas dessas pastas e das subpastas formam a biblioteca. Mudanças no disco entram sozinhas.
          </Text>
          <View class="gap-0.5">
            <Each of={store.folders()} key={(f) => f.id}>
              {(f) => (
                <ListRow
                  title={f().path}
                  subtitle={`${f().tracks} ${f().tracks === 1 ? "faixa" : "faixas"}`}
                  leading={<IconSlot name="folder" />}
                  onPress={() => store.open({ kind: "folder", path: f().path })}
                  trailing={
                    <IconButton
                      icon="trash-2"
                      label={`Remover ${f().path}`}
                      size="sm"
                      onPress={() => dialog.set({ kind: "remove-folder", id: f().id, path: f().path })}
                    />
                  }
                />
              )}
            </Each>
          </View>
          <View class="flex-row gap-2 px-3 pt-2">
            <Button label="Adicionar pasta" icon="folder-plus" onPress={() => dialog.set({ kind: "add-folder" })} />
            <Button
              label="Atualizar biblioteca"
              icon="refresh-cw"
              variant="ghost"
              busy={store.scan().scanning}
              disabled={!store.folders().length}
              onPress={() => void store.rescan()}
            />
          </View>
        </View>
        <View class="gap-1">
          <SectionTitle label="Listas" />
          <SwitchRow
            label="Não mostrar músicas repetidas"
            description="Cópias da mesma música (mesmo título, artista e duração) aparecem uma vez só; fica a que tem capa. Playlists e favoritas mostram tudo."
            checked={store.hideDuplicates()}
            onChange={(on) => store.setHideDuplicates(on)}
          />
        </View>
        {platform.desktop ? (
          <View class="gap-1">
            <SectionTitle label="Janela" />
            <SwitchRow
              label="Usar a barra de título do Musico"
              description="Desligado, a janela usa a barra de título do sistema."
              checked={titleBarMode() === "app"}
              onChange={(on) => setTitleBarMode(on ? "app" : "system")}
            />
          </View>
        ) : null}
      </View>
    </Scroll>
  );
}
