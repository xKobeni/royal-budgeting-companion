import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type JSX,
  type ReactNode,
} from "react";
import { AccessibilityInfo } from "react-native";

import type { MotionPreference } from "@/storage/userPreferences";

export type MotionOverrideMode = MotionPreference;

interface MotionPreferenceContextValue {
  systemReduceMotion: boolean;
  overrideMode: MotionOverrideMode;
  setOverrideMode: (mode: MotionOverrideMode) => void;
  effectiveReducedMotion: boolean;
}

const MotionPreferenceContext = createContext<MotionPreferenceContextValue | null>(null);

export function MotionPreferenceProvider({
  children,
  initialMode = "system",
}: {
  children: ReactNode;
  initialMode?: MotionOverrideMode;
}): JSX.Element {
  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const [overrideMode, setOverrideMode] = useState<MotionOverrideMode>(initialMode);

  useEffect(() => {
    setOverrideMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          setSystemReduceMotion(enabled);
        }
      })
      .catch(() => {
        // Ignore unavailable accessibility query on unsupported environments.
      });

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      setSystemReduceMotion(enabled);
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const effectiveReducedMotion =
    overrideMode === "reduced" ? true : overrideMode === "full" ? false : systemReduceMotion;

  const value = useMemo<MotionPreferenceContextValue>(
    () => ({
      systemReduceMotion,
      overrideMode,
      setOverrideMode,
      effectiveReducedMotion,
    }),
    [systemReduceMotion, overrideMode, effectiveReducedMotion]
  );

  return (
    <MotionPreferenceContext.Provider value={value}>{children}</MotionPreferenceContext.Provider>
  );
}

export function useMotionPreference(): MotionPreferenceContextValue {
  const ctx = useContext(MotionPreferenceContext);
  if (!ctx) {
    throw new Error("useMotionPreference must be used inside MotionPreferenceProvider");
  }
  return ctx;
}
