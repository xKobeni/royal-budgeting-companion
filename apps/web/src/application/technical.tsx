import { Link } from "expo-router";
export const technicalRoutesEnabled = process.env.EXPO_PUBLIC_RBC_TECHNICAL_ROUTES === "1";
export function TechnicalUnavailable() {
  return (
    <main className="rbc-error">
      <h1>Page unavailable</h1>
      <p>This page is available only in an explicitly enabled development or test build.</p>
      <Link href="/">Open RBC</Link>
    </main>
  );
}
