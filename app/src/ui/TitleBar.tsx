// The window's own title bar (the window hides the system's): a row that
// drags the window, and the app's own window buttons.
import { platform, type JSX } from "nsh";
import { currentWindow } from "nsh/desktop";
import { Button as BaseButton, TitleBar as BaseTitleBar } from "nsh/base";
import { Hint } from "./Hint";
import { Icon, type IconName } from "./Icon";
import { duration, transition } from "./motion";
import { t as tr } from "nsh/i18n";

/** A band of the title bar; `class` gives its background and layout. */
export function WindowBar(props: { class?: string; children?: JSX.Element }) {
  return <BaseTitleBar class={`flex-row items-center ${props.class ?? ""}`}>{props.children}</BaseTitleBar>;
}

const focus = "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2";

/** One window button: the platform carries out its press (`windowControl`). */
function WindowButton(props: { control: "minimize" | "maximize" | "close"; icon: IconName; label: string }) {
  const wash = props.control === "close" ? "hover:bg-destructive-tint active:bg-destructive-tint" : "hover:bg-hover active:bg-accent";
  return (
    <BaseButton
      desktop={{ windowControl: props.control }}
      accessibilityLabel={props.label}
      tooltip={<Hint text={props.label} />}
      class={`size-7 items-center justify-center rounded-(--radius) ${wash} ${focus}`}
      style={transition("background-color", duration.instant)}
    >
      <Icon name={props.icon} size={14} tone={props.control === "close" ? "foreground" : "muted-foreground"} />
    </BaseButton>
  );
}

/** Minimize, maximize (restore when maximized) and close, drawn in the app's style; desktops only. */
export function WindowControls() {
  if (!platform.desktop) return null;
  const win = currentWindow();
  const maximized = () => win.state()?.mode === "maximized";
  return (
    <BaseTitleBar class="flex-row items-center gap-1 pe-2">
      <WindowButton control="minimize" icon="minus" label={tr("window.minimize")} />
      <WindowButton control="maximize" icon={maximized() ? "copy" : "square"} label={maximized() ? tr("window.restore") : tr("window.maximize")} />
      <WindowButton control="close" icon="x" label={tr("window.close")} />
    </BaseTitleBar>
  );
}
