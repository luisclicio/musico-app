// A segmented control: pick one of a few options, side by side.
import { platform, Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { Hint } from "./Hint";
import { Icon, type IconName } from "./Icon";
import { duration, transition } from "./motion";

const focus = "focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1";

/**
 * `options` as segments of one track; the one at `value` is raised. An
 * option with an `icon` shows only it, its label in a tooltip and for
 * screen readers.
 */
export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup axis="horizontal" accessibilityLabel={props.label} class="flex-row gap-0.5 rounded-(--radius) bg-muted p-0.5">
      {props.options.map((o) => (
        <Radio
          checked={props.value === o.value}
          onChange={() => props.onChange(o.value)}
          accessibilityLabel={o.label}
          tooltip={iconOnly(o) ? <Hint text={o.label} /> : undefined}
          class={`min-h-7 items-center justify-center rounded-(--radius-sm) ${iconOnly(o) ? "w-9" : "px-3"} hover:bg-hover checked:bg-raised checked:shadow-sm ${focus}`}
          style={transition("background-color", duration.instant)}
        >
          {iconOnly(o) ? (
            <Icon name={o.icon!} size={16} tone={props.value === o.value ? "foreground" : "muted-foreground"} />
          ) : (
            <Text class={`text-sm ${props.value === o.value ? "font-medium text-foreground" : "text-muted-foreground"}`}>{o.label}</Text>
          )}
        </Radio>
      ))}
    </RadioGroup>
  );
}

/** An option shows only its icon, except in a terminal, whose glyphs may be missing. */
const iconOnly = (o: { icon?: IconName }) => !!o.icon && platform.idiom !== "terminal";
