// Covers, empty states, progress.
import { Image, platform, reduceMotion, Text, View, type JSX } from "nsh";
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
export function Cover(props: { path?: string; size: CoverSize }) {
  const side = () => coverSizes[props.size];
  const radius = () => (props.size === "hero" ? "rounded-(--radius-card)" : "rounded-(--radius-sm)");
  return (
    <View
      class={`items-center justify-center overflow-hidden bg-muted ${radius()}`}
      style={{ width: side(), height: side() }}
      accessibilityElementsHidden
    >
      {props.path ? (
        <Image
          src={`file://${props.path}`}
          fadeDuration={reduceMotion() ? 0 : duration.base}
          style={{ width: side(), height: side(), objectFit: "cover" }}
        />
      ) : (
        <Icon name="music" size={props.size === "hero" ? 24 : 16} tone="faint" />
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
