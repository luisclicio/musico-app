// Buttons: the app's press targets, on `nsh/base`'s `Button`.
import { platform, Text, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Hint } from "./Hint";
import { Icon, type IconName, type IconSize } from "./Icon";
import { SwapIcon } from "./Swap";
import { duration, easing, scale, sink, transition } from "./motion";

/**
 * `primary`: the one default commitment of a decision area (Return).
 * `secondary`: a raised neutral, the ordinary visible action.
 * `ghost`: bare until hovered, a quiet toolbar or inline action.
 * `danger`: a destructive commitment.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export type ButtonSize = "sm" | "md" | "lg";

const pointer = platform.desktop || platform.idiom === "terminal";

/** Height, label class, icon size and horizontal padding per size: compact with a pointer, touch sized otherwise. */
const sizes: Record<ButtonSize, { height: number; text: string; icon: IconSize; pad: string }> = pointer
  ? {
      sm: { height: 24, text: "text-xs", icon: 14, pad: "px-2" },
      md: { height: 32, text: "text-sm", icon: 16, pad: "px-3" },
      lg: { height: 40, text: "text-base", icon: 20, pad: "px-4" },
    }
  : {
      sm: { height: 36, text: "text-sm", icon: 16, pad: "px-3" },
      md: { height: 44, text: "text-base", icon: 20, pad: "px-4" },
      lg: { height: 52, text: "text-base", icon: 24, pad: "px-5" },
    };

/** The surface classes of a variant: rest, hover, pressed, selected, focus, disabled. */
const surfaces: Record<ButtonVariant, string> = {
  primary:
    "bg-primary hover:opacity-90 active:opacity-80 selected:opacity-80 disabled:bg-muted",
  secondary:
    "bg-raised border border-border hover:bg-accent active:bg-muted selected:bg-accent disabled:opacity-50",
  ghost: "hover:bg-hover active:bg-accent selected:bg-accent disabled:opacity-50",
  danger:
    "bg-destructive-tint border border-destructive hover:opacity-90 active:opacity-80 disabled:opacity-50",
};

const labels: Record<ButtonVariant, string> = {
  primary: "text-primary-foreground",
  secondary: "text-foreground",
  ghost: "text-foreground",
  danger: "text-destructive",
};

const tones = {
  primary: "primary-foreground",
  secondary: "foreground",
  ghost: "foreground",
  danger: "destructive",
} as const;

const focus = "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

/** What every button takes. */
interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** What it opens is open, or it is the current one of a few. */
  selected?: boolean;
  disabled?: boolean;
  /** Work it started is running: no press, not dimmed. */
  busy?: boolean;
  /** A shortcut or an explanation shown on hover (desktop). */
  tooltip?: string;
  onPress?: () => void;
  testID?: string;
  /** Layout from the caller: a flex, a width, a margin. Never colors or paddings. */
  class?: string;
}

/** A labelled button, with an optional leading icon. */
export function Button(props: Common & { label: string; icon?: IconName }) {
  const size = () => sizes[props.size ?? "md"];
  const variant = () => props.variant ?? "secondary";
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      selected={props.selected}
      busy={props.busy}
      tooltip={props.tooltip ? <Hint text={props.tooltip} /> : undefined}
      testID={props.testID}
      accessibilityLabel={props.label}
      class={`flex-row items-center justify-center gap-2 rounded-(--radius) py-1 ${size().pad} ${surfaces[variant()]} ${focus} ${props.class ?? ""}`}
      style={{ minHeight: size().height, ...transition("background-color, opacity, transform", duration.fast, easing.settle) }}
      activeStyle={sink(scale.press)}
    >
      {props.icon ? <Icon name={props.icon} size={size().icon} tone={props.disabled ? "muted-foreground" : tones[variant()]} /> : null}
      <Text class={`${size().text} font-medium ${props.disabled ? "text-muted-foreground" : labels[variant()]}`} style={{ numberOfLines: 1 }}>
        {props.label}
      </Text>
    </BaseButton>
  );
}

/**
 * A square icon-only button of the control height; `round` makes it a
 * circle (the player's play button). `label` is its accessible name.
 */
export function IconButton(props: Common & { icon: IconName; label: string; round?: boolean; children?: JSX.Element }) {
  const size = () => sizes[props.size ?? "md"];
  const variant = () => props.variant ?? "ghost";
  return (
    <BaseButton
      onPress={props.onPress}
      disabled={props.disabled}
      selected={props.selected}
      busy={props.busy}
      tooltip={<Hint text={props.tooltip ?? props.label} />}
      testID={props.testID}
      accessibilityLabel={props.label}
      class={`items-center justify-center ${props.round ? "rounded-full" : "rounded-(--radius)"} ${surfaces[variant()]} ${focus} ${props.class ?? ""}`}
      style={{ width: size().height, height: size().height, ...transition("background-color, opacity, transform", duration.fast, easing.settle) }}
      activeStyle={sink(scale.pressIcon)}
    >
      {props.children ?? (
        <SwapIcon name={props.icon} size={size().icon} tone={props.selected && variant() === "ghost" ? "brand" : tones[variant()]} />
      )}
    </BaseButton>
  );
}
