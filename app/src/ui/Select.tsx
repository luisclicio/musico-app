// One choice from a list (`nsh/base`'s `Select`) on the menus' popup surface:
// the trigger reads like a secondary button with the chosen title and a
// chevron; the rows are the menus' rows, a check on the chosen one.
import { platform, Text, View } from "nsh";
import { Select as BaseSelect } from "nsh/base";
import { Icon } from "./Icon";
import { itemClass, popIn, popTiming, popupSurface } from "./Menu";

const pointer = platform.desktop;

export function Select<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const chosen = () => props.options.find((o) => o.value === props.value)?.label ?? "";
  return (
    <BaseSelect
      items={props.options.map((o) => ({ value: o.value, title: o.label }))}
      value={props.value}
      accessibilityLabel={props.label}
      offset={4}
      popupClass={popupSurface}
      popupStyle={popTiming}
      popupStartingStyle={popIn}
      itemClass={itemClass}
      renderItem={(item) => (
        <View class="flex-1 flex-row items-center gap-2">
          <View class="w-4 items-center">
            {item.value === props.value ? <Icon name="check" size={14} tone="foreground" /> : null}
          </View>
          <Text class="flex-1 text-sm text-popover-foreground" style={{ numberOfLines: 1 }}>
            {item.title}
          </Text>
        </View>
      )}
      onChange={(e) => e.value !== null && props.onChange(e.value as T)}
      trigger={
        <View
          class={`min-w-40 flex-row items-center gap-2 rounded-(--radius) border border-border bg-card px-3 ${
            pointer ? "h-8" : "h-11"
          } hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring`}
        >
          <Text class="flex-1 text-sm text-foreground" style={{ numberOfLines: 1 }}>
            {chosen()}
          </Text>
          <Icon name="chevron-down" size={14} tone="muted-foreground" />
        </View>
      }
    />
  );
}
