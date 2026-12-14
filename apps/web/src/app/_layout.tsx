import "../global.css";
import "../application/application.css";
import "../application/financial.css";
import "../application/planning.css";
import "../application/secondary.css";
import "../application/responsive.css";
import { Slot, usePathname } from "expo-router";
import { HeroUINativeProvider } from "heroui-native/provider";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Application } from "../application/Application";
import { PwaProvider } from "../application/Pwa";
import { useEffect, useMemo, useState } from "react";
import { reducedMotion } from "../application/ui";
export default function Layout() {
  const path = usePathname();
  const technical = path === "/proof" || path === "/repository-lab";
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const update = () => setReduced(reducedMotion());
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion"],
    });
    media.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  const config = useMemo(
    () => ({
      animation: reduced ? ("disable-all" as const) : undefined,
      toast: { maxVisibleToasts: 2 },
    }),
    [reduced]
  );
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <HeroUINativeProvider config={config}>
          {technical ? (
            <Slot />
          ) : (
            <PwaProvider>
              <Application>
                <Slot />
              </Application>
            </PwaProvider>
          )}
        </HeroUINativeProvider>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
