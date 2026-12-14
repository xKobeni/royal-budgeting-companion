import { Redirect } from "expo-router";
import { useApplication } from "../application/Application";
export default function Index() {
  const { phase } = useApplication();
  return phase === "ready" ? (
    <Redirect href="/home" />
  ) : phase === "new" ? (
    <Redirect href="/setup" />
  ) : null;
}
