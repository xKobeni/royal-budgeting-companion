import { Card } from "heroui-native";
import type { JSX, ReactNode } from "react";

import { RBC_ELEVATION } from "@/theme/tokens";

export type RbcCardVariant = "surface" | "elevated" | "lavender" | "muted";

export interface RbcCardProps {
  children: ReactNode;
  variant?: RbcCardVariant;
  className?: string;
}

const VARIANT_CLASS_MAP: Record<RbcCardVariant, string> = {
  surface: "bg-surface border border-border",
  elevated: "bg-surface border border-border",
  lavender: "bg-rbc-lavender border border-border",
  muted: "bg-surface-secondary border border-border",
};

export function RbcCard({
  children,
  variant = "surface",
  className,
}: RbcCardProps): JSX.Element {
  return (
    <Card
      className={`rounded-[20px] p-4 ${VARIANT_CLASS_MAP[variant]} ${className ?? ""}`}
      style={variant === "elevated" ? RBC_ELEVATION.card : undefined}
    >
      {children}
    </Card>
  );
}
