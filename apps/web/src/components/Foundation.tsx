import { useCallback, useEffect, useRef, useState } from "react";
import { Link, usePathname } from "expo-router";
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Button } from "heroui-native/button";
import { Input } from "heroui-native/input";
import { Card } from "heroui-native/card";
import { View, Text, Image } from "react-native";
import { ArrowUpRight, FlaskConical, House, ShieldCheck, Wallet, X } from "lucide-react-native";
import { Uniwind } from "uniwind";
import * as proof from "../storage/proofDatabase";
import type { Appearance, Snapshot } from "../storage/proofDatabase";

declare global {
  interface Window {
    rbcProof?: typeof proof;
  }
}

export default function Foundation() {
  const [fonts, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState("Opening the synthetic browser database…");
  const [failed, setFailed] = useState(false);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [date, setDate] = useState("2026-12-12");
  const [note, setNote] = useState("");
  const [motionDraft, setMotionDraft] = useState(false);
  const [requestingStorage, setRequestingStorage] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [overlay, setOverlay] = useState(false);
  const [storageStatus, setStorageStatus] = useState(
    "Browser retention is best effort. Keep backups of important records."
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const resetTrigger = useRef<HTMLButtonElement>(null);
  const database = useRef<proof.ProofDatabase | null>(null);
  const generation = useRef<number | null>(null);
  const signals = useRef<ReturnType<typeof proof.subscribeInvalidation> | null>(null);
  const pathname = usePathname();
  const refresh = useCallback(async () => {
    const db = database.current;
    if (!db) return;
    const next = await db.snapshot();
    if (generation.current !== null && generation.current !== next.state.generation) {
      setStale(true);
      setMessage("This tab is out of date after a reset. Reload before writing.");
    }
    setSnapshot(next);
    return next;
  }, []);
  useEffect(() => {
    let active = true;
    window.rbcProof = proof; // Deliberate test API: this whole package is a synthetic proof, not production finance.
    const invalidation = proof.subscribeInvalidation(() => {
      void refresh().catch((error) => {
        if (active) {
          setFailed(true);
          setMessage(proof.storageMessage(error));
        }
      });
    });
    signals.current = invalidation;
    proof
      .openDatabase(
        undefined,
        undefined,
        () => {
          if (active) setMessage("Upgrade blocked. Close other foundation tabs to continue.");
        },
        () => {
          if (active) {
            setStale(true);
            setMessage("Database version changed. Reload this tab.");
          }
        }
      )
      .then(async (connection) => {
        if (!active) {
          connection.close();
          return;
        }
        const db = new proof.ProofDatabase(connection);
        database.current = db;
        const next = await db.snapshot();
        if (!active) return;
        generation.current = next.state.generation;
        setSnapshot(next);
        setNote(next.preferences.note);
        setFailed(false);
        setStale(false);
        setMessage("Browser database ready. Synthetic data only.");
      })
      .catch((error) => {
        if (active) {
          setFailed(true);
          setMessage(proof.storageMessage(error));
        }
      });
    return () => {
      active = false;
      invalidation.close();
      database.current?.close();
      database.current = null;
      delete window.rbcProof;
    };
  }, [attempt, refresh]);
  useEffect(() => {
    const appearance = snapshot?.preferences.appearance ?? "light";
    Uniwind.setTheme(appearance);
    document.documentElement.dataset.appearance = appearance;
    document.documentElement.dataset.motion = snapshot?.preferences.reducedMotion
      ? "reduced"
      : "system";
  }, [snapshot?.preferences.appearance, snapshot?.preferences.reducedMotion]);
  useEffect(() => {
    setMotionDraft(snapshot?.preferences.reducedMotion ?? false);
  }, [snapshot?.preferences.reducedMotion]);
  useEffect(() => {
    if (!overlay) {
      dialog.current?.close();
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [overlay]);

  async function run(
    action: (db: proof.ProofDatabase, expected: number) => Promise<void>,
    success: string,
    reset = false
  ) {
    if (busy || stale || !database.current || generation.current === null) return;
    setBusy(true);
    try {
      await action(database.current, generation.current);
      if (reset) {
        const next = await database.current.snapshot();
        generation.current = next.state.generation;
        setStale(false);
        setNote("");
        setConfirmation("");
        setOverlay(false);
      }
      await refresh();
      signals.current?.publish();
      setMessage(success);
    } catch (error) {
      setMotionDraft(snapshot?.preferences.reducedMotion ?? false);
      if (error instanceof DOMException && error.name === "StaleWriterError") setStale(true);
      setMessage(proof.storageMessage(error));
    } finally {
      setBusy(false);
    }
  }
  const disabled = busy || stale || failed || !snapshot;
  const sum = snapshot?.entries.reduce((total, entry) => total + entry.amountCentavos, 0) ?? 0;
  const total = Number.isSafeInteger(sum)
    ? new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(sum / 100)
    : "Amount exceeds safe range";
  if (!fonts && !fontError)
    return (
      <main className="loading" aria-live="polite">
        Loading RBC fonts…
      </main>
    );
  return (
    <div className="app-shell">
      <header className="mobile-header">
        <Link href="/proof" className="brand">
          <Image
            source={require("../../../../assets/branding/school-logo.png")}
            style={{ width: 43, height: 43 }}
            accessibilityLabel="Royal British College crest"
          />
          <span>
            <strong>RBC</strong>
            <small>Royal Budgeting Companion</small>
          </span>
        </Link>
        <span className="phase-badge">Web foundation · 07B</span>
      </header>
      <main className="workspace">
        <section className="intro">
          <div className="eyebrow">A LITTLE CLARITY, EVERY DAY</div>
          <h1>
            A space for your
            <br />
            <em>financial peace of mind.</em>
          </h1>
          <p>
            This is RBC’s browser foundation. Explore the design and test local persistence with
            fictional data.
          </p>
        </section>
        <aside className="test-banner">
          <FlaskConical size={19} />
          <span>
            <strong>Synthetic test data only.</strong> This foundation is not a completed budgeting
            app. No Android records are imported.
          </span>
        </aside>
        <div className="content-grid">
          <section className="main-column" aria-label="Financial demonstration">
            <View className="rounded-3xl bg-surface p-1">
              <Card className="summary-card">
                <div className="summary-top">
                  <span>
                    <Wallet size={19} /> Test ledger balance
                  </span>
                  <span className="demo-pill">DEMONSTRATION</span>
                </div>
                <div className="balance" data-testid="balance">
                  {total}
                </div>
                <p className="summary-note">Derived from committed integer-centavo test records.</p>
                <div className="summary-bottom">
                  <span>
                    <b data-testid="record-count">{snapshot?.entries.length ?? 0}</b> synthetic
                    records
                  </span>
                  <span>PHP · Local only</span>
                </div>
              </Card>
            </View>
            <section className="panel">
              <div className="section-heading">
                <h2>Try a local write</h2>
                <ArrowUpRight size={20} />
              </div>
              <p>
                Add exactly ₱100.50 to the synthetic ledger. Success appears after the IndexedDB
                transaction commits.
              </p>
              <label className="field-label" htmlFor="record-date">
                Test record date
              </label>
              <input
                id="record-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                required
              />
              <div className="actions">
                <Button
                  isDisabled={disabled || !date}
                  onPress={() =>
                    void run(
                      (db, expected) =>
                        db.appendBatch(
                          [{ id: crypto.randomUUID(), amountCentavos: 10050, occurredOn: date }],
                          expected
                        ),
                      "Test record committed to browser storage."
                    )
                  }
                >
                  <Button.Label>Add test record</Button.Label>
                </Button>
                <button
                  disabled={disabled}
                  className="secondary"
                  onClick={() => {
                    const id = crypto.randomUUID();
                    void run(
                      (db, expected) =>
                        db.appendBatch(
                          [
                            { id, amountCentavos: 1, occurredOn: "2026-12-12" },
                            { id, amountCentavos: 2, occurredOn: "2026-12-12" },
                          ],
                          expected
                        ),
                      "Unexpected duplicate success"
                    );
                  }}
                >
                  Test rollback
                </button>
              </div>
              <div
                role="status"
                aria-live="polite"
                className={failed || stale ? "status error" : "status"}
              >
                {message}
              </div>
              {failed && (
                <button onClick={() => setAttempt((value) => value + 1)}>
                  Retry initialization
                </button>
              )}
              {stale && <button onClick={() => location.reload()}>Reload this tab</button>}
            </section>
          </section>
          <section className="panel preferences" aria-labelledby="preferences-heading">
            <div className="section-heading">
              <h2 id="preferences-heading">Make yourself at home</h2>
              <ShieldCheck size={20} />
            </div>
            <p>Your preferences stay in this browser’s test database.</p>
            <label className="field-label" htmlFor="appearance">
              Appearance
            </label>
            <select
              id="appearance"
              disabled={disabled}
              value={snapshot?.preferences.appearance ?? "light"}
              onChange={(event) => {
                const appearance = event.target.value as Appearance;
                if (snapshot)
                  void run(
                    (db, expected) =>
                      db.savePreferences({ ...snapshot.preferences, appearance }, expected),
                    "Appearance preference committed."
                  );
              }}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
            <label className="check-row">
              <input
                type="checkbox"
                disabled={disabled}
                checked={motionDraft}
                onChange={(event) => {
                  const reducedMotion = event.target.checked;
                  setMotionDraft(reducedMotion);
                  if (snapshot)
                    void run(
                      (db, expected) =>
                        db.savePreferences({ ...snapshot.preferences, reducedMotion }, expected),
                      "Motion preference committed."
                    );
                }}
              />{" "}
              Reduce decorative motion
            </label>
            <label className="field-label" htmlFor="test-note">
              Test note
            </label>
            <Input
              nativeID="test-note"
              accessibilityLabel="Test note"
              value={note}
              maxLength={200}
              onChangeText={setNote}
              placeholder="A fictional note"
              className="w-full"
              style={{ fontFamily: "PlusJakartaSans_400Regular" }}
            />
            <button
              className="secondary full-width"
              disabled={disabled}
              onClick={() => {
                if (snapshot)
                  void run(
                    (db, expected) =>
                      db.savePreferences({ ...snapshot.preferences, note }, expected),
                    "Test preferences committed."
                  );
              }}
            >
              Save test preferences
            </button>
            <div className="storage-note">
              <ShieldCheck size={21} />
              <p>{storageStatus}</p>
            </div>
            <button
              className="text-action"
              disabled={requestingStorage}
              onClick={async () => {
                let timer: ReturnType<typeof setTimeout> | undefined;
                setRequestingStorage(true);
                setStorageStatus(
                  "Requesting persistent storage. Respond to any browser permission prompt."
                );
                try {
                  const manager = navigator.storage;
                  if (!manager?.persist) {
                    setStorageStatus("Persistence requests are unavailable in this browser.");
                    return;
                  }
                  const decision = await Promise.race([
                    (async () => {
                      const persisted = await manager.persist();
                      const estimate = await manager.estimate();
                      return { persisted, usage: estimate.usage ?? 0 };
                    })(),
                    new Promise<null>((resolve) => {
                      timer = setTimeout(() => resolve(null), 8000);
                    }),
                  ]);
                  if (!decision) {
                    setStorageStatus(
                      "No storage decision received. Check browser permissions. Retention remains best effort."
                    );
                    return;
                  }
                  setStorageStatus(
                    `${decision.persisted ? "Persistent mode granted" : "Persistent mode not granted"}. Estimated usage: ${decision.usage} bytes. External backups remain important.`
                  );
                } catch {
                  setStorageStatus(
                    "Could not request persistent storage. Your records were not changed."
                  );
                } finally {
                  if (timer !== undefined) clearTimeout(timer);
                  setRequestingStorage(false);
                }
              }}
            >
              Request persistent storage
            </button>
            <button
              ref={resetTrigger}
              className="reset-action"
              disabled={disabled}
              onClick={() => setOverlay(true)}
            >
              Reset synthetic data
            </button>
            <Text className="text-muted text-xs" testID="generation">
              Generation {snapshot?.state.generation ?? "—"} · revision{" "}
              {snapshot?.state.revision ?? "—"}
            </Text>
          </section>
        </div>
        <footer>
          Stored on this origin only. Different browsers, ports and domains may have separate data.
          <br />
          No analytics, cloud ledger, service worker or offline-install claim.
        </footer>
      </main>
      <nav className="navigation" aria-label="Foundation navigation">
        <Link href="/proof" className={pathname === "/proof" ? "nav-item active" : "nav-item"}>
          <House size={20} />
          <span>Foundation</span>
        </Link>
        <Link href="/proof" className={pathname === "/proof" ? "nav-item active" : "nav-item"}>
          <FlaskConical size={20} />
          <span>Persistence proof</span>
        </Link>
      </nav>
      <dialog
        ref={dialog}
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
        onCancel={() => setOverlay(false)}
        onClose={() => {
          setOverlay(false);
          resetTrigger.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const controls = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
              "button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]"
            )
          );
          const first = controls[0];
          const last = controls.at(-1);
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className="dialog-top">
          <h2 id="reset-title">Reset synthetic data?</h2>
          <button autoFocus aria-label="Close reset dialog" onClick={() => setOverlay(false)}>
            <X size={20} />
          </button>
        </div>
        <p id="reset-description">
          Only this origin’s Phase 07B test records and preferences will be reset. Other open tabs
          must reload before writing. Android data and external files remain untouched.
        </p>
        <label className="field-label" htmlFor="delete-confirmation">
          Type DELETE to confirm
        </label>
        <input
          id="delete-confirmation"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="off"
        />
        <div className="actions">
          <button className="secondary" onClick={() => setOverlay(false)}>
            Cancel
          </button>
          <button
            className="danger"
            disabled={confirmation !== "DELETE" || busy}
            onClick={() =>
              void run(
                (db, expected) => db.reset(expected, confirmation),
                "Synthetic records and preferences reset atomically.",
                true
              )
            }
          >
            Confirm reset
          </button>
        </div>
      </dialog>
    </div>
  );
}
