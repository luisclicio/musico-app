// The language the app shows: the system's (the first of the user's
// languages the app has, else English) or one the user picked in the
// settings, kept between launches. The texts are in `locales/`.
import { locale, signal, Storage } from "nsh";
import { setLocale } from "nsh/i18n";

/** `system` follows the user's languages; the others are `locales/` files. */
export type LanguageChoice = "system" | "pt-BR" | "en";

const KEY = "musico.language";

/** The language the user picked. */
export const language = signal<LanguageChoice>("system");

/** Reads the saved choice; the entry awaits it before `mount`, so the first frame is in it. */
export async function loadLanguage() {
  const saved = await Storage.getItem(KEY);
  if (saved === "pt-BR" || saved === "en") setLanguage(saved, false);
}

export function setLanguage(choice: LanguageChoice, keep = true) {
  language.set(choice);
  setLocale(choice === "system" ? null : choice);
  if (keep) void Storage.setItem(KEY, choice);
}

/** `n` with the separators of the language shown, up to `digits` decimals. */
export function number(n: number, digits = 0) {
  return n.toLocaleString(locale(), { maximumFractionDigits: digits });
}
