// Menus: `nsh/base`'s `Menu`, `ContextMenu` and `Submenu` on the app's one popup surface.
import { platform, Text, View, type JSX } from "nsh";
import {
  ContextMenu as BaseContextMenu,
  Menu as BaseMenu,
  MenuItem as BaseMenuItem,
  MenuSeparator as BaseSeparator,
  Submenu as BaseSubmenu,
} from "nsh/base";
import { Icon, type IconName } from "./Icon";
import { distance, duration, easing, scale } from "./motion";

const pointer = platform.desktop;

/** The one popup surface: menus, popovers and tooltips share it. */
export const popupSurface = "min-w-48 rounded-(--radius) border border-border bg-popover p-1 shadow-lg";

/** A popup grows out of its trigger, slid a little toward it, and leaves faster. */
export const popIn = { opacity: 0, transform: [{ scale: scale.enter }, { translateY: -distance.small }] };
export const popTiming = { transitionProperty: "opacity, transform", transitionDuration: duration.base, transitionTimingFunction: easing.enter };

export const itemClass = `flex-row items-center gap-2 rounded-(--radius-sm) px-2 ${
  pointer ? "min-h-7" : "min-h-12"
} hover:bg-accent focus:bg-accent active:bg-muted disabled:opacity-50`;

/** A drop-down menu opened by `trigger` (an `IconButton` or a `Button`). */
export function Menu(props: { trigger: JSX.Element; children: JSX.Element; onOpenChange?: (open: boolean) => void }) {
  return (
    <BaseMenu
      trigger={props.trigger}
      offset={4}
      align="end"
      popupClass={popupSurface}
      popupStyle={popTiming}
      popupStartingStyle={popIn}
      popupEndingStyle={{ ...popIn, transitionDuration: duration.fast, transitionTimingFunction: easing.leave }}
      backdropClass="bg-(--scrim)"
      onOpenChange={(e) => props.onOpenChange?.(e.open)}
    >
      {props.children}
    </BaseMenu>
  );
}

/** A menu opened by a secondary click (desktop) or a held finger (touch) on `trigger`. */
export function ContextMenu(props: { trigger: JSX.Element; children: JSX.Element }) {
  return (
    <BaseContextMenu
      trigger={props.trigger}
      popupClass={popupSurface}
      popupStyle={popTiming}
      popupStartingStyle={popIn}
      backdropClass="bg-(--scrim)"
    >
      {props.children}
    </BaseContextMenu>
  );
}

/** One command of a menu; `destructive` ones are red and come last, after a separator. */
export function MenuItem(props: { label: string; icon?: IconName; destructive?: boolean; disabled?: boolean; onSelect: () => void }) {
  return (
    <BaseMenuItem
      onSelect={props.onSelect}
      disabled={props.disabled}
      destructive={props.destructive}
      accessibilityLabel={props.label}
      class={itemClass}
    >
      <View class="w-4 items-center">
        {props.icon ? <Icon name={props.icon} size={14} tone={props.destructive ? "destructive" : "muted-foreground"} /> : null}
      </View>
      <Text class={`flex-1 text-sm ${props.destructive ? "text-destructive" : "text-popover-foreground"}`} style={{ numberOfLines: 1 }}>
        {props.label}
      </Text>
    </BaseMenuItem>
  );
}

/** A group of items under a row of the menu, cascading beside it. */
export function Submenu(props: { label: string; icon?: IconName; children: JSX.Element }) {
  return (
    <BaseSubmenu
      offset={4}
      trigger={
        <View class={itemClass} accessibilityLabel={props.label}>
          <View class="w-4 items-center">{props.icon ? <Icon name={props.icon} size={14} tone="muted-foreground" /> : null}</View>
          <Text class="flex-1 text-sm text-popover-foreground">{props.label}</Text>
          <Icon name="chevron-right" size={14} tone="muted-foreground" />
        </View>
      }
    >
      {props.children}
    </BaseSubmenu>
  );
}

export function MenuSeparator() {
  return <BaseSeparator class="my-1 h-px bg-border" />;
}
