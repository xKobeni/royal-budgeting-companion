const MAX_WHOLE_DIGITS = 9;
const MAX_DECIMAL_DIGITS = 2;

export type KeypadKey =
  "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "backspace" | "clear";

/**
 * Normalizes a raw user/keypad currency string without floating-point arithmetic.
 * Keeps up to 9 whole digits and up to 2 decimal places.
 */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (cleaned.length === 0) {
    return "";
  }

  const dotIndex = cleaned.indexOf(".");
  if (dotIndex === -1) {
    const whole = cleaned.slice(0, MAX_WHOLE_DIGITS);
    return whole.replace(/^0+(?=\d)/, "");
  }

  const rawWhole = cleaned.slice(0, dotIndex).slice(0, MAX_WHOLE_DIGITS);
  const whole = rawWhole.length === 0 ? "0" : rawWhole.replace(/^0+(?=\d)/, "");
  const decimals = cleaned
    .slice(dotIndex + 1)
    .replace(/\./g, "")
    .slice(0, MAX_DECIMAL_DIGITS);

  return `${whole}.${decimals}`;
}

/**
 * Applies a keypad key press onto the current string buffer safely.
 */
export function applyKeypadKey(current: string, key: KeypadKey): string {
  if (key === "clear") {
    return "";
  }
  if (key === "backspace") {
    return current.length > 0 ? current.slice(0, -1) : "";
  }
  if (key === ".") {
    if (current.includes(".")) {
      return current;
    }
    return current.length === 0 ? "0." : `${current}.`;
  }

  const dotIndex = current.indexOf(".");
  if (dotIndex !== -1) {
    const decimals = current.slice(dotIndex + 1);
    if (decimals.length >= MAX_DECIMAL_DIGITS) {
      return current;
    }
    return `${current}${key}`;
  }

  if (current === "0") {
    return key;
  }
  if (current.length >= MAX_WHOLE_DIGITS) {
    return current;
  }
  return `${current}${key}`;
}

/**
 * Converts a sanitized peso string into exact integer centavos using string parsing only.
 * Never uses floating-point multiplication.
 */
export function parseAmountStringToCentavos(value: string): number {
  const sanitized = sanitizeAmountInput(value);
  if (sanitized.length === 0) {
    return 0;
  }

  const [wholePart = "0", decimalPart = ""] = sanitized.split(".");
  const wholeNumber = Number.parseInt(wholePart || "0", 10);
  const paddedDecimal = `${decimalPart}00`.slice(0, 2);
  const centavoPart = Number.parseInt(paddedDecimal, 10);

  if (!Number.isSafeInteger(wholeNumber) || !Number.isSafeInteger(centavoPart)) {
    return 0;
  }
  return wholeNumber * 100 + centavoPart;
}

/**
 * Formats an integer-centavo amount into a Philippine Peso string (e.g. "₱1,250.00").
 */
export function formatCentavos(
  centavos: number,
  options?: {
    signed?: boolean;
    hidden?: boolean;
    symbol?: string;
  }
): string {
  const symbol = options?.symbol ?? "₱";
  if (options?.hidden) {
    return `${symbol} ••••`;
  }

  const safeCentavos = Number.isSafeInteger(centavos) ? centavos : 0;
  const isNegative = safeCentavos < 0;
  const absCentavos = Math.abs(safeCentavos);
  const whole = Math.floor(absCentavos / 100);
  const cents = absCentavos % 100;

  const formattedWhole = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const formattedCents = cents.toString().padStart(2, "0");

  const signPrefix = isNegative ? "-" : options?.signed && safeCentavos > 0 ? "+" : "";
  return `${signPrefix}${symbol}${formattedWhole}.${formattedCents}`;
}

/**
 * Formats an integer-centavo amount to an editable keypad string (omitting trailing ".00" if clean).
 */
export function centavosToInputString(centavos: number): string {
  if (!Number.isSafeInteger(centavos) || centavos <= 0) {
    return "";
  }
  const whole = Math.floor(centavos / 100);
  const cents = centavos % 100;
  if (cents === 0) {
    return whole.toString();
  }
  return `${whole}.${cents.toString().padStart(2, "0")}`;
}
