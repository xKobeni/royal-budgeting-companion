import assert from "node:assert/strict";
import test from "node:test";

import {
  isRbcCategoryIconName,
  RBC_CATEGORY_ICON_OPTIONS,
  resolveRbcCategoryIcon,
} from "../categoryIcons.ts";

test("curated icon catalog contains 50-80 unique options", () => {
  const ids = RBC_CATEGORY_ICON_OPTIONS.map((option) => option.id);
  assert.ok(ids.length >= 50 && ids.length <= 80);
  assert.equal(new Set(ids).size, ids.length);
});

test("legacy icon identifiers resolve to supported icons with a safe fallback", () => {
  assert.equal(resolveRbcCategoryIcon("book"), "book");
  assert.equal(resolveRbcCategoryIcon("book-open"), "book");
  assert.equal(resolveRbcCategoryIcon("piggy_bank"), "piggy-bank");
  assert.equal(resolveRbcCategoryIcon("unrecognized-legacy-icon"), "sparkles");
  assert.equal(isRbcCategoryIconName("shopping-cart"), true);
});
