// The app's motion tokens (Design Guides, "Define motion tokens once"):
// every duration, easing, distance and scale a component uses comes from here.
import { reduceMotion, type ViewStyle } from "nsh";

type Curve = NonNullable<ViewStyle["transitionTimingFunction"]>;

/** Durations, in milliseconds. */
export const duration = {
  /** A hover wash, a color change. */
  instant: 120,
  /** A press, a control's state. */
  fast: 180,
  /** Moving into place: a selection sliding, an icon swapping, a popup leaving. */
  base: 240,
  /** Reveals: a menu or dialog opening. */
  slow: 360,
  /** Unhurried entrances: a list's wave. */
  slower: 500,
} as const;

export const easing = {
  enter: "ease-out",
  move: "ease-in-out",
  leave: "ease-in",
  /** A press's soft settle. */
  settle: "cubic-bezier(0.22, 1, 0.36, 1)",
} as const satisfies Record<string, Curve>;

/** Distances, in points: a label rising, a popup sliding, items entering. */
export const distance = { small: 4, medium: 8, large: 16 } as const;

/** Scales: a press, an icon button's press, an entrance. */
export const scale = { press: 0.97, pressIcon: 0.95, enter: 0.97 } as const;

/** A `style` easing `properties` (CSS names) over `ms`, or nothing with reduced motion. */
export function transition(properties: string, ms: number = duration.fast, curve: Curve = easing.settle): ViewStyle {
  return reduceMotion() ? {} : { transitionProperty: properties, transitionDuration: ms, transitionTimingFunction: curve };
}

/** A press that sinks a control to `to` (none with reduced motion), for `activeStyle`. */
export function sink(to: number = scale.press): ViewStyle {
  return reduceMotion() ? {} : { transform: [{ scale: to }] };
}
