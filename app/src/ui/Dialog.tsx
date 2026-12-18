// Dialogs: `nsh/base`'s `Dialog` with a title, a body and actions.
import { reduceMotion, Text, View, type JSX } from "nsh";
import { Dialog as BaseDialog } from "nsh/base";
import { Button } from "./Button";

/**
 * A focused decision or a short form. `confirm` is the default commitment
 * (Return); `danger` makes it destructive. Escape and Cancel close it.
 */
export function Dialog(props: {
  open: boolean;
  title: string;
  description?: string;
  children?: JSX.Element;
  confirm: string;
  danger?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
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
      class="m-auto w-96 max-w-full gap-4 rounded-(--radius-card) border border-border bg-popover p-5 shadow-xl"
    >
      <View class="gap-1">
        <Text class="text-base font-semibold text-popover-foreground">{props.title}</Text>
        {props.description ? <Text class="text-sm text-muted-foreground">{props.description}</Text> : null}
      </View>
      {props.children}
      <View class="flex-row justify-end gap-2">
        <Button label="Cancelar" variant="secondary" onPress={props.onClose} />
        <Button
          label={props.confirm}
          variant={props.danger ? "danger" : "primary"}
          disabled={props.confirmDisabled}
          onPress={props.onConfirm}
        />
      </View>
    </BaseDialog>
  );
}
