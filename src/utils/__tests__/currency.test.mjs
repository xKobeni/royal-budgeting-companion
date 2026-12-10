import assert from "node:assert/strict";
import test from "node:test";

import {
  applyKeypadKey,
  centavosToInputString,
  formatCentavos,
  parseAmountStringToCentavos,
  sanitizeAmountInput,
} from "../currency.ts";

test("parses decimal peso strings to exact integer centavos without float drift", () => {
  assert.equal(parseAmountStringToCentavos("19.99"), 1999);
  assert.equal(parseAmountStringToCentavos("100.1"), 10010);
  assert.equal(parseAmountStringToCentavos("0.05"), 5);
  assert.equal(parseAmountStringToCentavos("1250"), 125000);
  assert.equal(parseAmountStringToCentavos(".75"), 75);
  assert.equal(parseAmountStringToCentavos(""), 0);
});

test("enforces at most one decimal point and two decimal places via keypad", () => {
  let buf = "";
  for (const key of ["1", "2", ".", "3", "4", "5", ".", "9"]) {
    buf = applyKeypadKey(buf, key);
  }
  assert.equal(buf, "12.34");
  assert.equal(parseAmountStringToCentavos(buf), 1234);

  assert.equal(applyKeypadKey("", "."), "0.");
  assert.equal(applyKeypadKey("0", "5"), "5");
  assert.equal(applyKeypadKey("12.3", "backspace"), "12.");
  assert.equal(applyKeypadKey("12.34", "clear"), "");
});

test("sanitizes raw pasted inputs and formats centavos cleanly", () => {
  assert.equal(sanitizeAmountInput("00123.4567"), "123.45");
  assert.equal(formatCentavos(123456), "₱1,234.56");
  assert.equal(formatCentavos(123456, { signed: true }), "+₱1,234.56");
  assert.equal(formatCentavos(-505, { signed: true }), "-₱5.05");
  assert.equal(formatCentavos(9999, { hidden: true }), "₱ ••••");
  assert.equal(centavosToInputString(15000), "150");
  assert.equal(centavosToInputString(15050), "150.50");
});
