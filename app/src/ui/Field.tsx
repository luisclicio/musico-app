// Text fields: `nsh/base`'s `Input` with the app's field surface.
import { platform, Text, View, type InputRef } from "nsh";
import { Input } from "nsh/base";
import { Icon } from "./Icon";
import { duration, transition } from "./motion";

const pointer = platform.desktop;
const fieldClass = `flex-row items-center gap-2 rounded-(--radius) border border-input bg-field px-3 ${
  pointer ? "min-h-8 py-1" : "min-h-11 py-1"
} focus-within:border-ring`;

/** A search field: a magnifier, the text, and a clear button once there is text. */
export function SearchField(props: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  autoFocus?: boolean;
  ref?: (ref: InputRef) => void;
  class?: string;
}) {
  return (
    <View class={`${fieldClass} ${props.class ?? ""}`} style={transition("border-color", duration.instant)}>
      <Icon name="search" size={16} tone="muted-foreground" />
      <Input
        ref={props.ref}
        value={props.value}
        placeholder={props.placeholder}
        accessibilityLabel={props.placeholder}
        autoFocus={props.autoFocus}
        returnKeyType="search"
        onChange={(e) => props.onChange(e.value)}
        onSubmit={() => props.onSubmit?.()}
        class="flex-1 text-sm text-foreground"
      />
    </View>
  );
}

/** A labelled text field, for dialogs. `error` shows under it. */
export function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  error?: string;
  autoFocus?: boolean;
}) {
  return (
    <View class="gap-1">
      <Text class="text-sm font-medium text-foreground">{props.label}</Text>
      <View class={fieldClass} style={transition("border-color", duration.instant)}>
        <Input
          value={props.value}
          accessibilityLabel={props.label}
          autoFocus={props.autoFocus}
          selectTextOnFocus
          onChange={(e) => props.onChange(e.value)}
          onSubmit={() => props.onSubmit?.()}
          class="flex-1 text-sm text-foreground"
        />
      </View>
      {props.error ? <Text class="text-xs text-destructive">{props.error}</Text> : null}
    </View>
  );
}
