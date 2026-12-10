import { Redirect } from "expo-router";
import type { JSX } from "react";

import { SetupFlow } from "@/components/onboarding/SetupFlow";
import { useUserPreferences } from "@/state/UserPreferencesContext";

export default function SetupRoute(): JSX.Element {
  const { preferences } = useUserPreferences();
  if (preferences.onboardingComplete) {
    return <Redirect href="/(tabs)" />;
  }
  return <SetupFlow />;
}
