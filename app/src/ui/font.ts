// The app's font, shipped with it: Adwaita Sans (SIL OFL 1.1, see
// fonts/LICENSE), one variable file with every weight. nsh 0.10 snaps each
// glyph to a whole pixel on Linux, which leaves uneven word gaps in small
// text with some system fonts (Noto Sans); Adwaita Sans's widths keep it
// even. The theme's `font-sans` names this family.
import family from "./fonts/AdwaitaSans.ttf";

/** The family the theme's `font-sans` uses. */
export const appFont = family;
