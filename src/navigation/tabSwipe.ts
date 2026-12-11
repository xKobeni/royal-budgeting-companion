const blockers = new Set<symbol>();
const listeners = new Set<() => void>();
export const getTabSwipeBlocked = () => blockers.size > 0;
export function subscribeTabSwipeBlock(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function blockTabSwipe(): () => void {
  const token = Symbol();
  blockers.add(token);
  listeners.forEach((listener) => listener());
  return () => {
    if (blockers.delete(token)) listeners.forEach((listener) => listener());
  };
}
export function canSwipeTabs(
  blocked: boolean,
  keyboard: boolean,
  tutorial: boolean,
  operation: boolean,
  focused: boolean
): boolean {
  return focused && !blocked && !keyboard && !tutorial && !operation;
}
