import { useRef, useState, type ReactNode } from "react";
import Constants from "expo-constants";
import { Link, useRouter, type Href } from "expo-router";
import {
  BookOpen,
  ChevronRight,
  CircleHelp,
  Info,
  LockKeyhole,
  PieChart,
  Settings as SettingsIcon,
  Tags,
  UserRound,
} from "lucide-react-native";
import type { UserPreferences } from "../../../../packages/shared/src/preferences.ts";
import { useApplication } from "./Application";
import { DataManagement } from "./DataManagement";
import { PwaSettings } from "./Pwa";
import { budgetPeriods } from "./Budget";
import {
  RbcButton,
  RbcCard,
  RbcScreenHeader,
  RbcSectionHeader,
  RbcSegmentedControl,
  RbcTextField,
} from "./components";
import { PlanConfirmation, PlanError, useFinancialAction } from "./PlanningControls";
import { Tutorial } from "./Tutorial";
import { Crest } from "./ui";

const roles = [
  { value: "student", label: "Student" },
  { value: "teacher", label: "Teacher" },
  { value: "schoolStaff", label: "Staff" },
] as const;
const appearances = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;
const motionModes = [
  { value: "system", label: "System" },
  { value: "reduced", label: "Reduced" },
  { value: "full", label: "Full" },
] as const;
type SettingsFields = Pick<
  UserPreferences,
  | "preferredName"
  | "role"
  | "preferredBudgetPeriod"
  | "appearance"
  | "hideBalances"
  | "hapticsEnabled"
  | "motionPreference"
>;

export function DetailPage({
  title,
  subtitle,
  beforeBack,
  className = "",
  children,
}: {
  title: string;
  subtitle?: string;
  beforeBack?: (back: () => void) => void;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  function back() {
    if (router.canGoBack()) router.back();
    else router.replace("/more");
  }
  return (
    <div className={`rbc-detail ${className}`}>
      <RbcScreenHeader
        title={title}
        subtitle={subtitle}
        onBack={() => (beforeBack ? beforeBack(back) : back())}
      />
      {children}
    </div>
  );
}

function Destination({
  href,
  title,
  description,
  Icon,
}: {
  href: Href;
  title: string;
  description?: string;
  Icon: typeof BookOpen;
}) {
  return (
    <Link href={href} className="rbc-destination">
      <span className="rbc-financial-icon" aria-hidden="true">
        <Icon size={20} color="currentColor" />
      </span>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <ChevronRight size={18} color="currentColor" aria-hidden />
    </Link>
  );
}

function ReplayTutorial() {
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={opener} type="button" className="rbc-destination" onClick={() => setOpen(true)}>
        <span className="rbc-financial-icon" aria-hidden="true">
          <BookOpen size={20} color="currentColor" />
        </span>
        <span>
          <strong>Replay introduction tour</strong>
          <small>Review how to find tools in RBC.</small>
        </span>
        <ChevronRight size={18} color="currentColor" aria-hidden />
      </button>
      {open && <Tutorial returnFocus={opener} onClose={() => setOpen(false)} />}
    </>
  );
}

export function More() {
  const { snapshot } = useApplication();
  const preferences = snapshot!.preferences;
  const role =
    preferences.role === "schoolStaff"
      ? "School Personnel"
      : roles.find(({ value }) => value === preferences.role)?.label;
  return (
    <div className="rbc-financial-stack rbc-more-grid">
      <RbcCard className="rbc-plan-icon-label" variant="lavender">
        <span className="rbc-financial-icon">
          <UserRound size={20} color="currentColor" />
        </span>
        <div>
          <h2>{preferences.preferredName || "Your local profile"}</h2>
          <small>
            {role} · {preferences.preferredBudgetPeriod} budget
          </small>
        </div>
      </RbcCard>
      <section className="rbc-financial-stack">
        <RbcSectionHeader title="Financial tools" />
        <Destination
          href="/analytics"
          title="Financial insights"
          description="Review your spending and savings."
          Icon={PieChart}
        />
        <Destination
          href="/categories"
          title="Manage categories"
          description="Organize income and expenses."
          Icon={Tags}
        />
      </section>
      <section className="rbc-financial-stack">
        <RbcSectionHeader title="Help & Support" />
        <ReplayTutorial />
        <Destination
          href="/help"
          title="Help"
          description="Find answers about everyday use."
          Icon={CircleHelp}
        />
      </section>
      <section className="rbc-financial-stack">
        <RbcSectionHeader title="Profile and app" />
        <Destination
          href="/settings"
          title="Settings"
          description="Profile, appearance and comfort."
          Icon={SettingsIcon}
        />
        <Destination
          href="/privacy"
          title="Privacy"
          description="How this browser stores your records."
          Icon={LockKeyhole}
        />
        <Destination
          href="/about"
          title="About RBC"
          description="The app and its purpose."
          Icon={Info}
        />
      </section>
      <DataManagement />
      <PwaSettings />
    </div>
  );
}

export function Settings() {
  const { snapshot, patch } = useApplication();
  const preferences = snapshot!.preferences;
  const [draft, setDraft] = useState<Partial<SettingsFields>>({});
  const [confirmBack, setConfirmBack] = useState<{ back: () => void } | null>(null);
  const [status, setStatus] = useState("");
  const { busy, error, run } = useFinancialAction();
  const settings = { ...preferences, ...draft };
  const dirty = Object.keys(draft).length > 0;

  function update<K extends keyof SettingsFields>(key: K, value: SettingsFields[K]) {
    setStatus("");
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (preferences[key] === value) delete next[key];
      return next;
    });
  }
  function save() {
    void run(async () => {
      const changes = { ...draft };
      if (changes.preferredName !== undefined)
        changes.preferredName = changes.preferredName?.trim() || null;
      await patch(changes);
      setDraft({});
      setStatus("Settings saved.");
    });
  }
  return (
    <DetailPage
      title="Settings"
      className="rbc-settings-screen"
      subtitle="Profile, appearance and privacy preferences"
      beforeBack={(back) => {
        if (!busy) dirty ? setConfirmBack({ back }) : back();
      }}
    >
      <div className="rbc-financial-stack">
        <RbcTextField
          label="Preferred name"
          value={settings.preferredName ?? ""}
          placeholder="How should RBC greet you?"
          maxLength={50}
          disabled={busy}
          onChange={(event) => update("preferredName", event.target.value || null)}
        />
        <RbcSegmentedControl
          label="School role"
          value={settings.role ?? "student"}
          options={roles}
          disabled={busy}
          onChange={(value) => update("role", value)}
        />
        <RbcSegmentedControl
          label="Preferred budget period"
          value={settings.preferredBudgetPeriod}
          options={budgetPeriods}
          disabled={busy}
          onChange={(value) => update("preferredBudgetPeriod", value)}
        />
        <RbcSegmentedControl
          label="Appearance"
          value={settings.appearance}
          options={appearances}
          disabled={busy}
          onChange={(value) => update("appearance", value)}
        />
      </div>
      <section className="rbc-financial-stack">
        <RbcSectionHeader title="Privacy and comfort" />
        <RbcCard className="rbc-financial-stack">
          <PreferenceToggle
            label="Hide balances and totals"
            detail="Masks amounts in summaries and lists. Entry forms stay visible."
            value={settings.hideBalances}
            disabled={busy}
            onChange={(value) => update("hideBalances", value)}
          />
          <PreferenceToggle
            label="Haptic feedback"
            detail="Use touch feedback on supported devices."
            value={settings.hapticsEnabled}
            disabled={busy}
            onChange={(value) => update("hapticsEnabled", value)}
          />
          <RbcSegmentedControl
            label="Motion"
            value={settings.motionPreference}
            options={motionModes}
            disabled={busy}
            onChange={(value) => update("motionPreference", value)}
          />
          <small>Reduced motion limits decorative movement.</small>
        </RbcCard>
      </section>
      <RbcButton
        label={busy ? "Saving…" : "Save settings"}
        disabled={!dirty || busy}
        onPress={save}
      />
      <PlanError error={error} />
      <p role="status">{status}</p>
      {confirmBack && (
        <PlanConfirmation
          title="Discard unsaved settings?"
          description="Leave this screen and keep the settings you last saved."
          label="Discard changes"
          destructive
          onClose={() => setConfirmBack(null)}
          onConfirm={async () => {
            setDraft({});
            confirmBack.back();
          }}
        />
      )}
    </DetailPage>
  );
}

function PreferenceToggle({
  label,
  detail,
  value,
  disabled,
  onChange,
}: {
  label: string;
  detail: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="rbc-financial-line rbc-preference-toggle">
      <span>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function Help() {
  return (
    <DetailPage title="Help" subtitle="Using Royal Budgeting Companion">
      <ReplayTutorial />
      <RbcCard className="rbc-financial-stack">
        <h2>Recording money</h2>
        <p>
          Use Quick Add to enter income, an expense, or a savings transfer. Open Activity to review
          or correct a saved entry.
        </p>
        <h2>Planning spending</h2>
        <p>
          Set daily, weekly or monthly limits in Budget. Use Savings to set goals and track what you
          have put aside.
        </p>
        <h2>Organizing activity</h2>
        <p>
          Manage Categories under More. Archive a category when you want to keep past entries and
          stop using it for new ones.
        </p>
      </RbcCard>
    </DetailPage>
  );
}

export function Privacy() {
  return (
    <DetailPage title="Privacy" subtitle="What happens to your budgeting records">
      <RbcCard variant="lavender" className="rbc-financial-stack">
        <LockKeyhole size={22} color="currentColor" />
        <p>RBC is designed for local, personal bookkeeping.</p>
      </RbcCard>
      <RbcCard className="rbc-financial-stack">
        <h2>Your records</h2>
        <p>
          Your financial records are stored in this browser's local IndexedDB database. No sign-in
          is required, and RBC does not send your records to the school.
        </p>
        <p>Participation is voluntary. You choose what to record.</p>
        <p>
          Anyone with access to this browser profile may be able to open your records. Clearing the
          site's browser data removes its local records.
        </p>
      </RbcCard>
      <Destination href="/settings" title="Privacy preferences" Icon={SettingsIcon} />
      <RbcCard className="rbc-financial-stack">
        <h2>Backups and deletion</h2>
        <p>
          Downloaded JSON backups contain personal and financial records in readable form. Keep them
          somewhere private.
        </p>
        <p>
          Restoring a backup replaces the browser’s local records. Deleting the local account clears
          records from this browser and leaves downloaded files in place.
        </p>
      </RbcCard>
    </DetailPage>
  );
}

export function About() {
  return (
    <DetailPage title="About RBC" subtitle="A local-first school budgeting companion">
      <RbcCard className="rbc-about-brand">
        <Crest size={92} />
        <h2>Royal Budgeting Companion</h2>
        <small>Version {Constants.expoConfig?.version}</small>
      </RbcCard>
      <RbcCard variant="lavender" className="rbc-financial-stack">
        <h2>Project purpose</h2>
        <p>
          RBC helps students, teachers, and school staff practice everyday budgeting and bookkeeping
          with locally stored records.
        </p>
        <p>RBC is an educational tool for personal recordkeeping.</p>
      </RbcCard>
    </DetailPage>
  );
}
