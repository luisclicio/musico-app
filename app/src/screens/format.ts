// How times and counts read on screen, in the language shown.
import { t } from "nsh/i18n";

/** `m:ss`. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A length in minutes, or hours and minutes. */
export function total(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? t("format.minutes", { m: minutes }) : t("format.hours", { h: Math.floor(minutes / 60), m: minutes % 60 });
}

/** "1 track", "12 tracks". */
export function count(n: number): string {
  return n === 1 ? t("format.tracksOne", { n }) : t("format.tracksOther", { n });
}

/** The player's error in the language shown: the bridge's own are keys, the decoder's stay as they come. */
export function errorText(error: string): string {
  return error === "musicod stopped" ? t("player.daemonLost") : error;
}

/** Why the core refused a folder, in the language shown; another error as it comes. */
export function folderError(message: string): string {
  let m = message.match(/^(.*): not an absolute path$/);
  if (m) return t("dialogs.notAbsolute", { path: m[1] });
  m = message.match(/^(.*): not a folder$/);
  if (m) return t("dialogs.notFolder", { path: m[1] });
  m = message.match(/^(.*) is already in (.*)$/);
  if (m) return t("dialogs.nested", { path: m[1], other: m[2] });
  return message;
}
