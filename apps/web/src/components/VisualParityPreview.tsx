import { useState } from "react";
import { WalletCards } from "lucide-react-native";
import {
  RbcBottomSheet,
  RbcButton,
  RbcCard,
  RbcChip,
  RbcDialog,
  RbcEmptyState,
  RbcIconButton,
  RbcProgressBar,
  RbcScreen,
  RbcScreenHeader,
  RbcSectionHeader,
  RbcSegmentedControl,
  RbcTextField,
  useRbcToast,
} from "../application/components";

/** Only reachable inside the existing build-time-gated proof route. */
export default function VisualParityPreview() {
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [value, setValue] = useState("");
  const [period, setPeriod] = useState("daily");
  const { toast } = useRbcToast();
  return (
    <RbcScreen
      header={
        <RbcScreenHeader
          title="Visual component check"
          subtitle="Synthetic controls; no financial writes."
        />
      }
    >
      <RbcSectionHeader title="Shared controls" />
      <RbcCard variant="elevated">
        <RbcTextField
          label="Sample name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </RbcCard>
      <RbcSegmentedControl
        label="Sample period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: "daily", label: "Daily" },
          { value: "weekly", label: "Weekly" },
        ]}
      />
      <RbcChip label="Sample chip" />
      <RbcProgressBar percent={40} label="Sample progress" />
      <RbcIconButton label="Sample icon" icon={<WalletCards size={20} color="currentColor" />} />
      <RbcEmptyState title="Sample empty state" description="Browser component parity fixture." />
      <RbcButton label="Open sheet" onPress={() => setSheet(true)} />
      <RbcButton label="Open dialog" variant="outline" onPress={() => setDialog(true)} />
      <RbcButton
        label="Show toast"
        variant="secondary"
        onPress={() => toast.show({ label: "Sample saved", duration: 3500 })}
      />
      <RbcBottomSheet
        open={sheet}
        title="Sample sheet"
        description="Native Android modal layout."
        onClose={() => setSheet(false)}
      >
        <RbcTextField
          label="Sheet input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </RbcBottomSheet>
      <RbcDialog
        open={dialog}
        title="Sample dialog"
        description="No data will change."
        onClose={() => setDialog(false)}
        footer={<RbcButton label="Done" onPress={() => setDialog(false)} />}
      >
        Browser modal semantics.
      </RbcDialog>
    </RbcScreen>
  );
}
