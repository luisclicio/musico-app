// The language the app shows: the system's (the first of the user's
// languages the app has, else English) or one the user picked in the
// settings, kept between launches. The texts are in `locales/`.
import { locale, platform, signal, Storage } from "nsh";
import { availableLocales, setLocale } from "nsh/i18n";
import { Player } from "musico-nshm";

/** `system` follows the user's languages; the others are `locales/` files. */
export type LanguageChoice = "system" | "pt-BR" | "en";

const KEY = "musico.language";

/** The language the user picked. */
export const language = signal<LanguageChoice>("system");

/** Reads the saved choice; the entry awaits it before `mount`, so the first frame is in it. */
export async function loadLanguage() {
  const saved = await Storage.getItem(KEY);
  setLanguage(saved === "pt-BR" || saved === "en" ? saved : "system", false);
}

/**
 * The system's language for `system`: the host's, except in a terminal,
 * whose host does not read the environment's (`LANG`): there the app's
 * language nearest to it (`pt_PT` gets pt-BR), else English.
 */
function systemLocale(): string | null {
  if (platform.idiom !== "terminal") return null;
  const tag = Player.systemLocale();
  if (!tag) return null;
  const have = availableLocales();
  return have.find((l) => l === tag) ?? have.find((l) => l.split("-")[0] === tag.split("-")[0]) ?? "en";
}

export function setLanguage(choice: LanguageChoice, keep = true) {
  language.set(choice);
  setLocale(choice === "system" ? systemLocale() : choice);
  if (keep) void Storage.setItem(KEY, choice);
}

/** `n` with the separators of the language shown, up to `digits` decimals. */
export function number(n: number, digits = 0) {
  return n.toLocaleString(locale(), { maximumFractionDigits: digits });
}
