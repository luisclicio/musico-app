// The app's font, shipped with it: Figtree (SIL OFL 1.1, see fonts/LICENSE),
// one variable file with every weight. Shipping it keeps the text the same on
// every system, and nsh 0.10 snaps each glyph to a whole pixel on Linux,
// which leaves uneven word gaps in small text with some fonts (Noto Sans,
// Manrope, Plus Jakarta Sans); Figtree's widths keep them even. The theme's
// `font-sans` names this family.
import family from "./fonts/Figtree.ttf";

/** The family the theme's `font-sans` uses. */
export const appFont = family;
