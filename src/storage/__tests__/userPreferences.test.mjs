import assert from "node:assert/strict";
import test from "node:test";

import {
  createDefaultUserPreferences,
  createUserPreferencesRepository,
  getStartupDestination,
  INITIAL_BALANCE_SOURCE_ID,
  USER_PREFERENCES_STORAGE_KEY,
} from "../userPreferences.ts";
import { parseAmountStringToCentavos } from "../../utils/currency.ts";
import {
  createTutorialCompletion,
  createTutorialDismissal,
  shouldAutomaticallyStartTutorial,
  transitionTutorial,
} from "../../components/tutorial/tutorialFlow.ts";

function createMemoryStorage() {
  const values = new Map();
  return {
    values,
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async setItem(key, value) {
      values.set(key, value);
    },
  };
}

test("startup routes first-time and completed profiles to the expected destination", () => {
  assert.equal(getStartupDestination(false), "/setup");
  assert.equal(getStartupDestination(true), "/(tabs)");
});

test("completion and pending starting funds persist as versioned local preferences", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  const pendingStartingBalance = {
    sourceId: INITIAL_BALANCE_SOURCE_ID,
    centavos: parseAmountStringToCentavos("123.45"),
    imported: false,
  };

  assert.deepEqual(await repository.load(), createDefaultUserPreferences());
  assert.deepEqual(pendingStartingBalance, {
    sourceId: INITIAL_BALANCE_SOURCE_ID,
    centavos: 12345,
    imported: false,
  });

  await repository.save({
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
    preferredName: "Alex",
    pendingStartingBalance,
  });

  assert.equal(JSON.parse(storage.values.get(USER_PREFERENCES_STORAGE_KEY)).version, 3);
  assert.deepEqual((await repository.load()).pendingStartingBalance, pendingStartingBalance);
  assert.equal((await repository.load()).onboardingComplete, true);
  assert.equal((await repository.load()).tutorialCompleted, false);
});

test("version 1 preferences migrate without losing onboarding or starting-balance state", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  storage.values.set(
    USER_PREFERENCES_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      onboardingComplete: true,
      role: "student",
      preferredName: "Alex",
      preferredBudgetPeriod: "weekly",
      appearance: "dark",
      pendingStartingBalance: {
        sourceId: INITIAL_BALANCE_SOURCE_ID,
        centavos: 12_345,
        imported: false,
      },
    })
  );

  const preferences = await repository.load();
  assert.equal(preferences.onboardingComplete, true);
  assert.equal(preferences.role, "student");
  assert.equal(preferences.preferredName, "Alex");
  assert.equal(preferences.preferredBudgetPeriod, "weekly");
  assert.equal(preferences.appearance, "dark");
  assert.equal(preferences.pendingStartingBalance.centavos, 12_345);
  assert.equal(preferences.pendingStartingBalance.imported, false);
  assert.equal(preferences.hideBalances, false);
  assert.equal(preferences.hapticsEnabled, true);
  assert.equal(preferences.motionPreference, "system");
  assert.equal(JSON.parse(storage.values.get(USER_PREFERENCES_STORAGE_KEY)).version, 3);
});

test("version 2 profiles migrate with an eligible, persistent tutorial state", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  storage.values.set(
    USER_PREFERENCES_STORAGE_KEY,
    JSON.stringify({
      version: 2,
      onboardingComplete: true,
      role: "teacher",
      preferredName: "Sam",
      preferredBudgetPeriod: "monthly",
      appearance: "system",
      hideBalances: false,
      hapticsEnabled: true,
      motionPreference: "system",
      pendingStartingBalance: null,
    })
  );

  const preferences = await repository.load();
  assert.equal(preferences.tutorialCompleted, false);
  assert.equal(preferences.tutorialDismissed, false);
  assert.equal(preferences.appearance, "system");
  assert.equal(shouldAutomaticallyStartTutorial(preferences), true);
  assert.equal(JSON.parse(storage.values.get(USER_PREFERENCES_STORAGE_KEY)).version, 3);
});

test("fresh installations default to light appearance while saved appearance is preserved", async () => {
  assert.equal(createDefaultUserPreferences().appearance, "light");

  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  assert.equal((await repository.load()).appearance, "light");

  await repository.save({
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "teacher",
    appearance: "dark",
  });
  assert.equal((await repository.load()).appearance, "dark");

  storage.values.set(
    USER_PREFERENCES_STORAGE_KEY,
    JSON.stringify({
      ...createDefaultUserPreferences(),
      onboardingComplete: true,
      role: "student",
      appearance: "system",
    })
  );
  assert.equal((await repository.load()).appearance, "system");
});

test("dismissal and completion persist while replay starts from the first step", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  const onboarded = {
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "student",
  };

  const dismissed = createTutorialDismissal(onboarded);
  await repository.save(dismissed);
  const afterDismissal = await repository.load();
  assert.equal(afterDismissal.tutorialDismissed, true);
  assert.equal(shouldAutomaticallyStartTutorial(afterDismissal), false);
  assert.equal(transitionTutorial(null, "start").stepIndex, 0);

  const completed = createTutorialCompletion(afterDismissal);
  await repository.save(completed);
  const afterCompletion = await repository.load();
  assert.equal(afterCompletion.tutorialCompleted, true);
  assert.equal(afterCompletion.tutorialDismissed, false);
  assert.equal(shouldAutomaticallyStartTutorial(afterCompletion), false);
});

test("privacy, haptics, and motion preferences persist", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  const nextPreferences = {
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "schoolStaff",
    hideBalances: true,
    hapticsEnabled: false,
    motionPreference: "reduced",
  };

  await repository.save(nextPreferences);
  assert.deepEqual(await repository.load(), nextPreferences);
});

test("starting funds can be acknowledged once and invalid stored data falls back safely", async () => {
  const storage = createMemoryStorage();
  const repository = createUserPreferencesRepository(storage);
  await repository.save({
    ...createDefaultUserPreferences(),
    onboardingComplete: true,
    role: "teacher",
    pendingStartingBalance: {
      sourceId: INITIAL_BALANCE_SOURCE_ID,
      centavos: parseAmountStringToCentavos("8.05"),
      imported: false,
    },
  });

  assert.equal(await repository.markStartingBalanceImported(INITIAL_BALANCE_SOURCE_ID), true);
  assert.equal(await repository.markStartingBalanceImported(INITIAL_BALANCE_SOURCE_ID), false);
  assert.equal((await repository.load()).pendingStartingBalance?.imported, true);
  await assert.rejects(repository.markStartingBalanceImported("unexpected-key"));

  await storage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify({ version: 99 }));
  const originalWarn = console.warn;
  console.warn = () => undefined;
  try {
    assert.deepEqual(await repository.load(), createDefaultUserPreferences());

    await storage.setItem(
      USER_PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        ...createDefaultUserPreferences(),
        onboardingComplete: true,
        role: "administrator",
        appearance: "sepia",
      })
    );
    const invalidPreferences = await repository.load();
    assert.equal(invalidPreferences.onboardingComplete, false);
    assert.equal(invalidPreferences.role, null);
    assert.equal(invalidPreferences.appearance, "light");
  } finally {
    console.warn = originalWarn;
  }
});

test("starting balance values are converted to exact centavos and blank values stay optional", () => {
  assert.equal(parseAmountStringToCentavos("123.45"), 12345);
  assert.equal(parseAmountStringToCentavos(""), 0);
  assert.equal(parseAmountStringToCentavos("0"), 0);
});
