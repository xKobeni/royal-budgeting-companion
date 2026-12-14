// The same fixture executes against the pre-extraction SQLite baseline and both adapters.
export async function runScenario(api) {
  const RealDate = Date;
  const random = Math.random;
  let instant = "2026-12-12T12:00:00.000Z";
  let seed = 0;
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [instant]));
    }
    static now() {
      return new RealDate(instant).getTime();
    }
  };
  Math.random = () => ++seed / 1000;
  const trace = [];
  const call = (name, ...args) => api.call(name, ...args);
  const record = async (label) =>
    trace.push({
      label,
      backup: await api.backup(),
      summary: await call("getLedgerSummary"),
      analytics: await call("getAnalyticsSnapshot", "monthly", new Date()),
    });
  const reject = async (label, name, ...args) => {
    const before = JSON.stringify(await api.backup());
    let rejected = false;
    try {
      await call(name, ...args);
    } catch {
      rejected = true;
    }
    if (!rejected || before !== JSON.stringify(await api.backup()))
      throw new Error(`Expected atomic rejection: ${label}`);
    trace.push({ label, rejected });
  };
  try {
    await record("empty");
    const defaults = {
      version: 3,
      onboardingComplete: true,
      role: "student",
      preferredName: "Synthetic",
      preferredBudgetPeriod: "monthly",
      appearance: "light",
      hideBalances: false,
      hapticsEnabled: true,
      motionPreference: "system",
      tutorialCompleted: false,
      tutorialDismissed: false,
      pendingStartingBalance: {
        sourceId: "rbc-initial-balance-v1",
        centavos: 100000,
        imported: false,
      },
    };
    await api.initialize(defaults);
    await api.initialize(defaults);
    await record("opening-once");
    const category = await call("createFinancialCategory", {
      kind: "expense",
      name: "Fixture",
      icon: "book",
      tone: "purple",
      expenseClassification: "needs",
    });
    await reject("duplicate-category", "createFinancialCategory", {
      kind: "expense",
      name: " fixture ",
      icon: "book",
      tone: "purple",
    });
    const goal = await call("createSavingsGoal", {
      name: "Fixture goal",
      targetCentavos: 20000,
      icon: "piggy-bank",
      targetDate: "2027-01-01",
    });
    const draft = (kind, amountCentavos, occurredOn = "2026-12-12") => ({
      kind,
      amountCentavos,
      occurredOn,
      ...(kind === "income"
        ? { categoryId: "income_allowance" }
        : kind === "expense"
          ? { categoryId: category }
          : { goalId: goal }),
    });
    await call("createFinancialTransaction", { ...draft("income", 50050), note: "income" });
    await call("createFinancialTransaction", { ...draft("expense", 3050), note: "expense" });
    const expenseId = (await call("listFinancialTransactions")).find(
      (t) => t.note === "expense"
    ).id;
    await call("updateFinancialTransaction", expenseId, {
      ...draft("expense", 4050),
      note: "edited",
    });
    await call("createFinancialTransaction", {
      ...draft("contribution", 20000),
      note: "contribution",
    });
    await call("hideSavingsGoal", goal);
    await call("restoreSavingsGoal", goal);
    await call("createFinancialTransaction", draft("withdrawal", 5000));
    await reject("excess-withdrawal", "createFinancialTransaction", draft("withdrawal", 99999));
    const contribution = (await call("listFinancialTransactions")).find(
      (t) => t.note === "contribution"
    ).id;
    await reject("delete-funded-contribution", "deleteFinancialTransaction", contribution);
    await reject("delete-funded-goal", "deleteSavingsGoal", goal);
    await call("updateFinancialTransaction", contribution, {
      ...draft("contribution", 25000, "2026-12-01"),
      note: "backdated",
    });
    // Characterizes the native aggregate-only rule: historical negative prefixes are accepted.
    await call("createFinancialTransaction", draft("withdrawal", 1000, "2026-11-30"));
    await call("archiveFinancialCategory", category);
    await call("updateFinancialTransaction", expenseId, {
      ...draft("expense", 5050),
      note: "archived-reference",
    });
    await reject("new-archived-category", "createFinancialTransaction", draft("expense", 100));
    await call("restoreFinancialCategory", category);
    await call("updateFinancialCategory", category, {
      kind: "expense",
      name: "Renamed",
      icon: "book",
      tone: "blue",
    });
    await call("saveBudgetDefinition", {
      period: "monthly",
      categoryId: category,
      limitCentavos: 10000,
    });
    let budget = (await call("listBudgetUsage", "monthly"))[0];
    await reject("duplicate-budget", "saveBudgetDefinition", {
      period: "monthly",
      categoryId: category,
      limitCentavos: 10000,
    });
    await call(
      "saveBudgetDefinition",
      { period: "monthly", categoryId: category, limitCentavos: 12000 },
      budget.id
    );
    instant = "2026-12-13T12:00:00.000Z";
    await call(
      "saveBudgetDefinition",
      { period: "monthly", categoryId: category, limitCentavos: 15000 },
      budget.id
    );
    await call("saveBudgetDefinition", { period: "daily", categoryId: null, limitCentavos: 1000 });
    await call("saveBudgetDefinition", {
      period: "weekly",
      categoryId: null,
      limitCentavos: 10000,
    });
    await record("revisions-and-savings");
    for (const period of ["daily", "weekly", "monthly"])
      for (const day of ["2026-12-12", "2026-12-13", "2027-01-01", "2028-02-29"]) {
        trace.push({
          label: `${period}:${day}`,
          analytics: await call("getAnalyticsSnapshot", period, new Date(`${day}T12:00:00`)),
        });
      }
    for (const amount of [0, -1, 1.5, 100000000000, Number.MAX_SAFE_INTEGER + 1])
      await reject(`invalid:${amount}`, "createFinancialTransaction", draft("income", amount));
    await reject("invalid-date", "createFinancialTransaction", draft("income", 100, "2026-02-30"));
    await reject(
      "edit-opening",
      "updateFinancialTransaction",
      "opening:rbc-initial-balance-v1",
      draft("income", 100)
    );
    await reject("delete-opening", "deleteFinancialTransaction", "opening:rbc-initial-balance-v1");
    await call("deleteFinancialTransaction", expenseId);
    budget = (await call("listBudgetUsage", "monthly"))[0];
    await call("removeBudgetDefinition", budget.id);
    await call("archiveSavingsGoal", goal);
    await call("restoreSavingsGoal", goal);
    const saved = await api.backup();
    await api.replace(saved);
    await api.replace(saved);
    await record("roundtrip");
    return trace;
  } finally {
    globalThis.Date = RealDate;
    Math.random = random;
  }
}
