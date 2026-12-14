import { useEffect, useRef, useState, type RefObject } from "react";
import { useApplication } from "./Application";
import { Primary, RbcProgressBar, containModalFocus, reducedMotion } from "./ui";

const steps = [
  {
    title: "Welcome to RBC",
    description:
      "Your profile is ready. This short tour introduces your workspace without changing any financial records.",
    target: null,
  },
  {
    title: "Your workspace",
    description:
      "Use Home, Activity, Budget, Savings and More to move around. Find financial insights and category tools in More.",
    target: "navigation",
  },
  {
    title: "Make it yours",
    description:
      "Open Settings from More to change your profile and preferences. Replay this tour from More or Help.",
    target: "more",
  },
] as const;
export function Tutorial({
  onClose,
  returnFocus,
}: {
  onClose: () => void;
  returnFocus?: RefObject<HTMLButtonElement | null>;
}) {
  const { patch } = useApplication();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [transitioning, setTransitioning] = useState(false);
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (transition.current) clearTimeout(transition.current);
    },
    []
  );
  const move = (next: number) => {
    if (transitioning) return;
    if (reducedMotion()) {
      setStep(next);
      return;
    }
    setTransitioning(true);
    transition.current = setTimeout(() => {
      setStep(next);
      setTransitioning(false);
    }, 140);
  };
  const [frame, setFrame] = useState<DOMRect | null>(null);
  const [position, setPosition] = useState({ left: 16, top: 16, pointer: 0, side: false });
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const previous = returnFocus?.current ?? (document.activeElement as HTMLElement | null);
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [returnFocus]);
  useEffect(() => {
    heading.current?.focus();
    const target = steps[step].target;
    const node = target ? document.querySelector(`[data-tour="${target}"]`) : null;
    const measure = () => {
      const rect = node?.getClientRects().length ? node.getBoundingClientRect() : null;
      const nav = node?.closest(".rbc-bottom-nav");
      const side = !!(
        rect &&
        nav &&
        getComputedStyle(nav).getPropertyValue("--rbc-nav-orientation").trim() === "sidebar"
      );
      setFrame(rect);
      const viewport = window.visualViewport;
      const leftEdge = viewport?.offsetLeft ?? 0;
      const topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? innerWidth;
      const height = viewport?.height ?? innerHeight;
      const panelWidth = Math.min(440, width - 32);
      // Reserve the viewport margin and pointer gap above bottom navigation.
      const aboveTarget = rect && !side ? rect.top - topEdge - 35 : 0;
      const available = aboveTarget >= 150 ? Math.min(aboveTarget, height - 32) : height - 32;
      const panel = dialog.current;
      panel?.style.setProperty("--rbc-tour-available", `${available}px`);
      const panelHeight = panel?.offsetHeight ?? 240;
      const left = Math.max(
        leftEdge + 16,
        Math.min(
          leftEdge + width - panelWidth - 16,
          rect
            ? side
              ? (nav?.getBoundingClientRect().right ?? rect.right) + 20
              : rect.left + rect.width / 2 - panelWidth / 2
            : leftEdge + (width - panelWidth) / 2
        )
      );
      const top = Math.max(
        topEdge + 16,
        Math.min(
          topEdge + height - panelHeight - 16,
          rect
            ? side
              ? rect.top + (rect.height - panelHeight) / 2
              : rect.top - panelHeight - 19
            : topEdge + (height - 60 - panelHeight) / 2
        )
      );
      setPosition({
        left,
        top,
        side,
        pointer: rect
          ? side
            ? Math.max(12, Math.min(panelHeight - 22, rect.top + rect.height / 2 - top - 5))
            : Math.max(12, Math.min(panelWidth - 22, rect.left + rect.width / 2 - left - 5))
          : 0,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (node) observer.observe(node);
    if (dialog.current) observer.observe(dialog.current);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [step]);
  const close = async (finished: boolean) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await patch(
        finished
          ? { tutorialCompleted: true, tutorialDismissed: false }
          : { tutorialDismissed: true }
      );
      if (!reducedMotion()) {
        setTransitioning(true);
        await new Promise<void>((resolve) => {
          transition.current = setTimeout(resolve, 140);
        });
      }
      onClose();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Unable to save tutorial progress. Try again."
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <dialog
      ref={dialog}
      className="rbc-tour"
      style={{ left: position.left, top: position.top }}
      aria-labelledby="tour-heading"
      aria-describedby="tour-description"
      onKeyDown={containModalFocus}
      onCancel={(event) => {
        event.preventDefault();
        void close(false);
      }}
    >
      {frame ? (
        <div
          className="rbc-spotlight"
          aria-hidden="true"
          style={{
            left: Math.max(0, frame.left - 7),
            top: Math.max(0, frame.top - 7),
            width: Math.min(innerWidth, frame.width + 14),
            height: Math.min(innerHeight - Math.max(0, frame.top - 7), frame.height + 14),
          }}
        />
      ) : (
        <div className="rbc-tour-scrim" aria-hidden="true" />
      )}
      {frame && (
        <div
          className={`rbc-tour-pointer${position.side ? " is-side" : ""}`}
          aria-hidden="true"
          style={position.side ? { top: position.pointer } : { left: position.pointer }}
        />
      )}
      <div className={`rbc-tour-card ${transitioning ? "is-transitioning" : ""}`} key={step}>
        <div className="rbc-tour-top">
          <span>
            Step {step + 1} of {steps.length}
          </span>
          <button
            className="rbc-text-button"
            disabled={busy || transitioning}
            onClick={() => void close(false)}
          >
            Skip tour
          </button>
        </div>
        <RbcProgressBar
          percent={((step + 1) / steps.length) * 100}
          label="Tutorial progress"
          height={6}
        />
        <h2 id="tour-heading" tabIndex={-1} ref={heading}>
          {steps[step].title}
        </h2>
        <p id="tour-description">{steps[step].description}</p>
        {error && <p role="alert">{error}</p>}
        <div className="rbc-tour-actions">
          {step > 0 && (
            <button
              className="rbc-back"
              disabled={step === 0 || busy || transitioning}
              onClick={() => move(step - 1)}
            >
              Back
            </button>
          )}
          <Primary
            size="sm"
            disabled={busy || transitioning}
            onPress={() => (step === steps.length - 1 ? void close(true) : move(step + 1))}
          >
            {step === steps.length - 1 ? "Finish" : "Next"}
          </Primary>
        </div>
      </div>
    </dialog>
  );
}
