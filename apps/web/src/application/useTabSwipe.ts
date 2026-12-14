import { useRef, type TouchEvent } from "react";

const controls =
  "a,button,input,select,textarea,summary,[contenteditable],[role=button],[role=slider],[role=scrollbar],nav,dialog,svg,[data-tab-swipe-ignore]";
const textEntry =
  "textarea,[contenteditable],input:not([type=radio]):not([type=checkbox]):not([type=button])";
const browserEdge = 24;
const axisThreshold = 12;
const swipeDistance = 56;

interface Gesture {
  id: number;
  tab: number;
  x: number;
  y: number;
}

function blocked(target: EventTarget, boundary: HTMLElement) {
  if (!(target instanceof Element) || target.closest(controls)) return true;
  if (document.querySelector("dialog[open]") || document.activeElement?.matches(textEntry))
    return true;
  if (window.getSelection()?.isCollapsed === false) return true;

  // Leave horizontally scrollable controls and rails to the browser.
  for (
    let element: Element | null = target;
    element && element !== boundary;
    element = element.parentElement
  ) {
    if (
      element.scrollWidth > element.clientWidth + 1 &&
      /^(auto|scroll)$/.test(getComputedStyle(element).overflowX)
    )
      return true;
  }
  return false;
}

export function useTabSwipe(activeTab: number, count: number, onSwitch: (index: number) => void) {
  const gesture = useRef<Gesture | null>(null);
  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      gesture.current = null;
      if (activeTab < 0 || event.touches.length !== 1 || blocked(event.target, event.currentTarget))
        return;
      const touch = event.touches[0];
      if (
        touch.clientX < browserEdge ||
        touch.clientX > document.documentElement.clientWidth - browserEdge
      )
        return;
      gesture.current = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        tab: activeTab,
      };
    },
    onTouchMove(event: TouchEvent<HTMLElement>) {
      const start = gesture.current;
      if (!start) return;
      const touch = event.touches[0];
      if (
        event.touches.length !== 1 ||
        touch.identifier !== start.id ||
        Math.abs(touch.clientY - start.y) >=
          Math.max(axisThreshold, Math.abs(touch.clientX - start.x) * 0.8)
      ) {
        gesture.current = null;
      }
    },
    onTouchCancel() {
      gesture.current = null;
    },
    onTouchEnd(event: TouchEvent<HTMLElement>) {
      const start = gesture.current;
      gesture.current = null;
      if (
        !start ||
        start.tab !== activeTab ||
        event.touches.length ||
        blocked(event.target, event.currentTarget)
      )
        return;
      const touch = Array.from(event.changedTouches).find(
        (candidate) => candidate.identifier === start.id
      );
      if (!touch) return;
      const horizontal = touch.clientX - start.x;
      const vertical = touch.clientY - start.y;
      if (Math.abs(horizontal) < Math.max(swipeDistance, Math.abs(vertical) * 1.25)) return;
      const next = activeTab + (horizontal < 0 ? 1 : -1);
      if (next >= 0 && next < count) onSwitch(next);
    },
  };
}
