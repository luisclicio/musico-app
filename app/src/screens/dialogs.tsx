// The library window's dialogs: naming a playlist, deleting one, adding and
// removing a folder. One is open at a time; the store of dialogs says which.
import { platform, signal } from "nsh";
import { Library, Player } from "musico-nshm";
import { Button, Dialog, TextField } from "../ui";
import type { Store } from "../store";

export type DialogRequest =
  | { kind: "new-playlist"; tracks: number[] }
  | { kind: "rename-playlist"; id: number; name: string }
  | { kind: "delete-playlist"; id: number; name: string }
  | { kind: "add-folder" }
  | { kind: "remove-folder"; id: number; path: string };

/** Which dialog is open; `null` for none. */
export const dialog = signal<DialogRequest | null>(null);

export function Dialogs(props: { store: Store }) {
  const name = signal("");
  const path = signal("");
  const error = signal("");
  const picking = signal(false);
  const close = () => dialog.set(null);

  return (
    <>
      <If when={dialog()?.kind === "new-playlist" || dialog()?.kind === "rename-playlist"}>
        {() => {
          const d = dialog()!;
          const renaming = d.kind === "rename-playlist";
          name.set(renaming ? d.name : "");
          error.set("");
          const submit = async () => {
            if (!name().trim()) {
              error.set("A playlist precisa de um nome.");
              return;
            }
            if (d.kind === "rename-playlist") await props.store.renamePlaylist(d.id, name());
            else if (d.kind === "new-playlist") {
              const id = await props.store.createPlaylist(name(), d.tracks);
              if (id !== undefined && !d.tracks.length) props.store.open({ kind: "playlist", id });
            }
            close();
          };
          return (
            <Dialog
              open
              title={renaming ? "Renomear playlist" : "Nova playlist"}
              confirm={renaming ? "Renomear" : "Criar"}
              onConfirm={() => void submit()}
              onClose={close}
            >
              <TextField
                label="Nome"
                value={name()}
                error={error()}
                autoFocus
                onChange={(v) => {
                  name.set(v);
                  error.set("");
                }}
                onSubmit={() => void submit()}
              />
            </Dialog>
          );
        }}
      </If>

      <If when={dialog()?.kind === "delete-playlist"}>
        {() => {
          const d = dialog() as Extract<DialogRequest, { kind: "delete-playlist" }>;
          return (
            <Dialog
              open
              danger
              title={`Excluir “${d.name}”?`}
              description="As faixas continuam na biblioteca; só a playlist é excluída."
              confirm="Excluir playlist"
              onConfirm={() => {
                void props.store.deletePlaylist(d.id);
                close();
              }}
              onClose={close}
            />
          );
        }}
      </If>

      <If when={dialog()?.kind === "add-folder"}>
        {() => {
          path.set(Player.musicFolder());
          error.set("");
          const submit = async () => {
            const failure = await props.store.addFolder(path().trim());
            if (failure) error.set(failure);
            else close();
          };
          return (
            <Dialog
              open
              title="Adicionar pasta"
              description="As músicas dessa pasta e das subpastas entram na biblioteca e são atualizadas sozinhas."
              confirm="Adicionar"
              onConfirm={() => void submit()}
              onClose={close}
            >
              <TextField
                label="Caminho da pasta"
                value={path()}
                error={error()}
                autoFocus
                onChange={(v) => {
                  path.set(v);
                  error.set("");
                }}
                onSubmit={() => void submit()}
              />
              {platform.idiom === "terminal" ? null : (
                <Button
                  label="Escolher pasta…"
                  icon="folder-open"
                  class="self-start"
                  busy={picking()}
                  onPress={async () => {
                    picking.set(true);
                    const picked = await Library.pickFolder(path());
                    picking.set(false);
                    if (picked) {
                      path.set(picked);
                      error.set("");
                    }
                  }}
                />
              )}
            </Dialog>
          );
        }}
      </If>

      <If when={dialog()?.kind === "remove-folder"}>
        {() => {
          const d = dialog() as Extract<DialogRequest, { kind: "remove-folder" }>;
          return (
            <Dialog
              open
              danger
              title="Remover pasta da biblioteca?"
              description={`As faixas de ${d.path} saem da biblioteca, das favoritas e das playlists. Os arquivos continuam no disco.`}
              confirm="Remover pasta"
              onConfirm={() => {
                void props.store.removeFolder(d.id);
                close();
              }}
              onClose={close}
            />
          );
        }}
      </If>
    </>
  );
}
