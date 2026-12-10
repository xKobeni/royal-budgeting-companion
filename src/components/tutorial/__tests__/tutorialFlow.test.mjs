import assert from "node:assert/strict";
import test from "node:test";

import {
  APP_TUTORIAL_STEPS,
  createTutorialCompletion,
  createTutorialDismissal,
  createTutorialTransitionGuard,
  getTutorialMotionDuration,
  getTutorialSpotlightFrame,
  getTutorialTooltipLayout,
  isTutorialRouteActive,
  isTutorialTargetReady,
  isValidTutorialFrame,
  normalizeTutorialFrame,
  shouldAutomaticallyStartTutorial,
  transitionTutorial,
} from "../tutorialFlow.ts";
import { createDefaultUserPreferences } from "../../../storage/userPreferences.ts";

test("the guided tour advances through its eight steps and supports going back", () => {
  assert.equal(transitionTutorial(null, "start").stepIndex, 0);
  for (let step = 0; step < APP_TUTORIAL_STEPS.length - 1; step += 1) {
    assert.deepEqual(transitionTutorial(step, "next"), {
      stepIndex: step + 1,
      outcome: "active",
    });
  }
  assert.equal(transitionTutorial(4, "back").stepIndex, 3);
  assert.equal(transitionTutorial(0, "back").stepIndex, 0);
});

test("skipping and finishing close the tour with distinct outcomes", () => {
  assert.deepEqual(transitionTutorial(2, "skip"), {
    stepIndex: null,
    outcome: "dismissed",
  });
  assert.deepEqual(transitionTutorial(7, "finish"), {
    stepIndex: null,
    outcome: "completed",
  });
});

test("automatic offer waits for onboarding and stops after completion or dismissal", () => {
  const readyPreferences = {
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
  };
  assert.equal(shouldAutomaticallyStartTutorial(readyPreferences), true);
  assert.equal(
    shouldAutomaticallyStartTutorial({ ...readyPreferences, tutorialDismissed: true }),
    false
  );
  assert.equal(
    shouldAutomaticallyStartTutorial({ ...readyPreferences, tutorialCompleted: true }),
    false
  );
  assert.equal(
    shouldAutomaticallyStartTutorial({ ...readyPreferences, onboardingComplete: false }),
    false
  );
  assert.equal(transitionTutorial(null, "start").stepIndex, 0);
});

test("each tutorial step activates only after its destination route is selected", () => {
  for (const step of APP_TUTORIAL_STEPS) {
    const segments = step.route.split("/").filter(Boolean);
    assert.equal(isTutorialRouteActive(step.route, segments), true);
    assert.equal(isTutorialRouteActive(step.route, ["unrelated"]), false);
  }
  assert.equal(isTutorialRouteActive("/(tabs)", ["(tabs)", "activity"]), false);
  assert.equal(isTutorialRouteActive("/(tabs)", ["(tabs)", "index"]), true);
  assert.equal(APP_TUTORIAL_STEPS[6].route, "/analytics");
  assert.equal(APP_TUTORIAL_STEPS[6].targetId, "financial-insights");
});

test("target measurement normalizes to overlay coordinates and rejects invalid or offscreen frames", () => {
  assert.equal(isTutorialTargetReady(false, false), false);
  assert.equal(isTutorialTargetReady(true, false), false);
  assert.equal(isTutorialTargetReady(false, true), false);
  assert.equal(isTutorialTargetReady(true, true), true);
  assert.equal(isValidTutorialFrame({ x: 2, y: 3, width: 0, height: 8 }), false);
  assert.deepEqual(
    normalizeTutorialFrame(
      { x: 120, y: 250, width: 80, height: 48 },
      { x: 20, y: 50, width: 300, height: 600 }
    ),
    { x: 100, y: 200, width: 80, height: 48 }
  );
  assert.equal(
    normalizeTutorialFrame(
      { x: 20, y: 800, width: 40, height: 40 },
      { x: 0, y: 0, width: 300, height: 600 }
    ),
    null
  );
  assert.deepEqual(
    getTutorialSpotlightFrame(
      { x: 2, y: 10, width: 40, height: 30 },
      { width: 300, height: 600 }
    ),
    { x: 0, y: 3, width: 49, height: 44 }
  );
});

test("tooltip stays in safe bounds, selects the available side, and centers without a target", () => {
  const below = getTutorialTooltipLayout({
    frame: { x: 100, y: 60, width: 80, height: 40 },
    viewportWidth: 360,
    safeTop: 24,
    safeBottom: 760,
    tooltipHeight: 220,
  });
  assert.equal(below.side, "below");
  assert.ok(below.top >= 40);
  assert.ok(below.left >= 16);

  const above = getTutorialTooltipLayout({
    frame: { x: 100, y: 640, width: 80, height: 40 },
    viewportWidth: 360,
    safeTop: 24,
    safeBottom: 760,
    tooltipHeight: 220,
  });
  assert.equal(above.side, "above");
  assert.ok(above.top + 220 <= 744);

  const fallback = getTutorialTooltipLayout({
    frame: null,
    viewportWidth: 360,
    safeTop: 24,
    safeBottom: 760,
    tooltipHeight: 220,
  });
  assert.equal(fallback.side, "center");
  assert.ok(fallback.top > 24);
});

test("rapid actions are gated, reduced motion skips animation, and completion remains replayable", () => {
  const guard = createTutorialTransitionGuard();
  assert.equal(guard.tryAcquire(), true);
  assert.equal(guard.tryAcquire(), false);
  guard.release();
  assert.equal(guard.tryAcquire(), true);
  assert.equal(getTutorialMotionDuration(true), 0);
  assert.equal(getTutorialMotionDuration(false), 220);

  const preferences = { ...createDefaultUserPreferences(), onboardingComplete: true };
  assert.equal(createTutorialDismissal(preferences).tutorialDismissed, true);
  assert.equal(createTutorialCompletion(preferences).tutorialCompleted, true);
  assert.equal(transitionTutorial(null, "start").stepIndex, 0);
});
