// Covers, empty states, progress.
import { computed, createMotion, effect, Image, lifecycle, platform, reduceMotion, Text, untracked, View, type JSX } from "nsh";
import { Progress as BaseProgress } from "nsh/base";
import { Icon, type IconName } from "./Icon";
import { duration } from "./motion";

/** Cover sizes, in points: a row's, the player bar's, the now-playing page's. */
export type CoverSize = "row" | "bar" | "hero";
const coverSizes: Record<CoverSize, number> = { row: 32, bar: 48, hero: 280 };

/**
 * A track's cover from its thumbnail `path` (a file), or a music glyph on
 * a muted square when there is none. It fades in once loaded.
 */
export function Cover(props: { path?: string; size: CoverSize | number }) {
  const side = () => (typeof props.size === "number" ? props.size : coverSizes[props.size]);
  const big = () => side() >= coverSizes.hero;
  const radius = () => (big() ? "rounded-(--radius-card)" : "rounded-(--radius-sm)");
  // The image is made again (and fades in again) only when the path changes.
  const path = computed(() => props.path);
  return (
    <View
      class={`items-center justify-center overflow-hidden bg-muted ${radius()}`}
      style={{ width: side(), height: side() }}
      accessibilityElementsHidden
    >
      {path() ? (
        <Image
          src={`file://${path()}`}
          fadeDuration={reduceMotion() ? 0 : duration.base}
          style={{ width: side(), height: side(), objectFit: "cover" }}
        />
      ) : (
        <Icon name="music" size={big() ? 24 : 16} tone="faint" />
      )}
    </View>
  );
}

/** A designed empty state: an icon, what is missing, and what to do about it. */
export function Empty(props: { icon: IconName; title: string; description?: string; action?: JSX.Element }) {
  return (
    <View class="flex-1 items-center justify-center gap-3 p-8">
      <View class="size-12 items-center justify-center rounded-full bg-muted">
        <Icon name={props.icon} size={24} tone="muted-foreground" />
      </View>
      <View class="items-center gap-1">
        <Text class="text-base font-medium text-foreground">{props.title}</Text>
        {props.description ? (
          <Text class="max-w-80 text-center text-sm text-muted-foreground">{props.description}</Text>
        ) : null}
      </View>
      {props.action}
    </View>
  );
}

/** A thin progress bar; `value` from 0 to 1, or indeterminate without one. */
export function Progress(props: { value?: number; label: string }) {
  return (
    <BaseProgress
      value={props.value}
      indeterminate={props.value === undefined}
      accessibilityLabel={props.label}
      trackClass="h-1 overflow-hidden rounded-full bg-track"
      indicatorClass="h-full rounded-full bg-primary"
    />
  );
}

/** Whether layouts are for a pointer (desktop) or a finger. */
export const usesPointer = platform.desktop;

/**
 * Three bars that rise and fall while `active` (the row of the track that
 * plays), and rest low while it is paused.
 *
 * The loop redraws the window at the screen's full rate, so it runs only
 * while the window has the focus: in the background (another window in
 * front, hidden in the tray) the bars rest. With reduced motion they rest.
 */
export function PlayingBars(props: { active: boolean }) {
  const periods = [460, 620, 540];
  const bars = periods.map(() => createMotion({ initial: { scaleY: 0.4 } }));
  const moving = () => props.active && lifecycle() === "active";
  effect(() => {
    const on = moving();
    untracked(() =>
      bars.forEach((m, i) =>
        void m.play(
          on
            ? { keyframes: { scaleY: [0.35, 1] }, duration: periods[i], easing: "easeInOut", iterations: "infinite", direction: "alternate" }
            : { keyframes: { scaleY: [0.4] }, duration: duration.fast, easing: "easeOut" },
        ),
      ),
    );
  });
  return (
    <View class="h-3.5 flex-row items-end gap-0.5" accessibilityElementsHidden>
      {bars.map((m) => (
        <View class="h-full w-[3px] rounded-full bg-brand" style={{ ...m.style, transformOrigin: "bottom" }} />
      ))}
    </View>
  );
}

/** What follows the pointer while a row is dragged: its title on a raised chip. */
export function DragChip(props: { title: string }) {
  return (
    <View class="max-w-60 rounded-(--radius) border border-border bg-popover px-3 py-1.5 shadow-lg">
      <Text class="text-sm font-medium text-popover-foreground" style={{ numberOfLines: 1 }}>
        {props.title}
      </Text>
    </View>
  );
}
