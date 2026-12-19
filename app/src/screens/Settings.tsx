// Settings, in two columns that stack in a narrow window: the library's
// folders, lists and background, then the appearance and the window.
import { platform, Scroll, View } from "nsh";
import { Button, Group, Select, IconButton, IconSlot, ListRow, Segmented, SettingRow, SwitchRow } from "../ui";
import { coverAccent, coverBackdrop, primaries, primary, scheme, setCoverAccent, setCoverBackdrop, setPrimary, type PrimaryChoice, setScheme, type SchemeChoice } from "../appearance";
import { setTitleBarMode, titleBarMode } from "../window";
import { keepPlaying, notifyTracks, setKeepPlaying, setNotifyTracks, setUseDaemon, useDaemon } from "../background";
import { language, setLanguage, type LanguageChoice } from "../language";
import { autoCheck, check, download, onQuit, restart, setAutoCheck, update, version } from "../updates";
import type { Store } from "../store";
import { dialog } from "./dialogs";
import { count } from "./format";
import { t as tr } from "nsh/i18n";

export function Settings(props: { store: Store }) {
  const store = props.store;
  return (
    <Scroll class="flex-1" fadingEdgeLength={{ start: 12 }}>
      <View class="flex-row flex-wrap gap-8 px-6 pb-6">
        <View class="min-w-0 shrink grow basis-96 gap-8">
          <Group
            title={tr("settings.folders")}
            description={tr("settings.foldersBody")}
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
                        label={tr("settings.removeFolder", { path: f().path })}
                        size="sm"
                        onPress={() => dialog.set({ kind: "remove-folder", id: f().id, path: f().path })}
                      />
                    }
                  />
                )}
              </Each>
            </View>
            <View class={`flex-row flex-wrap gap-2 px-4 py-3 ${store.folders().length ? "border-t border-border" : ""}`}>
              <Button label={tr("common.addFolder")} icon="folder-plus" onPress={() => dialog.set({ kind: "add-folder" })} />
              <Button
                label={tr("settings.rescan")}
                icon="refresh-cw"
                variant="ghost"
                busy={store.scan().scanning}
                disabled={!store.folders().length}
                onPress={() => void store.rescan()}
              />
            </View>
          </Group>

          <Group title={tr("settings.lists")}>
            <SwitchRow
              label={tr("settings.hideDuplicates")}
              description={tr("settings.hideDuplicatesBody")}
              checked={store.hideDuplicates()}
              onChange={(on) => store.setHideDuplicates(on)}
            />
          </Group>

          <Group title={tr("settings.background")}>
            {platform.desktop && platform.idiom !== "terminal" ? (
              <>
                <SwitchRow
                  label={tr("settings.keepPlaying")}
                  description={tr("settings.keepPlayingBody")}
                  checked={keepPlaying()}
                  onChange={setKeepPlaying}
                />
                <SwitchRow
                  label={tr("settings.notify")}
                  description={tr("settings.notifyBody")}
                  checked={notifyTracks()}
                  onChange={setNotifyTracks}
                />
              </>
            ) : null}
            <SwitchRow
              label={tr("settings.daemon")}
              description={store.player.shared ? tr("settings.daemonBody") : tr("settings.daemonBodyLocal")}
              checked={useDaemon()}
              onChange={setUseDaemon}
            />
          </Group>
        </View>

        <View class="min-w-0 shrink grow basis-96 gap-8">
          <Group title={tr("settings.appearance")}>
            <SettingRow
              label={tr("settings.theme")}
              control={
                <Segmented<SchemeChoice>
                  label={tr("settings.theme")}
                  value={scheme()}
                  options={[
                    { value: "system", label: tr("settings.themeSystem"), icon: "monitor" },
                    { value: "dark", label: tr("settings.themeDark"), icon: "moon" },
                    { value: "light", label: tr("settings.themeLight"), icon: "sun" },
                  ]}
                  onChange={setScheme}
                />
              }
            />
            <SettingRow
              divided
              label={tr("settings.language")}
              control={
                <Select<LanguageChoice>
                  label={tr("settings.language")}
                  value={language()}
                  options={[
                    { value: "system", label: tr("settings.languageSystem") },
                    // Each language by its own name, as a picker of languages shows them.
                    { value: "pt-BR", label: "Português (Brasil)" },
                    { value: "en", label: "English" },
                  ]}
                  onChange={(choice) => setLanguage(choice)}
                />
              }
            />
            <SettingRow
              divided
              label={tr("settings.primary")}
              control={
                <Select<PrimaryChoice>
                  label={tr("settings.primary")}
                  value={primary()}
                  options={primaries.map((value) => ({ value, label: tr(`settings.primaries.${value}`) }))}
                  onChange={(choice) => setPrimary(choice)}
                />
              }
            />
            <SwitchRow
              divided
              label={tr("settings.coverAccent")}
              description={tr("settings.coverAccentBody")}
              checked={coverAccent()}
              onChange={setCoverAccent}
            />
            {platform.idiom !== "terminal" ? (
              <SwitchRow
                divided
                label={tr("settings.coverBackdrop")}
                description={tr("settings.coverBackdropBody")}
                checked={coverBackdrop()}
                onChange={setCoverBackdrop}
              />
            ) : null}
          </Group>

          {platform.desktop && platform.idiom !== "terminal" ? (
            <Group title={tr("settings.window")}>
              <SwitchRow
                label={tr("settings.titleBar")}
                description={tr("settings.titleBarBody")}
                checked={titleBarMode() === "app"}
                onChange={(on) => setTitleBarMode(on ? "app" : "system")}
              />
            </Group>
          ) : null}

          <Group title={tr("settings.updates")}>
            <SettingRow
              label={tr("settings.version", { version })}
              description={updateText()}
              control={
                <View class="flex-row items-center gap-2">
                  {updateActions(props.store)}
                </View>
              }
            />
            <SwitchRow
              divided
              label={tr("settings.autoUpdate")}
              description={tr("settings.autoUpdateBody")}
              checked={autoCheck()}
              onChange={setAutoCheck}
            />
          </Group>
        </View>
      </View>
    </Scroll>
  );
}

/** What the update stands at, under the version. */
function updateText() {
  const u = update();
  switch (u.kind) {
    case "checking":
      return tr("settings.updateChecking");
    case "current":
      return tr("settings.updateCurrent");
    case "available":
      return tr("settings.updateAvailable", { version: u.update.version });
    case "downloading":
      return tr("settings.updateDownloading", { version: u.update.version, percent: Math.round(u.share * 100) });
    case "ready":
      return tr("settings.updateReady", { version: u.update.version });
    case "waiting":
      return tr("settings.updateWaiting", { version: u.update.version });
    case "error":
      return tr("settings.updateError", { error: u.message });
    default:
      return undefined;
  }
}

/** The buttons for where the update stands. */
function updateActions(store: Store) {
  const u = update();
  switch (u.kind) {
    case "available":
      return <Button variant="primary" icon="download" label={tr("settings.updateDownload")} onPress={() => void download()} />;
    case "ready":
      return (
        <>
          <Button variant="ghost" label={tr("settings.updateOnQuit")} onPress={() => void onQuit()} />
          <Button variant="primary" icon="refresh-cw" label={tr("settings.updateRestart")} onPress={() => void restart(() => store.player.retireDaemon(false))} />
        </>
      );
    case "waiting":
      return <Button variant="primary" icon="refresh-cw" label={tr("settings.updateRestart")} onPress={() => void restart(() => store.player.retireDaemon(false))} />;
    default:
      return (
        <Button
          icon="refresh-cw"
          label={tr("settings.updateCheck")}
          busy={u.kind === "checking" || u.kind === "downloading"}
          disabled={u.kind === "checking" || u.kind === "downloading"}
          onPress={() => void check()}
        />
      );
  }
}
