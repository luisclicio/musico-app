// A tooltip's bubble, on the popup surface: a shortcut or what an icon means.
import { Text } from "nsh";
import { Tooltip } from "nsh/base";
import { distance, duration, easing } from "./motion";

/** The `tooltip` of a control: `text` in a small bubble above it, after the pointer rests. */
export function Hint(props: { text: string }) {
  return (
    <Tooltip
      placement="top"
      offset={6}
      class="rounded-(--radius-sm) border border-border bg-popover px-2 py-1 shadow-md"
      style={{ transitionProperty: "opacity, transform", transitionDuration: duration.fast, transitionTimingFunction: easing.enter }}
      startingStyle={{ opacity: 0, transform: [{ translateY: distance.small }] }}
      endingStyle={{ opacity: 0 }}
    >
      <Text class="text-xs text-popover-foreground">{props.text}</Text>
    </Tooltip>
  );
}
