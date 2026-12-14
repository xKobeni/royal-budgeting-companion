import { runScenario } from "./scenario.mjs";

// 07C.1 expectation, not a rewritten golden file. The original scenario's one
// historical withdrawal now rejects. Load its frozen legacy rows through the
// unchanged backup path so all remaining original observations can still match.
export async function runHistoricalOracle(api, legacy) {
  const differences = [];
  const payload = async () => {
    const { exportedAt, ...data } = await api.backup();
    return JSON.stringify(data);
  };
  const adapted = {
    ...api,
    call: async (name, ...args) => {
      const draft = args[0];
      if (
        name !== "createFinancialTransaction" ||
        draft.kind !== "withdrawal" ||
        draft.occurredOn !== "2026-11-30" ||
        draft.amountCentavos !== 1000 ||
        draft.goalId !== legacy.transaction.goalId
      )
        return api.call(name, ...args);
      if (differences.length) throw new Error("Unexpected repeated oracle exception");
      const before = await payload();
      let error;
      try {
        await api.call(name, ...args);
      } catch (failure) {
        error = failure;
      }
      if (error?.name !== "HistoricalSavingsError")
        throw new Error("Expected the approved historical rejection");
      if (before !== (await payload()))
        throw new Error("Historical rejection changed stored records");
      const backup = await api.backup();
      backup.data.transactions.push(structuredClone(legacy.transaction));
      backup.data.savingsGoals = backup.data.savingsGoals.map((g) =>
        g.id === legacy.goal.id ? structuredClone(legacy.goal) : g
      );
      await api.replace(backup);
      differences.push({
        operation: "withdrawal-before-funding",
        result: "rejected",
        legacyLoadedViaBackup: true,
      });
      return api.call("getLedgerSummary");
    },
  };
  return { trace: await runScenario(adapted), differences };
}
