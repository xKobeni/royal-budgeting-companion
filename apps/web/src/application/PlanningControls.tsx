import { useRef, useState, type ReactNode } from "react";
import { parseAmountStringToCentavos } from "../../../../packages/shared/src/currency.ts";
import { assertValidAmount } from "../../../../packages/shared/src/ledger.ts";
import { RbcButton, RbcDialog, RbcTextField } from "./components";

export function parsePesoAmount(value: string) {
  const amount = value.trim();
  if (!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)) {
    throw new Error("Enter a peso amount with up to nine whole digits and two decimal places.");
  }
  const centavos = parseAmountStringToCentavos(amount);
  assertValidAmount(centavos);
  return centavos;
}

export function RbcAmountField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="rbc-transaction-form-amount">
      <RbcTextField
        label={label}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <span aria-hidden="true">₱</span>
    </div>
  );
}

export function useFinancialAction() {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (operation: () => Promise<void>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "This change could not be saved.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function PlanError({ error }: { error: string }) {
  return (
    error && (
      <p className="rbc-form-error" role="alert">
        {error}
      </p>
    )
  );
}

export function PlanConfirmation({
  title,
  description,
  label,
  onClose,
  onConfirm,
  children,
  destructive,
}: {
  title: string;
  description: string;
  label: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  children?: ReactNode;
  destructive?: boolean;
}) {
  const { busy, error, run } = useFinancialAction();
  return (
    <RbcDialog
      open
      title={title}
      description={description}
      onClose={onClose}
      closeDisabled={busy}
      footer={(dismiss) => (
        <div className="rbc-financial-pair">
          <RbcButton label="Cancel" variant="secondary" disabled={busy} onPress={dismiss} />
          <RbcButton
            label={busy ? "Saving…" : label}
            variant={destructive ? "danger" : "primary"}
            disabled={busy}
            onPress={() => void run(onConfirm)}
          />
        </div>
      )}
    >
      {children}
      <PlanError error={error} />
    </RbcDialog>
  );
}
