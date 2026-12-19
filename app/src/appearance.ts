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
    light: { primary: "#7c6cf2", "primary-foreground": "#ffffff", brand: "#5241cc", "brand-tint": "color-mix(in srgb, #7c6cf2 16%, transparent)", stage: "#eeedf6", "chart-1": "#7c6cf2" },
    dark: { primary: "#a99bff", "primary-foreground": "#140f33", brand: "#b9aeff", stage: "#1a1a24", "chart-1": "#a99bff" },
  },
  coral: {
    light: { primary: "#f0704f", "primary-foreground": "#ffffff", brand: "#b2401f", "brand-tint": "color-mix(in srgb, #f0704f 16%, transparent)", stage: "#f5ede9", "chart-1": "#f0704f" },
    dark: { primary: "#ff8a6b", "primary-foreground": "#2a0e06", brand: "#ff9e84", stage: "#211a18", "chart-1": "#ff8a6b" },
  },
  aqua: {
    light: { primary: "#22b39a", "primary-foreground": "#ffffff", brand: "#0e7564", "brand-tint": "color-mix(in srgb, #22b39a 16%, transparent)", stage: "#e8f3f0", "chart-1": "#22b39a" },
    dark: { primary: "#5ee0c8", "primary-foreground": "#04201b", brand: "#7ae7d3", stage: "#151f1d", "chart-1": "#5ee0c8" },
  },
  lime: {
    light: { primary: "#b4e04a", "primary-foreground": "#13160c", brand: "#4a840a", "brand-tint": "color-mix(in srgb, #8cc01d 16%, transparent)", stage: "#eef0e6", "chart-1": "#8fc21f" },
    dark: { primary: "#c4ec6a", "primary-foreground": "#13160c", brand: "#c8f26d", stage: "#1b1f17", "chart-1": "#c8f26d" },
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
