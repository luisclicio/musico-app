// Rows and navigation items: one press target per row, its states from tokens.
import { platform, Text, View, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Hint } from "./Hint";
import { Icon, type IconName } from "./Icon";
import { duration, transition } from "./motion";

const pointer = platform.desktop;
const focus = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

/**
 * A sidebar destination: icon, label and an optional count. `selected`
 * marks the current one with a fill and a stronger label.
 */
export function NavItem(props: {
  label: string;
  icon: IconName;
  count?: number;
  selected?: boolean;
  /** Icon only (a narrow window): the label becomes the tooltip. */
  compact?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      accessibilityLabel={props.label}
      role="tab"
      testID={props.testID}
      tooltip={props.compact ? <Hint text={props.label} /> : undefined}
      class={`group flex-row items-center gap-3 rounded-(--radius) ${props.compact ? "justify-center" : "px-3"} ${pointer ? "min-h-8" : "min-h-12"} py-1 hover:bg-hover active:bg-accent selected:bg-sidebar-accent ${focus}`}
      style={transition("background-color", duration.instant)}
    >
      <Icon name={props.icon} size={16} tone={props.selected ? "brand" : "muted-foreground"} />
      {props.compact ? null : (
      <Text
        class={`flex-1 text-sm ${props.selected ? "font-medium text-sidebar-foreground" : "text-muted-foreground"}`}
        style={{ numberOfLines: 1 }}
      >
        {props.label}
      </Text>
      )}
      {props.count !== undefined && !props.compact ? <Text class="text-xs tabular-nums text-faint">{String(props.count)}</Text> : null}
    </BaseButton>
  );
}

/**
 * A row of a list: a leading slot, a title and a subtitle, trailing slots.
 * Pressing it is its main action; `selected` is the current item (the
 * playing track). Hover and press wash the whole row; rows never scale.
 */
export function ListRow(props: {
  title: string;
  subtitle?: string;
  leading?: JSX.Element;
  trailing?: JSX.Element;
  selected?: boolean;
  onPress: () => void;
  label?: string;
  testID?: string;
}) {
  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      accessibilityLabel={props.label ?? props.title}
      testID={props.testID}
      class={`flex-row items-center gap-3 rounded-(--radius) px-3 ${pointer ? "min-h-12" : "min-h-14"} py-1 hover:bg-hover active:bg-accent selected:bg-brand-tint ${focus}`}
      style={transition("background-color", duration.instant)}
    >
      {props.leading}
      <View class="min-w-0 flex-1 gap-0.5">
        <Text class={`text-sm ${props.selected ? "font-medium text-brand" : "text-foreground"}`} style={{ numberOfLines: 1 }}>
          {props.title}
        </Text>
        {props.subtitle ? (
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
            {props.subtitle}
          </Text>
        ) : null}
      </View>
      {props.trailing}
    </BaseButton>
  );
}

/** A section's title above a group of rows or items. */
export function SectionTitle(props: { label: string; trailing?: JSX.Element }) {
  return (
    <View class="flex-row items-center justify-between px-3 pt-4 pb-1">
      <Text class="text-xs font-medium text-faint">{props.label}</Text>
      {props.trailing}
    </View>
  );
}

/** A hairline between regions; its owner draws it once. */
export function Separator(props: { vertical?: boolean }) {
  return <View class={props.vertical ? "w-px self-stretch bg-line" : "h-px self-stretch bg-line"} />;
}

/** A tag for a short state or a count. */
export function Badge(props: { label: string }) {
  return (
    <View class="rounded-(--radius-sm) bg-muted px-1.5 py-0.5">
      <Text class="text-xs tabular-nums text-muted-foreground">{props.label}</Text>
    </View>
  );
}

/** Kept for a leading icon slot of fixed width, so labels stay on one spine. */
export function IconSlot(props: { name: IconName; tone?: "muted-foreground" | "brand" }) {
  return (
    <View class="w-4 items-center">
      <Icon name={props.name} size={16} tone={props.tone ?? "muted-foreground"} />
    </View>
  );
}
