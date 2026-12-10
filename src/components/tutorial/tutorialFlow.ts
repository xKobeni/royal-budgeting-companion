import type { UserPreferences } from "@/storage/userPreferences";

export const APP_TUTORIAL_STEPS = [
  {
    targetId: "available-balance",
    route: "/(tabs)",
    title: "Your available balance",
    description:
      "This shows the money you have recorded as available. Savings you set aside are tracked separately.",
  },
  {
    targetId: "add-income",
    route: "/(tabs)",
    title: "Add income",
    description:
      "Use Income when you receive money. This walkthrough only explains the control; it will not save a transaction.",
  },
  {
    targetId: "add-expense",
    route: "/(tabs)",
    title: "Add an expense",
    description:
      "Use Expense to record money spent. Nothing is created, changed or deleted during this tutorial.",
  },
  {
    targetId: "activity-history",
    route: "/(tabs)/activity",
    title: "Activity and history",
    description:
      "Find your saved income, expenses and savings transfers here. Search and filters help you review past entries.",
  },
  {
    targetId: "budget-management",
    route: "/(tabs)/budget",
    title: "Manage budgets",
    description:
      "Set daily, weekly or monthly spending limits. A budget is a guide, not a financial transaction.",
  },
  {
    targetId: "savings-goals",
    route: "/(tabs)/savings",
    title: "Savings goals",
    description:
      "Give money you set aside a purpose and follow progress. Savings allocations are not expenses.",
  },
  {
    targetId: "financial-insights",
    route: "/analytics",
    title: "Financial Insights",
    description:
      "Review trends from your saved records here. You can return to Financial Insights any time from More.",
  },
  {
    targetId: null,
    route: "/(tabs)",
    title: "You're ready",
    description:
      "You can replay this tour any time from More → Help & Support. No financial records were changed.",
  },
] as const;

export interface TutorialFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TutorialOverlayBounds = TutorialFrame;

export interface TutorialTooltipLayout {
  top: number;
  left: number;
  side: "above" | "below" | "center";
  pointerX: number;
}

export function isTutorialRouteActive(route: string, segments: readonly string[]): boolean {
  const expectedSegments = route.split("/").filter(Boolean);
  return (
    expectedSegments.length > 0 &&
    expectedSegments.every((segment, index) => segments[index] === segment) &&
    (segments.length === expectedSegments.length ||
      (expectedSegments[expectedSegments.length - 1] === "(tabs)" &&
        segments.length === expectedSegments.length + 1 &&
        segments[segments.length - 1] === "index"))
  );
}

export function isValidTutorialFrame(frame: TutorialFrame): boolean {
  return (
    Number.isFinite(frame.x) &&
    Number.isFinite(frame.y) &&
    Number.isFinite(frame.width) &&
    Number.isFinite(frame.height) &&
    frame.width > 0 &&
    frame.height > 0
  );
}

export function isTutorialTargetReady(focused: boolean, laidOut: boolean): boolean {
  return focused && laidOut;
}

export function normalizeTutorialFrame(
  frame: TutorialFrame,
  overlay: TutorialOverlayBounds
): TutorialFrame | null {
  if (!isValidTutorialFrame(frame) || !isValidTutorialFrame(overlay)) return null;
  const x = frame.x - overlay.x;
  const y = frame.y - overlay.y;
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  const right = Math.min(overlay.width, x + frame.width);
  const bottom = Math.min(overlay.height, y + frame.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function getTutorialSpotlightFrame(
  frame: TutorialFrame,
  viewport: Pick<TutorialOverlayBounds, "width" | "height">,
  clearance = 7
): TutorialFrame | null {
  if (
    !isValidTutorialFrame(frame) ||
    !Number.isFinite(viewport.width) ||
    !Number.isFinite(viewport.height) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  ) {
    return null;
  }
  const x = Math.max(0, frame.x - clearance);
  const y = Math.max(0, frame.y - clearance);
  const right = Math.min(viewport.width, frame.x + frame.width + clearance);
  const bottom = Math.min(viewport.height, frame.y + frame.height + clearance);
  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}

export function getTutorialTooltipLayout({
  frame,
  viewportWidth,
  safeTop,
  safeBottom,
  tooltipHeight,
}: {
  frame: TutorialFrame | null;
  viewportWidth: number;
  safeTop: number;
  safeBottom: number;
  tooltipHeight: number;
}): TutorialTooltipLayout {
  const margin = 16;
  const gap = 14;
  const width = Math.min(440, Math.max(0, viewportWidth - margin * 2));
  const maxHeight = Math.max(0, safeBottom - safeTop - margin * 2);
  const height = Math.min(tooltipHeight, maxHeight);
  const minTop = safeTop + margin;
  const maxTop = Math.max(minTop, safeBottom - height - margin);
  const left = frame
    ? Math.max(
        margin,
        Math.min(frame.x + frame.width / 2 - width / 2, viewportWidth - width - margin)
      )
    : Math.max(margin, (viewportWidth - width) / 2);

  if (!frame) {
    return {
      top: minTop + Math.max(0, (maxTop - minTop) / 2),
      left,
      side: "center",
      pointerX: width / 2,
    };
  }

  const belowTop = frame.y + frame.height + gap;
  const aboveTop = frame.y - height - gap;
  const belowSpace = safeBottom - margin - belowTop;
  const aboveSpace = frame.y - gap - minTop;
  const side =
    belowSpace >= height || (belowSpace >= aboveSpace && belowSpace > 0) ? "below" : "above";
  const desiredTop = side === "below" ? belowTop : aboveTop;
  const pointerX = Math.max(16, Math.min(frame.x + frame.width / 2 - left, width - 16));
  return {
    top: Math.max(minTop, Math.min(desiredTop, maxTop)),
    left,
    side,
    pointerX,
  };
}

export function getTutorialMotionDuration(reducedMotion: boolean, duration = 220): number {
  return reducedMotion ? 0 : duration;
}

export function createTutorialTransitionGuard(): {
  tryAcquire: () => boolean;
  release: () => void;
} {
  let locked = false;
  return {
    tryAcquire: () => {
      if (locked) return false;
      locked = true;
      return true;
    },
    release: () => {
      locked = false;
    },
  };
}

export type TutorialTransition = {
  stepIndex: number | null;
  outcome: "active" | "dismissed" | "completed";
};

export function transitionTutorial(
  currentStep: number | null,
  action: "start" | "next" | "back" | "skip" | "finish"
): TutorialTransition {
  if (action === "start") {
    return { stepIndex: 0, outcome: "active" };
  }
  if (action === "skip") {
    return { stepIndex: null, outcome: "dismissed" };
  }
  if (action === "finish") {
    return { stepIndex: null, outcome: "completed" };
  }
  if (currentStep === null) {
    return { stepIndex: null, outcome: "active" };
  }
  if (action === "back") {
    return { stepIndex: Math.max(0, currentStep - 1), outcome: "active" };
  }
  if (currentStep >= APP_TUTORIAL_STEPS.length - 1) {
    return { stepIndex: null, outcome: "completed" };
  }
  return { stepIndex: currentStep + 1, outcome: "active" };
}

export function shouldAutomaticallyStartTutorial(preferences: UserPreferences): boolean {
  return (
    preferences.onboardingComplete &&
    !preferences.tutorialCompleted &&
    !preferences.tutorialDismissed
  );
}

export function createTutorialDismissal(preferences: UserPreferences): UserPreferences {
  return { ...preferences, tutorialDismissed: true };
}

export function createTutorialCompletion(preferences: UserPreferences): UserPreferences {
  return { ...preferences, tutorialCompleted: true, tutorialDismissed: false };
}
