import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useCSSVariable } from "uniwind";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";

export interface RbcAnimationColors {
  accent: string;
  accentForeground: string;
  orchid: string;
  plum: string;
  lavender: string;
  surface: string;
  foreground: string;
  muted: string;
  border: string;
  income: string;
  expense: string;
  warning: string;
}

function asColor(value: string | number | undefined, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

export function useRbcAnimationColors(): RbcAnimationColors {
  const [
    accent,
    accentForeground,
    orchid,
    plum,
    lavender,
    surface,
    foreground,
    muted,
    border,
    income,
    expense,
    warning,
  ] = useCSSVariable([
    "--accent",
    "--accent-foreground",
    "--rbc-orchid",
    "--rbc-plum",
    "--rbc-lavender",
    "--surface",
    "--foreground",
    "--muted",
    "--border",
    "--rbc-income",
    "--rbc-expense",
    "--rbc-warning",
  ]);

  return {
    accent: asColor(accent, "#9D009D"),
    accentForeground: asColor(accentForeground, "#FFFFFF"),
    orchid: asColor(orchid, "#B51CB7"),
    plum: asColor(plum, "#590B69"),
    lavender: asColor(lavender, "#F7EAF7"),
    surface: asColor(surface, "#FFFFFF"),
    foreground: asColor(foreground, "#251B29"),
    muted: asColor(muted, "#716577"),
    border: asColor(border, "#E9E2EC"),
    income: asColor(income, "#15803D"),
    expense: asColor(expense, "#C62828"),
    warning: asColor(warning, "#B45309"),
  };
}

export function useRbcPlayback({
  autoPlay = true,
  loop = false,
  playTrigger = 0,
  onAnimationFinish,
}: {
  autoPlay?: boolean;
  loop?: boolean;
  playTrigger?: number;
  onAnimationFinish?: () => void;
}) {
  const isFocused = useIsFocused();
  const { effectiveReducedMotion } = useMotionPreference();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const finishRef = useRef(onAnimationFinish);
  finishRef.current = onAnimationFinish;

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      setAppActive(nextState === "active");
    });
    return () => sub.remove();
  }, []);

  const isActive = isFocused && appActive;
  const shouldAnimate = isActive && !effectiveReducedMotion && (autoPlay || playTrigger > 0);
  const shouldLoop = shouldAnimate && loop;

  useEffect(() => {
    if (effectiveReducedMotion && playTrigger > 0) {
      finishRef.current?.();
    }
  }, [effectiveReducedMotion, playTrigger]);

  return {
    isActive,
    isFocused,
    effectiveReducedMotion,
    shouldAnimate,
    shouldLoop,
    notifyFinished: () => finishRef.current?.(),
  };
}
