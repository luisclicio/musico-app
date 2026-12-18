// A glyph that swaps rather than jumps (Design Guides, "Layered feedback").
import { createMotion, effect, signal, untracked, View } from "nsh";
import { Icon, type IconName, type IconSize } from "./Icon";
import { duration } from "./motion";
import type { Tokens } from "nsh";

/**
 * An icon that, when `name` changes, grows the new glyph in from a quarter
 * of its size while it fades in (`base`). Motions rest with reduced motion.
 */
export function SwapIcon(props: { name: IconName; size?: IconSize; tone?: keyof Tokens }) {
  const motion = createMotion();
  // `name` may be computed from a signal that ticks (the player's state):
  // play only when the glyph itself changes.
  let shown = untracked(() => props.name);
  effect(() => {
    const name = props.name;
    if (name === shown) return;
    shown = name;
    untracked(() =>
      void motion.play({ keyframes: { scale: [0.25, 1], opacity: [0, 1] }, duration: duration.base, easing: "easeOut" }),
    );
  });
  return (
    <View style={motion.style}>
      <Icon name={props.name} size={props.size} tone={props.tone} />
    </View>
  );
}

/** A view whose content cross-fades in each time `key` changes (`base`). */
export function FadeOnChange(props: { when: unknown; children: import("nsh").JSX.Element; class?: string }) {
  const motion = createMotion();
  let shown = untracked(() => props.when);
  effect(() => {
    const when = props.when;
    if (when === shown) return;
    shown = when;
    untracked(() => void motion.play({ keyframes: { opacity: [0, 1] }, duration: duration.base, easing: "easeOut" }));
  });
  return (
    <View class={props.class} style={motion.style}>
      {props.children}
    </View>
  );
}

/** Where a revealed view comes from: the trailing edge (a side panel) or below (a page). */
export type RevealFrom = "end" | "below";

/**
 * A view that comes in while `show` and goes out when it turns false,
 * staying mounted until its exit has played: from the trailing edge it
 * slides in `base` (out `fast`), from below it rises a little as it fades.
 * Reduced motion swaps it in place.
 */
export function Reveal(props: { show: boolean; from: RevealFrom; class?: string; children: import("nsh").JSX.Element }) {
  const offset = props.from === "end" ? { translateX: 32 } : { translateY: 24 };
  const axis = props.from === "end" ? "translateX" : "translateY";
  const away = props.from === "end" ? 32 : 24;
  const mounted = signal(untracked(() => props.show));
  const motion = createMotion({ initial: untracked(() => props.show) ? {} : { opacity: 0, ...offset } });
  let first = true;
  effect(() => {
    const on = props.show;
    untracked(() => {
      if (first) {
        first = false;
        if (!on) return;
      }
      if (on) {
        mounted.set(true);
        void motion.play({ keyframes: { opacity: [0, 1], [axis]: [away, 0] }, duration: duration.base, easing: "easeOut" });
      } else if (mounted()) {
        void motion
          .play({ keyframes: { opacity: [1, 0], [axis]: [0, away] }, duration: duration.fast, easing: "easeIn" })
          .then(() => {
            if (!props.show) mounted.set(false);
          });
      }
    });
  });
  return (
    <>
      {mounted() ? (
        <View class={`${props.from === "end" ? "flex-row self-stretch" : ""} ${props.class ?? ""}`} style={motion.style}>
          {props.children}
        </View>
      ) : null}
    </>
  );
}
