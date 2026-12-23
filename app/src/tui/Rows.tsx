// A list the keyboard moves through in the terminal: one row selected,
// kept in sight as the selection moves. The selection is the app's (not
// the terminal's focus), so each pane keeps its own while another has the
// keys.
import { effect, List, untracked, View, type JSX, type ListRef } from "nsh";

export function Rows<T>(props: {
  items: T[];
  selected: number;
  /** This pane has the keys: its selection shows strong. */
  active: boolean;
  keyOf: (item: T, index: number) => string;
  onPress: (index: number) => void;
  children: (item: () => T, index: () => number, selected: () => boolean) => JSX.Element;
  label: string;
}) {
  let list: ListRef | undefined;
  let first = 0;
  let last = -1;
  // Keep the selected row in sight, scrolling as little as it takes.
  const reveal = (index: number) => {
    if (!list || last < 0 || index < 0 || index >= props.items.length) return;
    if (index < first) list.scrollToIndex({ index, animated: false, viewPosition: 0 });
    else if (index > last) list.scrollToIndex({ index, animated: false, viewPosition: 1 });
  };
  effect(() => {
    const index = props.selected;
    untracked(() => reveal(index));
  });
  return (
    <List
      ref={list}
      accessibilityLabel={props.label}
      each={props.items}
      keyExtractor={props.keyOf}
      estimatedItemSize={16}
      class="min-h-0 flex-1"
      onViewableItemsChange={(info) => {
        const fresh = last < 0;
        const shown = info.viewableItems.map((v) => v.index);
        first = shown.length ? Math.min(...shown) : 0;
        last = shown.length ? Math.max(...shown) : -1;
        // Rows just shown: the selection may already be past them.
        if (fresh) untracked(() => reveal(props.selected));
      }}
    >
      {(item, index) => {
        const on = () => props.selected === index();
        return (
          <View
            class={`flex-row ${on() ? (props.active ? "bg-primary" : "bg-muted") : ""}`}
            onPress={() => props.onPress(index())}
            // The app's keys move the selection; Tab skips the rows for the controls (the settings).
            focusable={false}
          >
            {props.children(item, index, on)}
          </View>
        );
      }}
    </List>
  );
}

/** Text tones for a row: on the strong selection, its text reads on the accent. */
export function tone(selected: boolean, active: boolean, normal: string) {
  return selected && active ? "text-primary-foreground" : normal;
}
