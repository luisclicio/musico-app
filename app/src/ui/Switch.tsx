// A switch for a setting that takes effect at once, on `nsh/base`'s `Switch`.
import { createAnimatedValue, effect, platform, reduceMotion, Text, View } from "nsh";
import { Switch as BaseSwitch } from "nsh/base";
import { transition } from "./motion";

/**
 * Track and knob, in points (the gallery's geometry): 28 × 16 with a
 * pointer, 42 × 24 on touch. The track is the knob plus a 1 pt border and
 * a 1 pt inset on each side, so the knob sits as far from every edge.
 */
const g = platform.desktop ? { width: 28, height: 16, knob: 12 } : { width: 42, height: 24, knob: 20 };
const edge = 2; // border + inset
const travel = g.width - 2 * edge - g.knob;
/** The knob's spring, the gallery's `move`. */
const spring = { stiffness: 504, damping: 38 };

/**
 * A setting's row: its label and description, and the switch at the end.
 * `checked` is the value the app owns; the knob springs across.
 */
export function SwitchRow(props: { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void; divided?: boolean }) {
  const x = createAnimatedValue(props.checked ? travel : 0);
  let shown = props.checked;
  effect(() => {
    const on = props.checked;
    if (on === shown) return;
    shown = on;
    if (reduceMotion()) x.set(on ? travel : 0);
    else x.spring(on ? travel : 0, spring);
  });
  return (
    <View class={`flex-row items-center gap-4 px-4 py-3 ${props.divided ? "border-t border-border" : ""}`}>
      <View class="min-w-0 flex-1 gap-0.5">
        <Text class="text-sm text-foreground">{props.label}</Text>
        {props.description ? <Text class="text-xs text-muted-foreground">{props.description}</Text> : null}
      </View>
      <BaseSwitch
        checked={props.checked}
        accessibilityLabel={props.label}
        onChange={(e) => props.onChange(e.checked)}
        trackClass={`shrink-0 rounded-full border ${props.checked ? "bg-primary border-primary" : "bg-track border-border"} focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2`}
        trackStyle={{ width: g.width, height: g.height, padding: 1, ...transition("background-color, border-color") }}
        thumbClass="rounded-full bg-knob shadow-sm"
        thumbStyle={{ position: "absolute", left: 1, top: 1, width: g.knob, height: g.knob, transform: [{ translateX: x }] }}
      />
    </View>
  );
}
