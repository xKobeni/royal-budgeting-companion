export function subscribeInvalidation(
  onChange: () => void,
  key = "rbc.phase07b.invalidation"
): {
  publish: () => void;
  close: () => void;
} {
  let channel: BroadcastChannel | undefined;
  try {
    if (typeof BroadcastChannel !== "undefined") channel = new BroadcastChannel(key);
  } catch {
    /* Fall back to storage events and focus. */
  }
  if (channel) channel.onmessage = onChange;
  const storage = (event: StorageEvent) => {
    if (event.key === key) onChange();
  };
  const visible = () => {
    if (document.visibilityState === "visible") onChange();
  };
  window.addEventListener("storage", storage);
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", visible);
  // WebKit may defer storage events in a background tab. This fallback is
  // advisory only; every mutation still checks the durable generation in IDB.
  const poll = channel ? undefined : window.setInterval(onChange, 1500);
  return {
    publish() {
      try {
        channel?.postMessage("changed");
      } catch {
        /* A closed transport cannot undo a committed write. */
      }
      // No financial data in notifications. Storage may be disabled independently of IDB.
      try {
        localStorage.setItem(key, crypto.randomUUID());
      } catch {
        /* DB generation checks still enforce correctness. */
      }
    },
    close() {
      if (poll !== undefined) window.clearInterval(poll);
      channel?.close();
      window.removeEventListener("storage", storage);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", visible);
    },
  };
}
