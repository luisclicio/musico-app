// Sliders: the seek bar and the volume, on `nsh/base`'s `Slider`.
import { platform } from "nsh";
import { Slider as BaseSlider } from "nsh/base";
import { duration, transition } from "./motion";

const pointer = platform.desktop;
const thumb = pointer ? 12 : 20;

/**
 * A horizontal slider from `min` to `max`. `onChange` follows the drag,
 * `onCommit` comes once it ends (a seek). The thumb shows on hover, drag and
 * keyboard focus with a pointer; it is always there on touch.
 */
export function Slider(props: {
  value: number;
  min?: number;
  max: number;
  step?: number;
  label: string;
  disabled?: boolean;
  onChange?: (value: number) => void;
  onCommit?: (value: number) => void;
  class?: string;
}) {
  return (
    <BaseSlider
      value={props.value}
      min={props.min ?? 0}
      max={props.max}
      step={props.step}
      disabled={props.disabled}
      accessibilityLabel={props.label}
      onChange={(e) => props.onChange?.(e.value as number)}
      onChangeEnd={(e) => props.onCommit?.(e.value as number)}
      class={`group ${props.class ?? ""}`}
      trackClass={`${pointer ? "h-4" : "h-8"} justify-center px-[6px] disabled:opacity-50`}
      indicatorClass="h-1 rounded-full bg-track"
      rangeClass="rounded-full bg-foreground group-hover:bg-primary"
      thumbClass={`rounded-full bg-knob border border-border ${
        pointer ? "opacity-0 group-hover:opacity-100 group-data-dragging:opacity-100 group-focus-visible:opacity-100" : ""
      } focus-visible:outline-2 focus-visible:outline-ring`}
      thumbStyle={{ width: thumb, height: thumb, ...transition("opacity", duration.instant) }}
    />
  );
}
