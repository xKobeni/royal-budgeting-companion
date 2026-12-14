import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Redirect, Slot, usePathname, useRouter } from "expo-router";
import { ArrowLeftRight, Home, LayoutGrid, PieChart, PiggyBank } from "lucide-react-native";
import { QuickAdd } from "./TransactionSheet";
import { useApplication } from "./Application";
import { Brand, Crest, lightHaptic, reducedMotion } from "./ui";
import { Tutorial } from "./Tutorial";
import { useTabSwipe } from "./useTabSwipe";
import { PwaNotice } from "./Pwa";

const tabs = [
  { path: "/home", label: "Home", Icon: Home },
  { path: "/activity", label: "Activity", Icon: ArrowLeftRight },
  { path: "/budget", label: "Budget", Icon: PieChart },
  { path: "/savings", label: "Savings", Icon: PiggyBank },
  { path: "/more", label: "More", Icon: LayoutGrid },
] as const;
export function Shell() {
  const { phase, snapshot } = useApplication();
  const path = usePathname();
  const router = useRouter();
  const activeTab = tabs.findIndex((tab) => tab.path === path);
  const showTabs = activeTab >= 0;
  const panel = useRef<HTMLDivElement>(null);
  const previousTab = useRef(activeTab);
  const haptics = snapshot?.preferences.hapticsEnabled ?? false;
  const swipe = useTabSwipe(activeTab, tabs.length, (next) => {
    lightHaptic(haptics);
    router.navigate(tabs[next].path);
  });
  useLayoutEffect(() => {
    const previous = previousTab.current;
    previousTab.current = activeTab;
    if (
      !panel.current ||
      previous < 0 ||
      activeTab < 0 ||
      previous === activeTab ||
      reducedMotion()
    )
      return;
    const offset = activeTab > previous ? 22 : -22;
    const animation = panel.current.animate(
      [
        { translate: `${offset}px`, opacity: 0.85 },
        { translate: "0px", opacity: 1 },
      ],
      { duration: 220, easing: "cubic-bezier(.2,.75,.25,1)" }
    );
    return () => animation.cancel();
  }, [activeTab]);
  useEffect(() => {
    document.querySelector<HTMLElement>(".rbc-header h1, .rbc-detail h1")?.focus();
  }, [path, phase]);
  if (phase === "new") return <Redirect href="/setup" />;
  if (phase !== "ready" || !snapshot) return null;
  return (
    <div className={`rbc-shell${showTabs ? "" : " rbc-shell-detail"}`} {...swipe}>
      <a className="rbc-skip" href="#rbc-content">
        Skip to content
      </a>
      {showTabs && (
        <header className="rbc-header">
          <div className="rbc-crest">
            <Crest size={40} />
          </div>
          <div className="rbc-header-copy">
            {path === "/home" && (
              <small>
                {new Date().toLocaleDateString("en-PH", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </small>
            )}
            <h1 tabIndex={-1}>
              {path === "/home"
                ? `Hello${snapshot.preferences.preferredName ? `, ${snapshot.preferences.preferredName}` : ""}`
                : tabs.find((tab) => tab.path === path)?.label}
            </h1>
            {path === "/more" && <p>Your profile, insights and app preferences</p>}
            {path === "/activity" && <p>Your saved income and spending</p>}
            {path === "/budget" && <p>Plan spending without changing your balance</p>}
            {path === "/savings" && <p>Goals and money set aside</p>}
          </div>
        </header>
      )}
      <nav
        style={{ "--tab-index": showTabs ? activeTab : tabs.length - 1 } as React.CSSProperties}
        className="rbc-bottom-nav"
        aria-label="Main navigation"
        data-tour="navigation"
        onClick={(event) => {
          if (
            event.nativeEvent instanceof PointerEvent &&
            event.nativeEvent.pointerType === "touch" &&
            event.target instanceof Element &&
            event.target.closest("a:not([aria-current])")
          ) {
            lightHaptic(haptics);
          }
        }}
      >
        <div className="rbc-sidebar-brand">
          <Brand />
        </div>
        {tabs.map(({ path: to, label, Icon }) => (
          <Link
            key={to}
            href={to}
            className={`rbc-nav-link ${path === to ? "is-current" : ""}`}
            aria-current={path === to ? "page" : undefined}
            data-section-current={!showTabs && label === "More" ? true : undefined}
            data-tour={label === "More" ? "more" : undefined}
          >
            <span>
              <Icon size={20} strokeWidth={2} color="currentColor" />
            </span>
            <b>{label}</b>
          </Link>
        ))}
      </nav>
      <main id="rbc-content" className="rbc-content" tabIndex={-1}>
        <PwaNotice />
        <QuickAdd showButton={showTabs && path !== "/more"}>
          <div ref={panel} className="rbc-route-panel">
            <Slot />
          </div>
        </QuickAdd>
      </main>

      {path === "/home" && <FirstRunTour />}
    </div>
  );
}
function FirstRunTour() {
  const { snapshot } = useApplication();
  const preferences = snapshot!.preferences;
  const [open, setOpen] = useState(
    !preferences.tutorialCompleted && !preferences.tutorialDismissed
  );
  return open && <Tutorial onClose={() => setOpen(false)} />;
}
