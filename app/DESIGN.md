# Musico design

The look comes from the mockups in `.ui-studio/` and the Native Shell gallery style they follow. The rules come from the
nsh Design Guides (`.claude/skills/nsh-design-guides`).

## Standards

- **Targets:** Linux desktop (GTK4) first, then the TUI (`platform.idiom === "terminal"`). Phones come later, so every
  layout must hold down to 360 pt wide.
- **Theme:** `theme.json`, which `nsh.json` `"theme"` points at. It holds the gallery's tokens, dark by default and
  following the system. The brand is blue by default (`primary` / `brand`; `src/appearance.ts` swaps in the primary picked in the settings). `player` is the player bar's surface. Screens use token
  classes only, never hex values.
- **Type:** the system UI font, in these sizes:
  - `text-xs`: metadata and counts, with `tabular-nums` for times;
  - `text-sm`: rows, controls and body text;
  - `text-base`: dialog titles and empty states;
  - `text-xl`: page titles.
  - Weights are regular, medium (labels) and semibold (titles).
- **Spacing:** the Tailwind scale (2, 4, 8, 12, 16, 24 and 32 pt).
  - Rows have `gap-3` inside and `px-3` padding.
  - Regions are padded `p-4` to `p-6`.
  - Sections are `gap-6` apart.
- **Radius:**
  - `--radius-card` (12): the largest surfaces, such as dialogs and the hero cover.
  - `--radius` (7): controls, rows and popups.
  - `--radius-sm` (4): covers in rows, badges and menu rows.
  - `rounded-full`: only the play button and the slider thumb.
- **Sizes with a pointer:** buttons are 24, 32 or 40 pt; rows 48 pt; navigation items 32 pt. Touch screens get 44 to
  56 pt. All of it lives in `src/ui/`.
- **Icons:** Lucide, through `ui/Icon`, at 14, 16, 20 or 24 pt and tinted from tokens. Filled variants mark a state
  (favorite, the play button).
- **The `ui` layer:** `src/ui/`. Screens import only from there. `src/Gallery.tsx` shows every component in every
  variant (`nsh run src/Gallery.tsx`).

## Small windows (`.ui-studio` `compact`, `narrow`, `tiny`)

No control leaves the screen without a path to it.
- From 1100 pt: the full sidebar and player bar.
- 820 to 1100 pt: the icon rail; the bar keeps every control, its seek and volume shorter.
- Under 820 pt: the bar is a thin progress line over the track (it opens Tocando agora), heart, previous, play, next, queue and expand. Seek, volume, shuffle and repeat are on the now-playing page. The queue opens over everything, from the end, over a scrim that closes it (so does Escape).
- Under 520 pt: the bar keeps the track, play, next and expand; rows drop the heart and the length (in ⋯ and the details).

## Motion tokens (`src/ui/motion.ts`)

| Token | Value | Used for |
|---|---|---|
| `instant` | 120 ms | hover washes, border colors |
| `fast` | 180 ms | presses, a popup leaving |
| `base` | 240 ms | glyph swaps, a selection moving, a menu opening, a cover fading in |
| `slow` | 360 ms | dialogs |
| `slower` | 500 ms | a list's entrance wave |
| easings | | ease-out to enter, ease-in-out to move, ease-in to leave, `cubic-bezier(0.22, 1, 0.36, 1)` to settle a press |
| distances | 4 / 8 / 16 pt | |
| scales | 0.97 for a press, 0.95 for an icon press, 0.97 for an entrance | |

## Motion inventories

### Library window (sidebar, track list, player bar)

| Change | Motion | Reduced motion |
|---|---|---|
| Button, icon button and row: hover | A `hover` wash, `instant`, ease-out | instant |
| Button and icon button: press | Scale 0.97 (icon buttons 0.95), `fast`, settle; the wash deepens | the wash only |
| Row: press | The background deepens to `accent`; rows never scale | same |
| Play ↔ pause | Glyph swap: the old icon shrinks and fades, the new one grows in, `base` | instant |
| Shuffle and repeat toggled | The icon tints `brand` and takes the selected fill, `instant`; repeat ↔ repeat-one swaps its glyph, `base` | instant |
| Switch toggled (Settings) | The knob springs across (stiffness 504, damping 38) and the track fills `primary`, `fast`; with reduced motion it changes in place | instant |
| Window button hovered (own title bar) | A `hover` wash, `destructive-tint` on close, `instant` | instant |
| Row of the playing track | Three bars rise and fall (`scaleY` 0.35 ↔ 1, 460–620 ms, alternate, infinite); paused they rest low, `fast` | rest |
| Cover accent changes | `setTheme` swaps `primary`, `brand`, `brand-tint` and `stage` at once, with the bar's cover fade (`base`) | instant |
| Queue panel opens / closes | Slides in from the trailing edge with a fade (`Reveal`, 32 pt, `base`, ease-out); out `fast`, ease-in, then unmounts | instant |
| Favorite toggled | The heart swaps outline ↔ filled, `base` | instant |
| Current section in the sidebar | The selected fill moves to the new item; each item's fill fades, `instant` | instant |
| Section changes (all, favorites, a playlist, a folder) | The list cross-fades, `base` | instant |
| Rows arrive on entering a section | No wave: lists hold up to thousands of rows and the cross-fade already marks the change | — |
| Playing track changes while its row is off screen | The list scrolls to center the row (`scrollToIndex`, animated); a visible row stays put | jumps |
| Playing track changes | The new row's selected fill fades in, `instant`; the player bar's title and cover cross-fade, `base` | instant |
| Track menu and playlist menu open | Grow from the trigger at 0.97 and slide 4 pt, `base`, ease-out; leave in `fast`, ease-in | appear and leave at once |
| Submenu "Adicionar à playlist" | Cascades beside its row, the same as a menu | at once |
| Dialogs (new or rename playlist, add folder, remove folder) | The scrim and the dialog fade, `slow` | at once |
| Scan in progress | The sidebar footer's progress bar follows `done / total`; an indeterminate bar while counting | the bar jumps |
| Search results | The list updates in place with no animation, because a value that changes on every keystroke must not move | — |
| Playback position | The seek bar follows the position with no easing, because it updates several times a second | — |
| Seek and volume drag | The thumb follows the pointer 1:1; with a pointer it fades in on hover, `instant` | the thumb shows at once |
| Window narrows below `md` | The sidebar collapses to icons; `LayoutAnimation` only when the user resizes | jumps |
| Empty and first-run states | Fade in with the list, `base` | instant |

### Now playing (`src/screens/NowPlaying.tsx`)

| Change | Motion | Reduced motion |
|---|---|---|
| Page opens / closes (Tocando agora, Esc, chevron) | Rises 24 pt over the library as it fades in (`Reveal`, `base`, ease-out); sinks and fades out `fast`. The library stays mounted underneath, its scroll kept | instant |
| Track changes | The large cover cross-fades (`FadeOnChange`, `base`) | instant |
| Play ↔ pause, shuffle, repeat | As in the player bar (`SwapIcon`, `base`) | instant |
| Window narrower than 900 pt | "A seguir" drops; the cover column centers | instant |

### Components gallery (`src/Gallery.tsx`)

It has the same rows as above for each control. It has no screen-level motion of its own.

## Terminal (src/tui)

Nothing moves in a terminal: popups, the help and the now-playing page appear and leave in one frame, and the queue column shows or hides at once. The selection and the playing row are colors and bold, the played part of the position a line of `━` in the accent.

Under 100 columns one pane fills the width: the list, the sections on Tab (every playlist and Configurações), the queue on q. In the settings Tab, Enter and the arrows reach their controls (the rows are `focusable={false}`) and Escape goes back to the sections. A line over the player shows a scan's progress or an error; with no folder the list says to press o.
