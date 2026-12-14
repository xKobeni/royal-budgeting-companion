import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Uniwind } from "uniwind";
import { ArrowLeft, Building2, GraduationCap, UserRound } from "lucide-react-native";
import { parseAmountStringToCentavos } from "../../../../packages/shared/src/currency.ts";
import {
  INITIAL_BALANCE_SOURCE_ID,
  isValidPreferences,
  type UserPreferences,
  type UserRole,
  type BudgetPeriod,
  type AppearancePreference,
} from "../../../../packages/shared/src/preferences.ts";
import { Crest, Primary, RbcSegmentedControl, RbcTextField, StartingBalance } from "./ui";
import { OnboardingIllustration } from "./Illustrations";
import { useApplication } from "./Application";
import { DataManagement } from "./DataManagement";
import { PwaNotice } from "./Pwa";

const intro = [
  {
    title: "Know your money",
    description:
      "Track the money coming in and the everyday expenses going out. Participation is voluntary and your budget stays private on this device.",
  },
  {
    title: "Spend smarter",
    description: "See how your spending fits your budget, one day at a time.",
  },
  {
    title: "Reach your goals",
    description: "Build savings habits and make progress toward what matters to you.",
  },
];
const roles = [
  {
    value: "student",
    title: "Student",
    description: "Study costs and allowance",
    Icon: GraduationCap,
  },
  {
    value: "teacher",
    title: "Teacher",
    description: "School and personal spending",
    Icon: UserRound,
  },
  {
    value: "schoolStaff",
    title: "School Personnel",
    description: "Work and everyday costs",
    Icon: Building2,
  },
] as const;
export function Onboarding() {
  const { snapshot, complete, draft, setDraft, transitionAt: transitionRef } = useApplication();
  const router = useRouter();
  const { step } = useLocalSearchParams<{ step?: string }>();
  const index = typeof step === "string" && /^[0-4]$/.test(step) ? Number(step) : 0;
  const { role, name, period, appearance, amount } = draft;
  const setRole = (role: UserRole) => setDraft((d) => ({ ...d, role }));
  const setName = (name: string) => setDraft((d) => ({ ...d, name }));
  const setPeriod = (period: BudgetPeriod) => setDraft((d) => ({ ...d, period }));
  const setAppearance = (appearance: AppearancePreference) =>
    setDraft((d) => ({ ...d, appearance }));
  const setAmount = (amount: string) => setDraft((d) => ({ ...d, amount }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  useEffect(() => {
    document.documentElement.dataset.appearance = appearance;
    Uniwind.setTheme(appearance);
  }, [appearance]);
  const go = (next: number) => {
    if (locked.current || performance.now() - transitionRef.current < 360) return;
    if (next > 3 && (!role || name.trim().length > 50)) {
      setError("Choose your role and use a display name of at most 50 characters.");
      return;
    }
    transitionRef.current = performance.now();
    setDraft((d) => ({ ...d, direction: next < index ? -1 : 1 }));
    router.push({ pathname: "/setup", params: { step: String(Math.max(0, Math.min(4, next))) } });
  };
  const finish = async () => {
    if (locked.current || !snapshot) return;
    locked.current = true;
    setSaving(true);
    setError("");
    try {
      if (!role || name.trim().length > 50)
        throw new Error("Choose your role and use a display name of at most 50 characters.");
      // Reject malformed currency rather than silently sanitizing an owner's starting funds.
      if (amount.trim() && !/^\d{1,9}(\.\d{1,2})?$/.test(amount.trim()))
        throw new Error("Enter a peso amount with up to two decimal places, or leave it blank.");
      const centavos = parseAmountStringToCentavos(amount.trim());
      const preferences: UserPreferences = {
        ...snapshot.preferences,
        onboardingComplete: true,
        role,
        preferredName: name.trim() || null,
        preferredBudgetPeriod: period,
        appearance,
        pendingStartingBalance:
          centavos > 0 ? { sourceId: INITIAL_BALANCE_SOURCE_ID, centavos, imported: false } : null,
      };
      if (!isValidPreferences(preferences)) throw new Error("Please check your profile details.");
      await complete(preferences);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save. Your records have not been replaced."
      );
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  const page = intro[index];
  return (
    <main className="rbc-setup">
      <section
        className={`rbc-setup-content ${index < 3 ? "rbc-introduction" : ""}`}
        onKeyDown={(event) => {
          if (event.target instanceof Element && event.target.closest("dialog")) return;
          if (index < 3 && ["ArrowRight", "ArrowLeft"].includes(event.key)) {
            event.preventDefault();
            go(event.key === "ArrowRight" ? index + 1 : index - 1);
          }
        }}
        onTouchStart={(event) => {
          if (event.target instanceof Element && event.target.closest("dialog")) {
            touch.current = null;
            return;
          }
          touch.current = {
            x: event.changedTouches[0].clientX,
            y: event.changedTouches[0].clientY,
          };
        }}
        onTouchEnd={(event) => {
          const start = touch.current;
          touch.current = null;
          if (!start || index > 2) return;
          const dx = event.changedTouches[0].clientX - start.x,
            dy = event.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="rbc-setup-top">
          {index === 0 ? (
            <div className="rbc-intro-crest">
              <Crest size={44} />
            </div>
          ) : (
            <button
              className="rbc-back"
              aria-label="Back"
              disabled={saving}
              onClick={() => go(index - 1)}
            >
              <ArrowLeft size={20} color="currentColor" />
            </button>
          )}
          {index < 3 ? (
            <div className="rbc-intro-controls">
              <div
                className="rbc-dots"
                role="progressbar"
                aria-label="Introduction pages"
                aria-valuemin={1}
                aria-valuemax={3}
                aria-valuenow={index + 1}
              >
                {intro.map((p, i) => (
                  <span key={p.title} className={i === index ? "is-current" : ""} />
                ))}
              </div>
              <button className="rbc-text-button" onClick={() => go(3)}>
                Skip
              </button>
            </div>
          ) : (
            <h1 tabIndex={-1} ref={heading}>
              {index === 3 ? "A little about you" : "Make it yours"}
            </h1>
          )}
        </div>
        <PwaNotice />
        {index < 3 ? (
          <>
            <div className="rbc-intro-scroll">
              <div
                key={index}
                className={`rbc-intro-page ${draft.direction < 0 ? "is-backward" : ""}`}
              >
                <OnboardingIllustration page={index} />
                <div className="rbc-intro-copy">
                  <h1 tabIndex={-1} ref={heading}>
                    {page.title}
                  </h1>
                  <p>{page.description}</p>
                </div>
              </div>
            </div>
            <div className="rbc-intro-footer">
              <DataManagement onboarding />
              <Primary onPress={() => go(index + 1)}>
                {index === 2 ? "Set up my profile" : "Continue"}
              </Primary>
            </div>
          </>
        ) : (
          <form
            className="rbc-profile"
            onSubmit={(event) => {
              event.preventDefault();
              if (index === 3) go(4);
              else void finish();
            }}
          >
            <p>
              {index === 3
                ? "Your role helps suggest relevant categories. It never limits access."
                : "You can change these preferences later."}
            </p>
            {index === 3 ? (
              <>
                <fieldset className="rbc-roles">
                  <legend>Choose your school role</legend>
                  {roles.map(({ value, title, description, Icon }) => (
                    <label
                      className={`rbc-role ${role === value ? "is-selected" : ""}`}
                      key={value}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={value}
                        checked={role === value}
                        onChange={() => setRole(value)}
                      />
                      <div className="rbc-role-icon">
                        <Icon size={22} color="currentColor" />
                      </div>
                      <span>
                        <strong>{title}</strong>
                        <small>{description}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <RbcTextField
                  label="Preferred name (optional)"
                  aria-label="Preferred name"
                  name="name"
                  autoComplete="nickname"
                  placeholder="What should we call you?"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={name.trim().length > 50 ? "Use at most 50 characters." : undefined}
                />
              </>
            ) : (
              <>
                <RbcSegmentedControl
                  label="Budget period"
                  value={period}
                  onChange={setPeriod}
                  options={[
                    { value: "daily", label: "Daily" },
                    { value: "weekly", label: "Weekly" },
                    { value: "monthly", label: "Monthly" },
                  ]}
                />
                <RbcSegmentedControl
                  label="Appearance"
                  value={appearance}
                  onChange={setAppearance}
                  options={[
                    { value: "system", label: "System" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ]}
                />
                <StartingBalance value={amount} onChange={setAmount} disabled={saving} />
              </>
            )}
            {error && (
              <p role="alert" className="rbc-form-error">
                {error}
              </p>
            )}
            <div className="rbc-setup-footer">
              <button type="submit" className="rbc-submit" disabled={saving || !role}>
                {saving ? "Saving your profile…" : index === 3 ? "Continue" : "Finish setup"}
              </button>
              {index === 4 && (
                <p className="rbc-private-note">Starting funds are separate from income.</p>
              )}
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
