// The app's appearance: the color scheme the user picked, and the accent
// taken from the cover that plays, both kept between launches.
import { setColorScheme, setTheme, signal, Storage, type Theme } from "nsh";
import base from "../theme.json";

export type SchemeChoice = "system" | "dark" | "light";
/** The app's own primary colour, when no cover lends one. */
export type PrimaryChoice = "lime" | "violet" | "coral" | "aqua" | "blue";
export const primaries: PrimaryChoice[] = ["blue", "lime", "violet", "coral", "aqua"];

type Vars = Record<string, string>;
/** Each primary in both schemes (the blue is `theme.json`'s own). */
const palettes: Record<Exclude<PrimaryChoice, "blue">, { light: Vars; dark: Vars }> = {
  violet: {
    light: { primary: "#4f40bf", "primary-foreground": "#ffffff", brand: "#392e8a", "brand-tint": "color-mix(in srgb, #4f40bf 16%, transparent)", stage: "#edecf4", "chart-1": "#4f40bf" },
    dark: { primary: "#796cda", "primary-foreground": "#100d26", brand: "#9e95e4", stage: "#1a1924", "chart-1": "#796cda" },
  },
  coral: {
    light: { primary: "#bf5a40", "primary-foreground": "#ffffff", brand: "#8a412e", "brand-tint": "color-mix(in srgb, #bf5a40 16%, transparent)", stage: "#f4edec", "chart-1": "#bf5a40" },
    dark: { primary: "#da836c", "primary-foreground": "#26120d", brand: "#e4a595", stage: "#241b19", "chart-1": "#da836c" },
  },
  aqua: {
    light: { primary: "#40bfa9", "primary-foreground": "#0d2622", brand: "#2e8a7a", "brand-tint": "color-mix(in srgb, #40bfa9 16%, transparent)", stage: "#ecf4f2", "chart-1": "#40bfa9" },
    dark: { primary: "#6cdac7", "primary-foreground": "#0d2622", brand: "#95e4d7", stage: "#192422", "chart-1": "#6cdac7" },
  },
  lime: {
    light: { primary: "#9abf40", "primary-foreground": "#1f260d", brand: "#6f8a2e", "brand-tint": "color-mix(in srgb, #9abf40 16%, transparent)", stage: "#f1f4ec", "chart-1": "#9abf40" },
    dark: { primary: "#bada6c", "primary-foreground": "#1f260d", brand: "#cde495", stage: "#212419", "chart-1": "#bada6c" },
  },
};

const KEY = "musico.appearance";

/** The color scheme the user picked (the system's by default). */
export const scheme = signal<SchemeChoice>("system");
/** The controls take the color of the cover that plays. */
export const coverAccent = signal(true);
/** The primary colour picked (the blue by default). */
export const primary = signal<PrimaryChoice>("blue");
/** The blurred cover behind the now-playing page and the player bar. */
export const coverBackdrop = signal(true);

void Storage.getItem(KEY).then((saved) => {
  const prefs = saved ? JSON.parse(saved) : {};
  if (prefs.scheme === "dark" || prefs.scheme === "light") {
    scheme.set(prefs.scheme);
    setColorScheme(prefs.scheme);
  }
  if (prefs.coverAccent === false) coverAccent.set(false);
  if (primaries.includes(prefs.primary)) {
    primary.set(prefs.primary);
    if (shown === null) setTheme(own());
  }
  if (prefs.coverBackdrop === false) coverBackdrop.set(false);
});

function save() {
  void Storage.setItem(KEY, JSON.stringify({ scheme: scheme(), primary: primary(), coverAccent: coverAccent(), coverBackdrop: coverBackdrop() }));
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

export function setPrimary(choice: PrimaryChoice) {
  primary.set(choice);
  // A cover's accent stays on top; the app's own colour shows without one.
  if (shown === null) setTheme(own());
  save();
}

/** The theme with the primary picked: `theme.json`'s for the blue. */
function own(): Theme | null {
  const choice = primary();
  return choice === "blue" ? null : withPrimary(choice);
}

function withPrimary(choice: PrimaryChoice): Theme {
  const theme = JSON.parse(JSON.stringify(base)) as Theme;
  if (choice !== "blue") {
    Object.assign(theme.cssVars.light!, palettes[choice].light);
    Object.assign(theme.cssVars.dark!, palettes[choice].dark);
  }
  return theme;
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
    setTheme(own());
    return;
  }
  const s = Math.min(0.8, Math.max(0.45, accent.saturation));
  const h = accent.hue;
  const theme = withPrimary("blue");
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
