import assert from "node:assert/strict";
import test from "node:test";

import { getSelectListHeight } from "../selectListSizing.ts";

test("selector list sizes to fewer than five option rows", () => {
  assert.equal(getSelectListHeight(4, 500), 214);
});

test("selector list fits exactly five rows before scrolling", () => {
  assert.equal(getSelectListHeight(5, 500), 268);
});

test("selector list caps longer lists at five rows and available safe space", () => {
  assert.equal(getSelectListHeight(6, 500), 268);
  assert.equal(getSelectListHeight(6, 160), 160);
});
