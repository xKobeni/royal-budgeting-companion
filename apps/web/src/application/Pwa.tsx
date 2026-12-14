import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { RbcButton, RbcCard, RbcSectionHeader } from "./components";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type CacheStatus = "preparing" | "cached" | "ready" | "failed" | "unsupported";
type PwaState = {
  online: boolean;
  update: boolean;
  cache: CacheStatus;
  install: (() => void) | null;
  standalone: boolean;
  retry: () => void;
};
const PwaContext = createContext<PwaState | null>(null);

export function PwaProvider({ children }: { children: ReactNode }) {
  const enabled = typeof document !== "undefined" && !!document.querySelector('meta[name="rbc-pwa"]');
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [standalone, setStandalone] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [cache, setCache] = useState<CacheStatus>("preparing");
  const [update, setUpdate] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const displayMode = matchMedia("(display-mode: standalone)");
    const syncDisplay = () => setStandalone(displayMode.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const installed = () => { setStandalone(true); setPrompt(null); };
    const syncNetwork = () => setOnline(navigator.onLine);
    syncDisplay();
    syncNetwork();
    displayMode.addEventListener("change", syncDisplay);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);
    return () => {
      displayMode.removeEventListener("change", syncDisplay);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    if (!window.isSecureContext || !("serviceWorker" in navigator)) {
      setCache("unsupported");
      return;
    }
    let alive = true;
    let registration: ServiceWorkerRegistration | undefined;
    let watching: ServiceWorker | null = null;
    let lastCheck = Date.now();
    const workers = navigator.serviceWorker;
    const sync = () => {
      if (!alive || !registration) return;
      setUpdate(!!(registration.active && registration.waiting));
      if (registration.active?.state === "activated") {
        setCache(workers.controller ? "ready" : "cached");
      } else if (watching?.state === "redundant" || (!registration.installing && !registration.waiting && !registration.active)) {
        setCache("failed");
      } else {
        setCache("preparing");
      }
    };
    const watchInstall = () => {
      watching?.removeEventListener("statechange", sync);
      watching = registration?.installing ?? registration?.waiting ?? registration?.active ?? null;
      watching?.addEventListener("statechange", sync);
      sync();
    };
    const checkUpdate = () => {
      if (!registration || !navigator.onLine || document.visibilityState !== "visible" || Date.now() - lastCheck < 60000) return;
      lastCheck = Date.now();
      void registration.update().catch(() => {});
    };
    setCache("preparing");
    void workers.register("/sw.js", { scope: "/", updateViaCache: "none" }).then((value) => {
      if (!alive) return;
      registration = value;
      value.addEventListener("updatefound", watchInstall);
      watchInstall();
    }).catch(() => { if (alive) setCache("failed"); });
    workers.addEventListener("controllerchange", sync);
    document.addEventListener("visibilitychange", checkUpdate);
    window.addEventListener("online", checkUpdate);
    return () => {
      alive = false;
      registration?.removeEventListener("updatefound", watchInstall);
      watching?.removeEventListener("statechange", sync);
      workers.removeEventListener("controllerchange", sync);
      document.removeEventListener("visibilitychange", checkUpdate);
      window.removeEventListener("online", checkUpdate);
    };
  }, [enabled, attempt]);

  function install() {
    if (!prompt) return;
    const request = prompt;
    setPrompt(null);
    void request.prompt().then(() => request.userChoice).then(({ outcome }) => {
      if (outcome === "accepted") setStandalone(true);
    }).catch(() => {});
  }

  return <PwaContext.Provider value={enabled ? {
    online, update, cache, standalone, retry: () => setAttempt((value) => value + 1),
    install: prompt && !standalone && online ? install : null,
  } : null}>{children}</PwaContext.Provider>;
}

export function PwaNotice() {
  const pwa = useContext(PwaContext);
  if (!pwa || (pwa.online && !pwa.update)) return null;
  return (
    <RbcCard variant="muted" className="rbc-pwa-notice" role="status">
      {!pwa.online && <p>{pwa.cache === "ready"
        ? "Offline. You can keep working with your local records."
        : "Offline. Reload if the offline copy is ready, or reconnect to finish setup."}</p>}
      {pwa.update && <p>An RBC update is ready. Finish any edits, then close all RBC tabs and app windows and reopen RBC.</p>}
    </RbcCard>
  );
}

export function PwaSettings() {
  const pwa = useContext(PwaContext);
  if (!pwa) return null;
  const descriptions: Record<CacheStatus, string> = {
    preparing: "Preparing offline access. Keep RBC open while its files download.",
    cached: "Offline files are ready. Reload this tab once to enable offline navigation here.",
    ready: "Offline access is ready in this tab.",
    failed: "Offline setup could not finish. Reconnect and try again.",
    unsupported: "Offline installation requires a supported browser on HTTPS or localhost.",
  };
  return (
    <section className="rbc-financial-stack">
      <RbcSectionHeader title="Install and offline" />
      <RbcCard className="rbc-financial-stack">
        <p role="status">{descriptions[pwa.cache]}</p>
        {pwa.cache === "cached" && <RbcButton label="Reload for offline access" variant="secondary"
          size="sm" onPress={() => window.location.reload()} />}
        {pwa.cache === "failed" && pwa.online && <RbcButton label="Retry offline setup" variant="secondary"
          size="sm" onPress={pwa.retry} />}
        {pwa.standalone ? <p>RBC is installed.</p> : (
          <>
            {pwa.install ? <RbcButton label="Install RBC" size="sm" onPress={pwa.install} />
              : <small>Use your browser’s install menu when it is available.</small>}
            <details>
              <summary>Install on iPhone or iPad</summary>
              <small>Open RBC in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if offered, then tap Add.</small>
            </details>
          </>
        )}
      </RbcCard>
    </section>
  );
}
