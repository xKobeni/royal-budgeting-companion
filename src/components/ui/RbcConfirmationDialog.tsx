import { useTabSwipeBlock } from "@/navigation/useTabSwipeBlock";
import { Dialog } from "heroui-native";
import type { JSX } from "react";
import { View } from "react-native";

import { RbcButton } from "@/components/ui/RbcButton";
import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export interface RbcConfirmationDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

export function RbcConfirmationDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
}: RbcConfirmationDialogProps): JSX.Element {
  useTabSwipeBlock(isOpen);
  const { effectiveReducedMotion } = useMotionPreference();

  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      animation={effectiveReducedMotion ? "disable-all" : undefined}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-4 rounded-3xl border border-border bg-overlay p-5">
          <View className="flex-row items-start justify-between gap-3">
            <Dialog.Title className="flex-1" style={{ fontFamily: RBC_FONT_FAMILIES.bold }}>
              {title}
            </Dialog.Title>
            <Dialog.Close />
          </View>

          <Dialog.Description>{description}</Dialog.Description>

          <View className="flex-row justify-end gap-2 pt-1">
            <RbcButton
              variant="ghost"
              size="sm"
              label={cancelLabel}
              onPress={() => onOpenChange(false)}
            />
            <RbcButton
              variant={destructive ? "danger" : "primary"}
              size="sm"
              label={confirmLabel}
              onPress={handleConfirm}
            />
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}
