// A glyph that swaps rather than jumps (Design Guides, "Layered feedback").
import { createMotion, effect, untracked, View } from "nsh";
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
