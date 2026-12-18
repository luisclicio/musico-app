// Whether the window draws its own title bar or keeps the system's, kept
// between launches. Read before the window opens, so it opens as it was.
import { signal, Storage } from "nsh";
import type { TitleBarOptions } from "nsh/desktop";

export type TitleBarMode = "app" | "system";

const KEY = "musico.window";

/** The title bar in use: the app's own (default) or the system's. */
export const titleBarMode = signal<TitleBarMode>("app");

/**
 * Reads the saved mode. The entry awaits it before `mount`, so the window
 * opens with the right title bar instead of switching once it is read.
 */
export async function loadTitleBarMode() {
  try {
    const saved = await Storage.getItem(KEY);
    if (saved && JSON.parse(saved).titleBar === "system") titleBarMode.set("system");
  } catch {
    // Unreadable: the default.
  }
}

export function setTitleBarMode(mode: TitleBarMode) {
  titleBarMode.set(mode);
  void Storage.setItem(KEY, JSON.stringify({ titleBar: mode }));
}

/** `<Window>`'s `titleBar` for the mode in use. */
export const titleBarOptions = (): TitleBarOptions =>
  titleBarMode() === "app" ? { style: "hidden", controls: "app" } : { style: "default" };

/** The app draws the title bar. */
export const ownTitleBar = () => titleBarMode() === "app";
