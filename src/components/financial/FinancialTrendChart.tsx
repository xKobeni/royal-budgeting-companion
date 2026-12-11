import { useTabSwipeTouchGuard } from "@/navigation/useTabSwipeBlock";
import { Typography, useThemeColor } from "heroui-native";
import { useMemo, useState, type JSX } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";

import { RbcCard } from "@/components/ui/RbcCard";
import type { SpendingTrendPoint } from "@/core/financial/analytics";
import type { BudgetPeriod } from "@/storage/userPreferences";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { formatCentavos } from "@/utils/currency";

export interface FinancialTrendChartProps {
  period: BudgetPeriod;
  points: SpendingTrendPoint[];
  hideAmounts?: boolean;
}

export function FinancialTrendChart({
  period,
  points,
  hideAmounts = false,
}: FinancialTrendChartProps): JSX.Element {
  const swipeGuard = useTabSwipeTouchGuard();
  const [accent, border, muted] = useThemeColor(["accent", "border", "muted"]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [chartWidth, setChartWidth] = useState(280);
  const chartHeight = 176;
  const plot = { left: 28, right: chartWidth - 12, top: 12, bottom: chartHeight - 28 };
  const maximum = Math.max(
    1,
    ...points.map((point) => {
      const value = Number(point.expenseCentavos);
      return Number.isFinite(value) && value > 0 ? value : 0;
    })
  );
  const coordinates = useMemo(
    () =>
      points.map((point, index) => {
        const x =
          points.length < 2
            ? (plot.left + plot.right) / 2
            : plot.left + (index / (points.length - 1)) * (plot.right - plot.left);
        const rawValue = Number(point.expenseCentavos);
        const safeValue = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : 0;
        const y = plot.bottom - (safeValue / maximum) * (plot.bottom - plot.top);
        return { x, y };
      }),
    [maximum, plot.bottom, plot.left, plot.right, plot.top, points]
  );
  const activeIndex = Math.min(selectedIndex, Math.max(0, points.length - 1));
  const selectedPoint = points[activeIndex];
  const linePoints = coordinates.map(({ x, y }) => `${x},${y}`).join(" ");
  const labelPoints = points
    .map((point, index) => (point.label ? { point, index } : null))
    .filter((item): item is { point: SpendingTrendPoint; index: number } => item !== null);

  if (points.length === 0) {
    return (
      <RbcCard variant="surface">
        <Typography.Paragraph type="body-sm" color="muted">
          No spending trend is available for this period yet.
        </Typography.Paragraph>
      </RbcCard>
    );
  }

  return (
    <RbcCard variant="surface" className="gap-2">
      <View
        onLayout={(event) => {
          const nextWidth = Math.floor(event.nativeEvent.layout.width);
          if (nextWidth >= 220 && nextWidth !== chartWidth) setChartWidth(nextWidth);
        }}
        style={{ width: "100%", height: chartHeight, alignItems: "center", overflow: "hidden" }}
        accessibilityRole="image"
        accessibilityLabel={
          hideAmounts
            ? "Spending trend chart. Amounts are hidden."
            : `Spending trend chart for ${points.length} local calendar days.`
        }
      >
        <Svg width={chartWidth} height={chartHeight}>
          {[0, 0.5, 1].map((fraction) => {
            const y = plot.bottom - fraction * (plot.bottom - plot.top);
            return (
              <Line
                key={fraction}
                x1={plot.left}
                y1={y}
                x2={plot.right}
                y2={y}
                stroke={border}
                strokeWidth={1}
              />
            );
          })}
          {points.length > 1 ? (
            <Polyline
              points={linePoints}
              fill="none"
              stroke={accent}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {coordinates.map(({ x, y }, index) => (
            <Circle
              key={points[index].date}
              cx={x}
              cy={y}
              r={index === activeIndex ? 5 : 3}
              fill={accent}
            />
          ))}
          {labelPoints.map(({ point, index }) => (
            <SvgText
              key={point.date}
              x={coordinates[index].x}
              y={chartHeight - 5}
              fill={muted}
              fontSize={10}
              textAnchor="middle"
            >
              {point.label}
            </SvgText>
          ))}
        </Svg>
      </View>

      <ScrollView
        {...swipeGuard}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
        accessibilityLabel={`${period} trend dates`}
      >
        {points.map((point, index) => {
          const label = point.label || new Date(`${point.date}T00:00:00`).getDate().toString();
          return (
            <Pressable
              key={point.date}
              onPress={() => setSelectedIndex(index)}
              accessibilityRole="button"
              accessibilityState={{ selected: activeIndex === index }}
              accessibilityLabel={`${formatDate(point.date)}, ${
                hideAmounts ? "spending amount hidden" : formatCentavos(point.expenseCentavos)
              }`}
              className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border px-2 ${
                activeIndex === index ? "border-accent bg-rbc-lavender" : "border-border bg-surface"
              }`}
            >
              <Typography.Paragraph
                type="body-xs"
                className={activeIndex === index ? "text-accent" : "text-muted"}
                style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}
              >
                {label}
              </Typography.Paragraph>
            </Pressable>
          );
        })}
      </ScrollView>

      <Typography.Paragraph type="body-xs" color="muted" accessibilityLiveRegion="polite">
        {selectedPoint
          ? `${formatDate(selectedPoint.date)} · ${
              hideAmounts ? "Amount hidden" : formatCentavos(selectedPoint.expenseCentavos)
            }`
          : "Select a date to view recorded spending."}
      </Typography.Paragraph>
      {period === "daily" ? (
        <Typography.Paragraph type="body-xs" color="muted">
          A daily view contains one date; choose weekly or monthly to compare days.
        </Typography.Paragraph>
      ) : null}
    </RbcCard>
  );
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}
