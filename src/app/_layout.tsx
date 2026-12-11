import { recoverDataManagement } from "@/core/dataManagement/nativeDataManagement";
import {
  getDataOperation,
  subscribeDataOperation,
  subscribeProfileReload,
} from "@/core/dataManagement/operation";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from "@expo-google-fonts/plus-jakarta-sans";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { HeroUINativeProvider } from "heroui-native";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
} from "react";
import { Pressable, StatusBar, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Uniwind, useUniwind } from "uniwind";
import { BrandedSplashScreen } from "@/components/BrandedSplashScreen";
import { AppTutorialOverlay, AppTutorialProvider } from "@/components/tutorial/AppTutorial";
import { SplashPreviewContext } from "@/state/SplashPreviewContext";
import { UserPreferencesProvider } from "@/state/UserPreferencesContext";
import { initializeFinancialStorage } from "@/core/database/client";
import { userPreferencesRepository } from "@/storage/nativeUserPreferences";
import type { UserPreferences } from "@/storage/userPreferences";
import { MotionPreferenceProvider, useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";
import { setHapticFeedbackEnabled } from "@/utils/haptics";
import "../global.css";
SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
  console.warn("Unable to keep the native splash screen visible during startup.", error);
});
interface SplashRequest {
  id: number;
  mode: "startup" | "preview";
}
function RootNavigator({
  onHideNativeSplash,
  resetNavigation,
}: {
  onHideNativeSplash: () => Promise<void>;
  resetNavigation: boolean;
}): JSX.Element {
  const router = useRouter();
  const resetDone = useRef(false);
  useEffect(() => {
    if (resetNavigation && !resetDone.current) {
      resetDone.current = true;
      if (router.canDismiss()) router.dismissAll();
      router.replace("/");
    }
  }, [resetNavigation, router]);
  const { theme } = useUniwind();
  const { effectiveReducedMotion } = useMotionPreference();
  const requestId = useRef(0);
  const [splashRequest, setSplashRequest] = useState<SplashRequest | null>({
    id: 0,
    mode: "startup",
  });
  const replaySplash = useCallback(() => {
    if (!__DEV__) {
      return;
    }
    requestId.current += 1;
    setSplashRequest({ id: requestId.current, mode: "preview" });
  }, []);
  const completeSplash = useCallback((completedId: number) => {
    setSplashRequest((current) => (current?.id === completedId ? null : current));
  }, []);
  const heroConfig = useMemo(
    () => ({
      animation: effectiveReducedMotion ? ("disable-all" as const) : undefined,
      textProps: {
        allowFontScaling: true,
      },
      toast: {
        maxVisibleToasts: 2,
      },
    }),
    [effectiveReducedMotion]
  );
  return (
    <HeroUINativeProvider config={heroConfig}>
      <SplashPreviewContext.Provider value={replaySplash}>
        <AppTutorialProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: effectiveReducedMotion ? "none" : "fade_from_bottom",
              animationDuration: 220,
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="setup" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="analytics" options={{ presentation: "card" }} />
            <Stack.Screen name="categories" options={{ presentation: "card" }} />
            <Stack.Screen name="settings" options={{ presentation: "card" }} />
            <Stack.Screen name="privacy" options={{ presentation: "card" }} />
            <Stack.Screen name="about" options={{ presentation: "card" }} />
            <Stack.Protected guard={__DEV__}>
              <Stack.Screen name="dev-lab" options={{ presentation: "card" }} />
            </Stack.Protected>
          </Stack>
          {splashRequest ? (
            <BrandedSplashScreen
              key={splashRequest.id}
              reducedMotion={effectiveReducedMotion}
              hideNativeOnReady={splashRequest.mode === "startup"}
              onHideNativeSplash={onHideNativeSplash}
              onComplete={() => completeSplash(splashRequest.id)}
            />
          ) : null}
          <AppTutorialOverlay />
        </AppTutorialProvider>
      </SplashPreviewContext.Provider>
      <StatusBar
        barStyle={
          splashRequest ? "light-content" : theme === "dark" ? "light-content" : "dark-content"
        }
      />
    </HeroUINativeProvider>
  );
}
export default function RootLayout(): JSX.Element | null {
  const operation = useSyncExternalStore(
    subscribeDataOperation,
    getDataOperation,
    getDataOperation
  );
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [startupError, setStartupError] = useState<unknown>(null);
  const [retrying, setRetrying] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const splashHidden = useRef(false);
  const hideSplash = useCallback(async () => {
    if (splashHidden.current) {
      return;
    }
    splashHidden.current = true;
    try {
      await SplashScreen.hideAsync();
    } catch (error) {
      splashHidden.current = false;
      console.error("Unable to hide the native splash screen.", error);
    }
  }, []);
  useEffect(
    () =>
      subscribeProfileReload(() => {
        setPreferences(null);
        setStartupError(null);
        setLoadAttempt((attempt) => attempt + 1);
      }),
    []
  );
  useEffect(() => {
    let active = true;
    recoverDataManagement()
      .then(() => userPreferencesRepository.load())
      .then(async (loadedPreferences) => {
        await initializeFinancialStorage(loadedPreferences);
        const synchronizedPreferences = await userPreferencesRepository.load();
        if (active) {
          Uniwind.setTheme(synchronizedPreferences.appearance);
          setHapticFeedbackEnabled(synchronizedPreferences.hapticsEnabled);
          setPreferences(synchronizedPreferences);
          setStartupError(null);
          setRetrying(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          console.error("Unable to load local RBC preferences.", error);
          setStartupError(error);
          setRetrying(false);
        }
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);
  useEffect(() => {
    if ((fontsLoaded || fontError) && startupError !== null) {
      hideSplash();
    }
  }, [fontError, fontsLoaded, hideSplash, startupError]);
  if ((!fontsLoaded && !fontError) || (!preferences && startupError === null)) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {preferences ? (
          <UserPreferencesProvider initialPreferences={preferences}>
            <MotionPreferenceProvider initialMode={preferences.motionPreference}>
              <RootNavigator onHideNativeSplash={hideSplash} resetNavigation={loadAttempt > 0} />
            </MotionPreferenceProvider>
          </UserPreferencesProvider>
        ) : (
          <MotionPreferenceProvider>
            <StartupErrorScreen
              retrying={retrying}
              onRetry={() => {
                setRetrying(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
            />
          </MotionPreferenceProvider>
        )}
        {operation === "restore" || operation === "delete" ? (
          <View
            className="absolute inset-0 items-center justify-center bg-background px-6"
            accessibilityViewIsModal
          >
            <Text accessibilityLiveRegion="polite" className="text-foreground">
              Updating local records… please wait.
            </Text>
          </View>
        ) : null}
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
function StartupErrorScreen({
  onRetry,
  retrying,
}: {
  onRetry: () => void;
  retrying: boolean;
}): JSX.Element {
  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <StatusBar barStyle="default" />
      <View className="flex-1 items-center justify-center px-6">
        <Text
          className="mb-2 text-center text-foreground"
          style={{ fontFamily: RBC_FONT_FAMILIES.bold, fontSize: 22, lineHeight: 28 }}
        >
          Your local app data could not be loaded
        </Text>
        <Text
          className="mb-5 text-center text-muted"
          style={{ fontFamily: RBC_FONT_FAMILIES.regular, fontSize: 14, lineHeight: 21 }}
        >
          Check your device storage, then try again.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: retrying }}
          disabled={retrying}
          onPress={onRetry}
          className={`min-h-[48px] items-center justify-center rounded-2xl bg-accent px-6 ${
            retrying ? "opacity-60" : ""
          }`}
        >
          <Text
            className="text-accent-foreground"
            style={{ fontFamily: RBC_FONT_FAMILIES.semiBold, fontSize: 15, lineHeight: 20 }}
          >
            {retrying ? "Loading..." : "Try again"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
