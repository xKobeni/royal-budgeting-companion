import { Redirect } from "expo-router";
import { useApplication } from "../application/Application";
import { Onboarding } from "../application/Onboarding";
export default function Setup() {
  const { phase } = useApplication();
  return phase === "ready" ? <Redirect href="/home" /> : phase === "new" ? <Onboarding /> : null;
}
