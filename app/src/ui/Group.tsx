// Settings' groups: a titled card of rows, each a setting and its control.
import { Text, View, type JSX } from "nsh";

/** A titled group of settings, its rows on one card, hairlines between them. */
export function Group(props: { title: string; description?: string; children: JSX.Element }) {
  return (
    <View class="gap-2">
      <View class="gap-1">
        <Text role="header" class="text-sm font-semibold text-foreground">{props.title}</Text>
        {props.description ? <Text class="text-xs text-muted-foreground">{props.description}</Text> : null}
      </View>
      <View class="overflow-hidden rounded-(--radius-card) border border-border bg-card">{props.children}</View>
    </View>
  );
}

/**
 * A setting's row: its label and description, and its control at the end.
 * Every row but a group's first draws the hairline above it (`divided`).
 */
export function SettingRow(props: { label: string; description?: string; control: JSX.Element; divided?: boolean }) {
  return (
    <View class={`flex-row items-center gap-4 px-4 py-3 ${props.divided ? "border-t border-border" : ""}`}>
      <View class="min-w-0 flex-1 gap-0.5">
        <Text class="text-sm text-foreground">{props.label}</Text>
        {props.description ? <Text class="text-xs text-muted-foreground">{props.description}</Text> : null}
      </View>
      {props.control}
    </View>
  );
}
