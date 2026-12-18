// Dialogs: `nsh/base`'s `Dialog` with a title, a body and actions.
import { reduceMotion, Text, View, type JSX } from "nsh";
import { Dialog as BaseDialog } from "nsh/base";
import { Button } from "./Button";
import { t as tr } from "nsh/i18n";

/**
 * A focused decision or a short form. `confirm` is the default commitment
 * (Return); `danger` makes it destructive. Escape and Cancel close it.
 * Without `confirm` it only informs: one Close button, and `actions`
 * beside it.
 */
export function Dialog(props: {
  open: boolean;
  title: string;
  description?: string;
  children?: JSX.Element;
  confirm?: string;
  danger?: boolean;
  confirmDisabled?: boolean;
  onConfirm?: () => void;
  /** Leading actions, for a dialog without `confirm`. */
  actions?: JSX.Element;
  /** A wider dialog, for content that needs it. */
  wide?: boolean;
  onClose: () => void;
}) {
  return (
    <BaseDialog
      open={props.open}
      animation={reduceMotion() ? "none" : "fade"}
      accessibilityLabel={props.title}
      role={props.danger ? "alertdialog" : "dialog"}
      onOpenChange={(e) => {
        if (!e.open) props.onClose();
      }}
      backdropClass="bg-(--scrim)"
      class={`m-auto ${props.wide ? "w-[30rem]" : "w-96"} max-w-full gap-4 rounded-(--radius-card) border border-border bg-popover p-5 shadow-xl`}
    >
      <View class="gap-1">
        <Text class="text-base font-semibold text-popover-foreground">{props.title}</Text>
        {props.description ? <Text class="text-sm text-muted-foreground">{props.description}</Text> : null}
      </View>
      {props.children}
      {props.confirm ? (
        <View class="flex-row justify-end gap-2">
          <Button label={tr("common.cancel")} variant="secondary" onPress={props.onClose} />
          <Button
            label={props.confirm}
            variant={props.danger ? "danger" : "primary"}
            disabled={props.confirmDisabled}
            onPress={() => props.onConfirm?.()}
          />
        </View>
      ) : (
        <View class="flex-row items-center gap-2">
          {props.actions}
          <View class="flex-1" />
          <Button label={tr("common.close")} variant="primary" onPress={props.onClose} />
        </View>
      )}
    </BaseDialog>
  );
}
