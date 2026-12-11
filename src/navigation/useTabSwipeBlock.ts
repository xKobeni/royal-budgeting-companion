import { useCallback, useEffect, useRef } from "react";
import { blockTabSwipe } from "./tabSwipe";
export function useTabSwipeBlock(blocked: boolean): void {
  useEffect(() => (blocked ? blockTabSwipe() : undefined), [blocked]);
}

export function useTabSwipeTouchGuard() {
  const release = useRef<(() => void) | null>(null);
  const finish = useCallback(() => {
    release.current?.();
    release.current = null;
  }, []);
  useEffect(() => finish, [finish]);
  return {
    onTouchStart: () => {
      release.current ??= blockTabSwipe();
    },
    onTouchEnd: finish,
    onTouchCancel: finish,
  };
}
