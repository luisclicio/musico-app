// Settings, in two columns that stack in a narrow window: the library's
// folders and lists, then the appearance and the window.
import { platform, Scroll, View } from "nsh";
import { Button, Group, IconButton, IconSlot, ListRow, Segmented, SettingRow, SwitchRow } from "../ui";
import { coverAccent, scheme, setCoverAccent, setScheme, type SchemeChoice } from "../appearance";
import { setTitleBarMode, titleBarMode } from "../window";
import { keepPlaying, notifyTracks, setKeepPlaying, setNotifyTracks, setUseDaemon, useDaemon } from "../background";
import type { Store } from "../store";
import { dialog } from "./dialogs";
import { count } from "./format";

export function Settings(props: { store: Store }) {
  const store = props.store;
  return (
    <Scroll class="flex-1" fadingEdgeLength={{ start: 12 }}>
      <View class="flex-row flex-wrap gap-8 px-6 pb-6">
        <View class="min-w-0 shrink grow basis-96 gap-8">
          <Group
            title="Pastas da biblioteca"
            description="As músicas dessas pastas e das subpastas formam a biblioteca. Mudanças no disco entram sozinhas."
          >
            <View class="gap-0.5 p-1">
              <Each of={store.folders()} key={(f) => f.id}>
                {(f) => (
                  <ListRow
                    title={f().path}
                    subtitle={count(f().tracks)}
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
            <View class={`flex-row flex-wrap gap-2 px-4 py-3 ${store.folders().length ? "border-t border-border" : ""}`}>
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
          </Group>

          <Group title="Listas">
            <SwitchRow
              label="Não mostrar músicas repetidas"
              description="Cópias da mesma música (mesmo título, artista e duração) aparecem uma vez só; fica a que tem capa. Playlists e favoritas mostram tudo."
              checked={store.hideDuplicates()}
              onChange={(on) => store.setHideDuplicates(on)}
            />
          </Group>
        </View>

        <View class="min-w-0 shrink grow basis-96 gap-8">
          <Group title="Aparência">
            <SettingRow
              label="Tema"
              control={
                <Segmented<SchemeChoice>
                  label="Tema"
                  value={scheme()}
                  options={[
                    { value: "system", label: "Igual ao sistema", icon: "monitor" },
                    { value: "dark", label: "Escuro", icon: "moon" },
                    { value: "light", label: "Claro", icon: "sun" },
                  ]}
                  onChange={setScheme}
                />
              }
            />
            <SwitchRow
              divided
              label="Cor de destaque da capa"
              description="Os controles assumem a cor da capa que está tocando."
              checked={coverAccent()}
              onChange={setCoverAccent}
            />
          </Group>

          {platform.desktop && platform.idiom !== "terminal" ? (
            <Group title="Janela">
              <SwitchRow
                label="Usar a barra de título do Musico"
                description="Desligado, a janela usa a barra de título do sistema."
                checked={titleBarMode() === "app"}
                onChange={(on) => setTitleBarMode(on ? "app" : "system")}
              />
            </Group>
          ) : null}
          <Group title="Segundo plano">
            {platform.desktop && platform.idiom !== "terminal" ? (
              <>
                <SwitchRow
                  label="Fechar a janela deixa a música tocando"
                  description="O Musico continua no ícone da bandeja. Desligado, fechar a janela sai do app."
                  checked={keepPlaying()}
                  onChange={setKeepPlaying}
                />
                <SwitchRow
                  label="Notificação ao trocar de faixa"
                  description="Só enquanto a janela não está em primeiro plano."
                  checked={notifyTracks()}
                  onChange={setNotifyTracks}
                />
              </>
            ) : null}
            <SwitchRow
              label="Usar o serviço musicod"
              description={`A janela e o terminal controlam o mesmo player. Desligado, cada um toca no próprio processo. Vale na próxima abertura${store.player.shared ? "" : "; agora o player é deste processo"}.`}
              checked={useDaemon()}
              onChange={setUseDaemon}
            />
          </Group>
        </View>
      </View>
    </Scroll>
  );
}
