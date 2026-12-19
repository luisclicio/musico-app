// The app's appearance: the color scheme the user picked, and the accent
// taken from the cover that plays, both kept between launches.
import { setColorScheme, setTheme, signal, Storage, type Theme } from "nsh";
import base from "../theme.json";

export type SchemeChoice = "system" | "dark" | "light";

const KEY = "musico.appearance";

/** The color scheme the user picked (the system's by default). */
export const scheme = signal<SchemeChoice>("system");
/** The controls take the color of the cover that plays. */
export const coverAccent = signal(true);
/** The blurred cover behind the now-playing page and the player bar. */
export const coverBackdrop = signal(true);

void Storage.getItem(KEY).then((saved) => {
  const prefs = saved ? JSON.parse(saved) : {};
  if (prefs.scheme === "dark" || prefs.scheme === "light") {
    scheme.set(prefs.scheme);
    setColorScheme(prefs.scheme);
  }
  if (prefs.coverAccent === false) coverAccent.set(false);
  if (prefs.coverBackdrop === false) coverBackdrop.set(false);
});

function save() {
  void Storage.setItem(KEY, JSON.stringify({ scheme: scheme(), coverAccent: coverAccent(), coverBackdrop: coverBackdrop() }));
}

export function setScheme(choice: SchemeChoice) {
  scheme.set(choice);
  setColorScheme(choice);
  save();
}

export function setCoverAccent(on: boolean) {
  coverAccent.set(on);
  if (!on) showAccent(null);
  save();
}

export function setCoverBackdrop(on: boolean) {
  coverBackdrop.set(on);
  save();
}

/** `hsl()` as `#rrggbb`: the theme reads hex everywhere. */
function hex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

let shown: string | null = null;

/**
 * Makes the accent the cover's (`hue` in degrees, `saturation` 0 to 1), or
 * the app's own with `null`. Saturation and lightness are held to a band
 * where the dark label on `primary` and `brand` text on the background keep
 * their contrast in both schemes.
 */
export function showAccent(accent: { hue: number; saturation: number } | null) {
  const key = accent ? `${Math.round(accent.hue)}:${accent.saturation.toFixed(2)}` : null;
  if (key === shown) return;
  shown = key;
  if (!accent) {
    setTheme(null);
    return;
  }
  const s = Math.min(0.8, Math.max(0.45, accent.saturation));
  const h = accent.hue;
  const theme = JSON.parse(JSON.stringify(base)) as Theme;
  Object.assign(theme.cssVars.light!, {
    primary: hex(h, s, 0.6),
    brand: hex(h, s, 0.32),
    "brand-tint": `color-mix(in srgb, ${hex(h, s, 0.5)} 16%, transparent)`,
    stage: hex(h, s * 0.5, 0.92),
  });
  Object.assign(theme.cssVars.dark!, {
    primary: hex(h, s, 0.68),
    brand: hex(h, s, 0.72),
    "brand-tint": "color-mix(in srgb, var(--brand) 14%, transparent)",
    stage: hex(h, s * 0.45, 0.13),
  });
  setTheme(theme);
}
