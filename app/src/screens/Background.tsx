// The app in the background (desktop only): the tray icon and its menu, a
// notification when a track starts while the window is away, and a second
// launch bringing the window back. Renders nothing.
import { effect, Notifications, untracked } from "nsh";
import { Application, currentWindow, Tray } from "nsh/desktop";
import { notifyTracks } from "../background";
import { quit } from "../quit";
import type { Store } from "../store";
import trayIcon from "../assets/tray.svg";

export function Background(props: { store: Store }) {
  const store = props.store;
  const win = currentWindow();
  const bring = () => win.focus();

  effect(() => {
    const st = store.playerState();
    const playing = st.status === "playing";
    Tray.set({
      icon: trayIcon,
      tooltip: st.title ? `${st.title}${st.artist ? ` — ${st.artist}` : ""}` : "Musico",
      onClick: bring,
      menu: [
        { label: playing ? "Pausar" : "Tocar", disabled: !store.canPlay(), onSelect: () => store.toggle() },
        { label: "Próxima", disabled: st.index < 0, onSelect: () => store.player.next() },
        { label: "Anterior", disabled: st.index < 0, onSelect: () => store.player.previous() },
        { type: "separator" },
        { label: "Mostrar o Musico", onSelect: bring },
        { label: "Sair", onSelect: () => quit(store.player) },
      ],
    });
  });

  // A track that starts while the window is hidden or behind others.
  let shown = untracked(() => store.playerState().path);
  effect(() => {
    const st = store.playerState();
    if (st.path === shown) return;
    shown = st.path;
    if (!st.path || st.status !== "playing" || !untracked(notifyTracks)) return;
    if (untracked(() => win.state()?.focused)) return;
    void Notifications.show({ id: "track", title: st.title, body: st.artist || undefined, silent: true });
  });
  Notifications.on("press", bring);

  // nsh.json `singleInstance`: launching the app again shows this one.
  Application.on("secondInstance", bring);

  return null;
}
