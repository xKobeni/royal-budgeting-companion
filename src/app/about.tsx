import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Typography } from "heroui-native";
import type { JSX } from "react";
import { View } from "react-native";

import { RbcCrest } from "@/components/RbcCrest";
import { RbcCard } from "@/components/ui/RbcCard";
import { RoyalScreenShell } from "@/components/RoyalScreenShell";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export default function AboutScreen(): JSX.Element {
  const router = useRouter();

  return (
    <RoyalScreenShell
      title="About RBC"
      subtitle="A local-first school budgeting companion"
      onBackPress={() => router.back()}
    >
      <RbcCard variant="surface" className="items-center gap-3 py-6">
        <RbcCrest size={92} />
        <View className="items-center gap-1">
          <Typography.Heading
            type="h5"
            align="center"
            style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
          >
            Royal Budgeting Companion
          </Typography.Heading>
          <Typography.Paragraph type="body-sm" color="muted">
            Version {Constants.expoConfig?.version ?? "0.1.0"}
          </Typography.Paragraph>
        </View>
      </RbcCard>
      <RbcCard variant="lavender" className="gap-2">
        <Typography.Paragraph type="body-sm" style={{ fontFamily: RBC_FONT_FAMILIES.semiBold }}>
          Project purpose
        </Typography.Paragraph>
        <Typography.Paragraph type="body-sm">
          RBC helps students, teachers and school staff practice everyday budgeting and bookkeeping
          with locally stored records.
        </Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted">
          RBC is an educational tool, not a banking service.
        </Typography.Paragraph>
        <Typography.Paragraph type="body-xs" color="muted">
          Participation is voluntary, and personal records stay on this device.
        </Typography.Paragraph>
      </RbcCard>
    </RoyalScreenShell>
  );
}
