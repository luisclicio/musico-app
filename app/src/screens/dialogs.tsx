// The library window's dialogs: naming a playlist, deleting one, adding and
// removing a folder. One is open at a time; the store of dialogs says which.
import { Clipboard, platform, resource, signal, Text, View } from "nsh";
import { Library, Player, type LibraryTrack, type TrackDetails } from "musico-nshm";
import { Button, Cover, Dialog, TextField } from "../ui";
import { clock } from "./format";
import { number } from "../language";
import type { Store } from "../store";
import { t as tr } from "nsh/i18n";

export type DialogRequest =
  | { kind: "new-playlist"; tracks: number[] }
  | { kind: "rename-playlist"; id: number; name: string }
  | { kind: "delete-playlist"; id: number; name: string }
  | { kind: "add-folder" }
  | { kind: "remove-folder"; id: number; path: string }
  | { kind: "track-details"; track: LibraryTrack };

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
              error.set(tr("dialogs.nameRequired"));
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
              title={renaming ? tr("dialogs.renamePlaylist") : tr("common.newPlaylist")}
              confirm={renaming ? tr("dialogs.rename") : tr("dialogs.create")}
              onConfirm={() => void submit()}
              onClose={close}
            >
              <TextField
                label={tr("dialogs.name")}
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
              title={tr("dialogs.deleteTitle", { name: d.name })}
              description={tr("dialogs.deleteBody")}
              confirm={tr("dialogs.deleteConfirm")}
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
              title={tr("common.addFolder")}
              description={tr("dialogs.addFolderBody")}
              confirm={tr("dialogs.add")}
              onConfirm={() => void submit()}
              onClose={close}
            >
              <TextField
                label={tr("dialogs.folderPath")}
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
                  label={tr("dialogs.chooseFolder")}
                  icon="folder-open"
                  class="self-start"
                  busy={picking()}
                  onPress={async () => {
                    picking.set(true);
                    const picked = await Library.pickFolder(path(), tr("dialogs.pickTitle"));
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

      <If when={dialog()?.kind === "track-details"}>
        {() => {
          const d = dialog() as Extract<DialogRequest, { kind: "track-details" }>;
          return <TrackDetailsDialog track={d.track} onClose={close} />;
        }}
      </If>

      <If when={dialog()?.kind === "remove-folder"}>
        {() => {
          const d = dialog() as Extract<DialogRequest, { kind: "remove-folder" }>;
          return (
            <Dialog
              open
              danger
              title={tr("dialogs.removeFolderTitle")}
              description={tr("dialogs.removeFolderBody", { path: d.path })}
              confirm={tr("dialogs.removeFolder")}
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

/** A file size in KB, MB or GB. */
function size(bytes: number) {
  if (bytes >= 1e9) return `${number(bytes / 1e9, 2)} GB`;
  if (bytes >= 1e6) return `${number(bytes / 1e6, 1)} MB`;
  return `${number(Math.max(1, Math.round(bytes / 1e3)))} KB`;
}

/** The stream's format in one line: `FLAC · 44.1 kHz · 16 bits · Stereo`. */
function stream(d: TrackDetails) {
  const parts = [d.format];
  if (d.sampleRate) parts.push(`${number(d.sampleRate / 1000, 1)} kHz`);
  if (d.bits) parts.push(`${d.bits} bits`);
  if (d.channels) parts.push(d.channels === 1 ? tr("details.mono") : d.channels === 2 ? tr("details.stereo") : tr("details.channels", { n: d.channels }));
  return parts.filter(Boolean).join(" · ");
}

/** One label and value of the details; nothing when the file does not say. */
function Field(props: { label: string; value: string }) {
  return props.value ? (
    <View class="flex-row gap-4 py-1">
      <Text class="w-24 shrink-0 text-sm text-muted-foreground">{props.label}</Text>
      <Text class="min-w-0 flex-1 text-sm text-popover-foreground">
        {props.value}
      </Text>
    </View>
  ) : null;
}

/** What the library and the file say about `track`. */
function TrackDetailsDialog(props: { track: LibraryTrack; onClose: () => void }) {
  const t = props.track;
  const details = resource(() => Library.trackDetails(t.path));
  const d = () => details() ?? undefined;
  const copied = signal(false);
  const failure = signal("");
  const folder = t.path.slice(0, t.path.lastIndexOf("/")) || "/";
  return (
    <Dialog
      open
      wide
      title={tr("details.title")}
      onClose={props.onClose}
      actions={
        <>
          {platform.desktop ? (
            <Button
              label={tr("details.reveal")}
              icon="folder-open"
              variant="secondary"
              onPress={async () => {
                try {
                  await Library.revealFile(t.path);
                  failure.set("");
                } catch (e) {
                  failure.set(tr("details.revealFailed", { error: String(e) }));
                }
              }}
            />
          ) : null}
          <Button
            label={copied() ? tr("details.copied") : tr("details.copyPath")}
            icon={copied() ? "check" : "copy"}
            variant="ghost"
            onPress={async () => {
              await Clipboard.writeText(t.path);
              copied.set(true);
            }}
          />
        </>
      }
    >
      <View class="flex-row items-center gap-3">
        <Cover path={t.cover || undefined} size={56} />
        <View class="min-w-0 flex-1">
          <Text class="text-base font-medium text-popover-foreground">
            {t.title}
          </Text>
          {t.artist ? <Text class="text-sm text-muted-foreground">{t.artist}</Text> : null}
        </View>
      </View>
      <View>
        <Field label={tr("details.album")} value={d()?.album ?? ""} />
        <Field label={tr("details.year")} value={d()?.year ?? ""} />
        <Field label={tr("details.genre")} value={d()?.genre ?? ""} />
        <Field label={tr("details.duration")} value={clock(t.duration)} />
        <Field label={tr("details.format")} value={d()?.found ? stream(d()!) : ""} />
        <Field label={tr("details.bitrate")} value={d()?.bitrate ? `${number(d()!.bitrate)} kbit/s` : ""} />
        <Field label={tr("details.size")} value={d()?.size ? size(d()!.size) : ""} />
        <Field label={tr("details.folder")} value={folder} />
        <Field label={tr("details.file")} value={t.path.slice(folder.length + 1)} />
        {details.loading() ? null : d()?.found ? null : (
          <Text class="pt-2 text-sm text-muted-foreground">{tr("details.unreadable")}</Text>
        )}
        {failure() ? <Text class="pt-2 text-sm text-destructive">{failure()}</Text> : null}
      </View>
    </Dialog>
  );
}
