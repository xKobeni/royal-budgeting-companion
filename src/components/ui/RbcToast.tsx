import { Toast, useToast, type ToastVariant } from "heroui-native";
import { useCallback } from "react";

import { AnimatedSuccess } from "@/components/animated/AnimatedSuccess";

export { Toast as RbcToast };

export interface RbcToastMessage {
  label: string;
  description?: string;
  variant?: ToastVariant;
  actionLabel?: string;
  onActionPress?: () => void;
  duration?: number | "persistent";
}

export function useRbcToast() {
  const { toast } = useToast();

  const showToast = useCallback(
    ({
      label,
      description,
      variant = "accent",
      actionLabel,
      onActionPress,
      duration = 3500,
    }: RbcToastMessage) => {
      return toast.show({
        label,
        description,
        variant,
        duration,
        icon: variant === "success" ? <AnimatedSuccess size={24} loop={false} /> : undefined,
        actionLabel,
        onActionPress: onActionPress
          ? ({ hide }) => {
              onActionPress();
              hide();
            }
          : undefined,
      });
    },
    [toast]
  );

  return {
    showToast,
    hideToast: toast.hide,
  };
}
