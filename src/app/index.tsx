import { Redirect } from "expo-router";
import type { JSX } from "react";

import { useUserPreferences } from "@/state/UserPreferencesContext";
import { getStartupDestination } from "@/storage/userPreferences";

export default function StartupRoute(): JSX.Element {
  const { preferences } = useUserPreferences();
  return <Redirect href={getStartupDestination(preferences.onboardingComplete)} />;
}
