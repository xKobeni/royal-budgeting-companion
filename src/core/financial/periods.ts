import type { BudgetPeriod } from "@/storage/userPreferences";

import { getLocalDateString } from "./ledger.ts";

export interface DateRange {
  startDate: string;
  endDateExclusive: string;
}

export function getDateRange(period: BudgetPeriod, anchor = new Date()): DateRange {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());

  if (period === "weekly") {
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { startDate: getLocalDateString(start), endDateExclusive: getLocalDateString(end) };
  }

  if (period === "monthly") {
    const monthStart = new Date(start.getFullYear(), start.getMonth(), 1);
    const monthEnd = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return {
      startDate: getLocalDateString(monthStart),
      endDateExclusive: getLocalDateString(monthEnd),
    };
  }

  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { startDate: getLocalDateString(start), endDateExclusive: getLocalDateString(end) };
}

export function getPeriodLabel(period: BudgetPeriod, anchor = new Date()): string {
  const today = getLocalDateString();
  const anchorDate = getLocalDateString(anchor);
  if (anchorDate === today) {
    if (period === "daily") return "Today";
    if (period === "weekly") return "This week";
    return "This month";
  }

  if (period === "daily") {
    return anchor.toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }
  if (period === "weekly") {
    const range = getDateRange("weekly", anchor);
    const end = new Date(`${range.endDateExclusive}T00:00:00`);
    end.setDate(end.getDate() - 1);
    return `${formatDate(range.startDate)} – ${formatDate(getLocalDateString(end))}`;
  }

  return anchor.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
}

export function shiftPeriodAnchor(
  period: BudgetPeriod,
  anchor: Date,
  offset: number
): Date {
  const range = getDateRange(period, anchor);
  const start = new Date(`${range.startDate}T00:00:00`);
  if (period === "daily") {
    start.setDate(start.getDate() + offset);
  } else if (period === "weekly") {
    start.setDate(start.getDate() + offset * 7);
  } else {
    start.setMonth(start.getMonth() + offset);
  }
  return start;
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}
