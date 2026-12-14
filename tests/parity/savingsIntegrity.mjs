// Same assertions run through real SQLite and real IndexedDB adapters.
export async function runSavingsIntegrity(api, legacy) {
  const results = [];
  const equal = (a, b, label) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(label);
  };
  const call = (name, ...args) => api.call(name, ...args);
  const payload = async () => {
    const { exportedAt, ...data } = await api.backup();
    return data;
  };
  const reject = async (label, name, ...args) => {
    const before = await payload();
    let error;
    try {
      await call(name, ...args);
    } catch (e) {
      error = e;
    }
    if (error?.name !== "HistoricalSavingsError")
      throw new Error(
        `Expected historical rejection: ${label}; received ${error?.name ?? "success"}`
      );
    equal(await payload(), before, `Rollback failed: ${label}`);
    results.push({ label, rejected: true });
  };
  const prefs = {
    version: 3,
    onboardingComplete: true,
    role: "student",
    preferredName: null,
    preferredBudgetPeriod: "monthly",
    appearance: "light",
    hideBalances: false,
    hapticsEnabled: true,
    motionPreference: "system",
    tutorialCompleted: false,
    tutorialDismissed: false,
    pendingStartingBalance: null,
  };
  await api.initialize(prefs);
  const goal = await call("createSavingsGoal", {
    name: "Chronological",
    targetCentavos: 1000,
    icon: "piggy-bank",
  });
  const draft = (kind, amount, date, goalId = goal, note = kind) => ({
    kind,
    amountCentavos: amount,
    occurredOn: date,
    goalId,
    note,
  });
  const find = async (note) =>
    (await call("listFinancialTransactions")).find((t) => t.note === note).id;
  await call("createFinancialTransaction", draft("contribution", 100, "2026-12-10", goal, "fund"));
  await reject(
    "withdrawal-before-first-funding",
    "createFinancialTransaction",
    draft("withdrawal", 50, "2026-12-09")
  );
  await call(
    "createFinancialTransaction",
    draft("withdrawal", 100, "2026-12-11", goal, "withdraw")
  );
  equal(
    await call("getSavingsHistoryDiagnostics"),
    [],
    "Valid zero closing balance diagnosed invalid"
  );
  const fund = await find("fund"),
    withdraw = await find("withdraw");
  await call(
    "createFinancialTransaction",
    draft("contribution", 100, "2026-12-12", goal, "later-fund")
  );
  await reject("delete-historical-funding", "deleteFinancialTransaction", fund);
  await reject(
    "move-contribution-after-withdrawal",
    "updateFinancialTransaction",
    fund,
    draft("contribution", 100, "2026-12-12", goal, "fund")
  );
  await reject(
    "reduce-historical-contribution",
    "updateFinancialTransaction",
    fund,
    draft("contribution", 50, "2026-12-10", goal, "fund")
  );
  await reject(
    "backdate-withdrawal",
    "updateFinancialTransaction",
    withdraw,
    draft("withdrawal", 100, "2026-12-09", goal, "withdraw")
  );
  await reject(
    "increase-historical-withdrawal",
    "updateFinancialTransaction",
    withdraw,
    draft("withdrawal", 150, "2026-12-11", goal, "withdraw")
  );
  await call(
    "updateFinancialTransaction",
    withdraw,
    draft("withdrawal", 100, "2026-12-10", goal, "withdraw")
  );
  const sameDay = await call("getSavingsHistoryDiagnostics");
  equal(sameDay, [], "Same-day net zero should be valid");
  await call("deleteFinancialTransaction", withdraw);
  const other = await call("createSavingsGoal", {
    name: "Other goal",
    targetCentavos: 1000,
    icon: "piggy-bank",
  });
  await call(
    "createFinancialTransaction",
    draft("withdrawal", 100, "2026-12-11", goal, "withdraw-again")
  );
  await reject(
    "moving-funding-between-goals",
    "updateFinancialTransaction",
    fund,
    draft("contribution", 100, "2026-12-10", other, "fund")
  );
  await call(
    "updateFinancialTransaction",
    fund,
    draft("contribution", 100, "2026-12-09", goal, "fund")
  );
  results.push({ label: "valid-history-same-day-zero-and-corrections", valid: true });

  // Already-valid format-1/schema-3 legacy data must remain loadable and unchanged.
  await api.replace(structuredClone(legacy));
  const preserved = await payload();
  const diagnostics = await call("getSavingsHistoryDiagnostics");
  equal(diagnostics.length, 1, "Legacy deficit should be diagnosed");
  const bad = diagnostics[0].goalId;
  equal(diagnostics[0].firstInvalidDate, "2026-11-30", "Wrong first invalid date");
  equal(diagnostics[0].minimumBalanceCentavos, -1000, "Wrong deficit amount");
  await call("getLedgerSummary");
  await call("getAnalyticsSnapshot", "monthly", new Date("2026-12-12T12:00:00"));
  equal(await payload(), preserved, "Diagnostics or reads modified legacy data");
  await api.replace(await api.backup());
  equal(await payload(), preserved, "Legacy backup roundtrip changed records");
  await call("createFinancialTransaction", {
    kind: "income",
    amountCentavos: 100,
    occurredOn: "2026-12-12",
    categoryId: "income_allowance",
  });
  await call("createFinancialTransaction", {
    kind: "expense",
    amountCentavos: 50,
    occurredOn: "2026-12-12",
    categoryId: "expense_food",
  });
  await call("saveBudgetDefinition", {
    period: "daily",
    categoryId: "expense_food",
    limitCentavos: 10000,
  });
  const clean = await call("createSavingsGoal", {
    name: "Unaffected",
    targetCentavos: 1000,
    icon: "piggy-bank",
  });
  await call("createFinancialTransaction", draft("contribution", 100, "2026-12-12", clean));
  await call("updateSavingsGoal", bad, {
    name: "Legacy reviewed",
    targetCentavos: 1000,
    icon: "piggy-bank",
  });
  await reject("cannot-hide-legacy-warning", "hideSavingsGoal", bad);
  await call("archiveSavingsGoal", bad);
  await call("restoreSavingsGoal", bad);
  await reject(
    "worsen-legacy-deficit",
    "createFinancialTransaction",
    draft("withdrawal", 1, "2026-11-30", bad)
  );
  // Unchanged earlier deficit is allowed, but extending it past its old end is not.
  const funding = (await call("listFinancialTransactions")).find(
    (t) => t.goalId === bad && t.kind === "contribution"
  );
  await reject("extend-legacy-negative-interval", "updateFinancialTransaction", funding.id, {
    ...funding,
    occurredOn: "2026-12-02",
  });
  await call(
    "createFinancialTransaction",
    draft("contribution", 500, "2026-11-30", bad, "partial-correction")
  );
  let current = await call("getSavingsHistoryDiagnostics");
  equal(current[0].minimumBalanceCentavos, -500, "Partial repair should improve the deficit");
  await call(
    "createFinancialTransaction",
    draft("contribution", 1, "2026-12-15", bad, "non-worsening-future")
  );
  const legacyWithdrawal = (await call("listFinancialTransactions")).find(
    (t) => t.goalId === bad && t.kind === "withdrawal" && t.occurredOn === "2026-11-30"
  );
  await call("updateFinancialTransaction", legacyWithdrawal.id, {
    ...legacyWithdrawal,
    amountCentavos: 500,
  });
  equal(await call("getSavingsHistoryDiagnostics"), [], "Legacy repair should clear diagnostic");
  await reject(
    "cannot-reintroduce-repaired-deficit",
    "updateFinancialTransaction",
    legacyWithdrawal.id,
    { ...legacyWithdrawal, amountCentavos: 1000 }
  );
  const summary = await call("getLedgerSummary");
  equal(
    summary.totalFundsCentavos,
    summary.availableBalanceCentavos + summary.savingsBalanceCentavos,
    "Money conservation failed"
  );
  results.push({ label: "legacy-preserved-inspected-partially-and-fully-corrected", valid: true });
  results.push({ label: "unrelated-operations-and-lifecycle-remain-available", valid: true });

  // A second unchanged import permits correction by deleting the old withdrawal.
  await api.replace(structuredClone(legacy));
  const old = (await call("listFinancialTransactions")).find(
    (t) => t.goalId === bad && t.occurredOn === "2026-11-30"
  );
  await call("deleteFinancialTransaction", old.id);
  equal(
    await call("getSavingsHistoryDiagnostics"),
    [],
    "Deleting legacy withdrawal should repair history"
  );
  results.push({ label: "legacy-withdrawal-deletion-repairs-history", valid: true });
  const zero = structuredClone(legacy);
  zero.data.savingsGoals.push({
    ...zero.data.savingsGoals[0],
    id: "legacy-zero",
    name: "Legacy zero",
    targetCentavos: 1000,
    status: "active",
    hiddenAt: null,
    deletedAt: null,
  });
  const template = zero.data.transactions.find((t) => t.kind === "contribution");
  zero.data.transactions.push(
    {
      ...template,
      id: "zero-fund",
      goalId: "legacy-zero",
      kind: "contribution",
      amountCentavos: 100,
      occurredOn: "2026-12-10",
    },
    {
      ...template,
      id: "zero-withdraw",
      goalId: "legacy-zero",
      kind: "withdrawal",
      amountCentavos: 100,
      occurredOn: "2026-12-09",
    }
  );
  await api.replace(zero);
  await reject("cannot-delete-legacy-zero-balance-goal", "deleteSavingsGoal", "legacy-zero");
  const deleted = structuredClone(zero);
  const deletedGoal = deleted.data.savingsGoals.find((g) => g.id === "legacy-zero");
  deletedGoal.status = "archived";
  deletedGoal.deletedAt = deletedGoal.updatedAt;
  await api.replace(deleted);
  const tombstone = (await call("getSavingsHistoryDiagnostics")).find(
    (d) => d.goalId === "legacy-zero"
  );
  equal(tombstone.deleted, true, "Deleted legacy goals must remain diagnosable");
  const oldWithdrawal = (await call("listFinancialTransactions")).find(
    (t) => t.id === "zero-withdraw"
  );
  await call("updateFinancialTransaction", oldWithdrawal.id, {
    ...oldWithdrawal,
    occurredOn: "2026-12-10",
  });
  equal(
    (await call("getSavingsHistoryDiagnostics")).some((d) => d.goalId === "legacy-zero"),
    false,
    "Date repair of a legacy tombstone failed"
  );
  results.push({ label: "legacy-deleted-goals-remain-inspectable-and-repairable", valid: true });
  return results;
}
