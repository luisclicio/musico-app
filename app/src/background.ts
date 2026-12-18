// What the app does in the background, kept between launches: whether
// closing the window keeps the music playing (in the tray) and whether a
// new track shows a notification. Read before the window opens.
import { signal, Storage } from "nsh";

const KEY = "musico.background";

/** Closing the window hides it and the music goes on, from the tray. */
export const keepPlaying = signal(true);
/** A track that starts shows a notification while the window is not in front. */
export const notifyTracks = signal(true);

export async function loadBackground() {
  try {
    const saved = await Storage.getItem(KEY);
    if (!saved) return;
    const prefs = JSON.parse(saved);
    if (prefs.keepPlaying === false) keepPlaying.set(false);
    if (prefs.notify === false) notifyTracks.set(false);
  } catch {
    // Unreadable: the defaults.
  }
}

const save = () => void Storage.setItem(KEY, JSON.stringify({ keepPlaying: keepPlaying(), notify: notifyTracks() }));

export function setKeepPlaying(on: boolean) {
  keepPlaying.set(on);
  save();
}

export function setNotifyTracks(on: boolean) {
  notifyTracks.set(on);
  save();
}
