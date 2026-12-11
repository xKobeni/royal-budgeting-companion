import assert from "node:assert/strict";
import test from "node:test";
import {
  blockTabSwipe,
  getTabSwipeBlocked,
  subscribeTabSwipeBlock,
  canSwipeTabs,
} from "../tabSwipe.ts";

test("nested overlays keep paging blocked until the last closes; releases are idempotent", () => {
  let changes = 0;
  const unsubscribe = subscribeTabSwipeBlock(() => changes++);
  const sheet = blockTabSwipe();
  const selector = blockTabSwipe();
  assert.equal(getTabSwipeBlocked(), true);
  selector();
  selector();
  assert.equal(getTabSwipeBlocked(), true);
  sheet();
  assert.equal(getTabSwipeBlocked(), false);
  assert.equal(changes, 4);
  unsubscribe();
});
test("tab gestures require focus and no overlay, keyboard, tutorial or data operation", () => {
  assert.equal(canSwipeTabs(false, false, false, false, true), true);
  for (let index = 0; index < 4; index++) {
    const flags = [false, false, false, false];
    flags[index] = true;
    assert.equal(canSwipeTabs(...flags, true), false);
  }
  assert.equal(canSwipeTabs(false, false, false, false, false), false);
});
