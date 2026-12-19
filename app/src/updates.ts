// App updates through nsh's updater: the source is `nsh.json`'s `"updater"`
// (GitHub Releases, a signed `latest.json`). The installed folder is replaced
// whole (window, terminal and musicod), then the app restarts or, if asked,
// takes the update when it quits. Checks run at startup and once a day, unless
// turned off; a development run never finds one.
import { appInfo, locale, signal, Storage } from "nsh";
import { checkForUpdate, downloadUpdate, installAndRestart, installOnQuit, type AppUpdate } from "nsh/updater";

const KEY = "musico.updates";
const DAY = 24 * 60 * 60 * 1000;

export type UpdateState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "current" }
  | { kind: "available"; update: AppUpdate }
  | { kind: "downloading"; update: AppUpdate; share: number }
  | { kind: "ready"; update: AppUpdate }
  | { kind: "waiting"; update: AppUpdate }
  | { kind: "error"; message: string };

/** Where the update stands, for the settings. */
export const update = signal<UpdateState>({ kind: "idle" });
/** Whether Musico looks for updates by itself. */
export const autoCheck = signal(true);
/** The version that runs. */
export const version = appInfo().version ?? "";

let lastCheck = 0;
let timer: ReturnType<typeof setInterval> | undefined;

function save() {
  void Storage.setItem(KEY, JSON.stringify({ autoCheck: autoCheck(), lastCheck }));
}

/** Reads the preference, then checks now (if a day has passed) and daily. */
export async function startUpdates() {
  const saved = await Storage.getItem(KEY);
  const prefs = saved ? JSON.parse(saved) : {};
  if (prefs.autoCheck === false) autoCheck.set(false);
  // Whole milliseconds: never a fraction (JSON.parse reads decimals by locale).
  if (Number.isInteger(prefs.lastCheck)) lastCheck = prefs.lastCheck;
  schedule();
}

function schedule() {
  if (timer) clearInterval(timer);
  timer = undefined;
  if (!autoCheck()) return;
  const due = () => {
    if (Date.now() - lastCheck >= DAY) void check(true);
  };
  setTimeout(due, 5000);
  timer = setInterval(due, 60 * 60 * 1000);
}

export function setAutoCheck(on: boolean) {
  autoCheck.set(on);
  save();
  schedule();
}

/** Asks for a newer version. `quiet`: a failure leaves no error behind. */
export async function check(quiet = false) {
  const now = update().kind;
  if (now === "checking" || now === "downloading" || now === "ready" || now === "waiting") return;
  update.set({ kind: "checking" });
  try {
    const found = await checkForUpdate({ locale: locale() });
    lastCheck = Date.now();
    save();
    update.set(found ? { kind: "available", update: found } : { kind: "current" });
  } catch (error) {
    update.set(quiet ? { kind: "idle" } : { kind: "error", message: String((error as Error)?.message ?? error) });
  }
}

/** Downloads the update found, then waits for `restart` or `onQuit`. */
export async function download() {
  const state = update();
  if (state.kind !== "available") return;
  const found = state.update;
  update.set({ kind: "downloading", update: found, share: 0 });
  try {
    await downloadUpdate((p) => {
      update.set({ kind: "downloading", update: found, share: p.total ? p.received / p.total : 0 });
    });
    update.set({ kind: "ready", update: found });
  } catch (error) {
    update.set({ kind: "error", message: String((error as Error)?.message ?? error) });
  }
}

/** Installs the downloaded update and restarts. `beforeRestart` lets an idle musicod go. */
export async function restart(beforeRestart: () => void) {
  const state = update();
  if (state.kind !== "ready" && state.kind !== "waiting") return;
  try {
    beforeRestart();
    await installAndRestart();
  } catch (error) {
    update.set({ kind: "error", message: String((error as Error)?.message ?? error) });
  }
}

/** Installs the downloaded update when the app quits. */
export async function onQuit() {
  const state = update();
  if (state.kind !== "ready") return;
  try {
    await installOnQuit();
    update.set({ kind: "waiting", update: state.update });
  } catch (error) {
    update.set({ kind: "error", message: String((error as Error)?.message ?? error) });
  }
}
