import { useId, type ReactNode, type InputHTMLAttributes, type KeyboardEvent } from "react";
import { Image } from "react-native";
import { Button } from "heroui-native/button";
import { Delete, RotateCcw } from "lucide-react-native";
import { applyKeypadKey, type KeypadKey } from "../../../../packages/shared/src/currency.ts";

export function reducedMotion() {
  return (
    document.documentElement.dataset.motion === "reduced" ||
    (document.documentElement.dataset.motion !== "full" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}
export function lightHaptic(enabled: boolean) {
  if (enabled) navigator.vibrate?.(10);
}
export function containModalFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const dialog = event.currentTarget;
  const controls = [
    ...dialog.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, [tabindex]"),
  ].filter(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(":disabled") &&
      !node.closest("[inert]") &&
      node.getAttribute("aria-disabled") !== "true" &&
      node.getClientRects().length
  );
  const tabbable = controls.filter((node) => {
    if (!(node instanceof HTMLInputElement) || node.type !== "radio" || !node.name) return true;
    const group = controls.filter(
      (candidate): candidate is HTMLInputElement =>
        candidate instanceof HTMLInputElement &&
        candidate.type === "radio" &&
        candidate.name === node.name &&
        candidate.form === node.form
    );
    return node === (group.find((radio) => radio.checked) ?? group[0]);
  });
  const first = tabbable[0];
  const last = tabbable.at(-1);
  const current = document.activeElement;
  if (first && last && (!dialog.contains(current) || current === (event.shiftKey ? first : last))) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

export function Crest({ size = 44 }: { size?: number }) {
  return (
    <Image
      source={require("../../../../assets/branding/school-logo.png")}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="Official school crest"
    />
  );
}
export function Primary({
  children,
  onPress,
  disabled = false,
  size = "lg",
  variant = "primary",
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
}) {
  return (
    <Button
      onPress={onPress}
      isDisabled={disabled}
      animation="disable-all"
      variant={variant}
      className="w-full rbc-primary"
      style={{
        backgroundColor:
          variant === "primary"
            ? "var(--purple)"
            : variant === "danger"
              ? "var(--expense)"
              : variant === "secondary"
                ? "var(--secondary)"
                : "transparent",
        minHeight: size === "sm" ? 44 : size === "md" ? 48 : 52,
        borderRadius: size === "sm" ? 12 : 16,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: "var(--line)",
      }}
    >
      <Button.Label
        style={{
          color:
            variant === "primary"
              ? "var(--button-ink)"
              : variant === "danger"
                ? "var(--danger-ink)"
                : "var(--ink)",
          fontFamily: "PlusJakartaSans_600SemiBold",
          fontSize: 15,
          lineHeight: 20,
        }}
      >
        {children}
      </Button.Label>
    </Button>
  );
}

export function RbcSegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="rbc-segments" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function RbcTextField({
  label,
  hint,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <label className="rbc-field">
      {label}
      <input {...props} aria-invalid={!!error} aria-describedby={hint || error ? id : undefined} />
      {(hint || error) && (
        <small id={id} className={error ? "rbc-form-error" : undefined}>
          {error || hint}
        </small>
      )}
    </label>
  );
}

export function StartingBalance({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="rbc-starting-balance">
      <div className="rbc-field-label">Starting available balance (optional)</div>
      <p>Enter an amount now, or leave it blank to skip.</p>
      <div className="rbc-amount-display">
        <div>
          <span>Starting balance</span>
          <button
            type="button"
            disabled={disabled || !value}
            onClick={() => onChange("")}
            aria-label="Clear amount"
          >
            <RotateCcw size={13} color="currentColor" />
            Clear
          </button>
        </div>
        <label>
          <span>₱</span>
          <input
            style={{ width: `${Math.max(value.length || 4, 4)}ch` }}
            aria-label="Starting available balance"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
          />
        </label>
      </div>
      <div className="rbc-keypad" role="group" aria-label="Numeric keypad">
        {(["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "backspace"] as KeypadKey[]).map(
          (key) => (
            <button
              type="button"
              key={key}
              disabled={disabled}
              aria-label={key === "backspace" ? "Backspace" : key === "." ? "Decimal point" : key}
              onClick={() => onChange(applyKeypadKey(value, key))}
            >
              {key === "backspace" ? <Delete size={20} color="currentColor" /> : key}
            </button>
          )
        )}
      </div>
    </div>
  );
}

export function RbcProgressBar({
  percent,
  label,
  height = 10,
}: {
  percent: number;
  label: string;
  height?: number;
}) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  return (
    <div
      className="rbc-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      style={{ height }}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}
export function Brand() {
  return (
    <div className="rbc-brand">
      <div className="rbc-crest">
        <Crest />
      </div>
      <span>
        <strong>RBC</strong>
        <small>Royal Budgeting Companion</small>
      </span>
    </div>
  );
}
