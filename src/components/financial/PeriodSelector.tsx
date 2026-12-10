import type { JSX } from "react";

import {
  RbcSegmentedControl,
  type RbcSegmentOption,
} from "@/components/ui/RbcSegmentedControl";

export type BudgetPeriod = "daily" | "weekly" | "monthly";

export interface PeriodSelectorProps {
  value: BudgetPeriod;
  onValueChange: (period: BudgetPeriod) => void;
  options?: RbcSegmentOption<BudgetPeriod>[];
}

const DEFAULT_PERIOD_OPTIONS: RbcSegmentOption<BudgetPeriod>[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export function PeriodSelector({
  value,
  onValueChange,
  options = DEFAULT_PERIOD_OPTIONS,
}: PeriodSelectorProps): JSX.Element {
  return (
    <RbcSegmentedControl
      options={options}
      value={value}
      onValueChange={onValueChange}
    />
  );
}
