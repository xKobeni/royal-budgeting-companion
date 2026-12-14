import { useEffect } from "react";
import { openFinancialRepository } from "../storage/financialRepository";
import * as codec from "../../../../packages/shared/src/backup.ts";
import { runHistoricalOracle as runScenario } from "../../../../tests/parity/historicalOracle.mjs";
import { runSavingsIntegrity } from "../../../../tests/parity/savingsIntegrity.mjs";
declare global {
  interface Window {
    rbcRepositoryLab?: {
      open: typeof openFinancialRepository;
      codec: typeof codec;
      runScenario: (api: unknown, legacy: unknown) => Promise<unknown>;
      runSavingsIntegrity: (api: unknown, legacy: unknown) => Promise<unknown>;
    };
  }
}
export default function RepositoryLab() {
  useEffect(() => {
    window.rbcRepositoryLab = {
      open: openFinancialRepository,
      codec,
      runScenario,
      runSavingsIntegrity,
    };
    return () => {
      delete window.rbcRepositoryLab;
    };
  }, []);
  return (
    <main style={{ padding: 32 }}>
      <h1>Financial repository validation</h1>
      <p>
        Technical test harness only. Automated tests use isolated synthetic databases. No financial
        application UI or file import/export is implemented here.
      </p>
    </main>
  );
}
