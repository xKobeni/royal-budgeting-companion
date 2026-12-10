import type { JSX, ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { TutorialScrollView } from "@/components/tutorial/AppTutorial";
import { RbcMainTabHeader } from "@/components/ui/RbcMainTabHeader";
import { RbcScreenHeader } from "@/components/ui/RbcScreenHeader";
import { RBC_SPACING } from "@/theme/tokens";

interface RoyalScreenShellProps {
  title: string;
  subtitle?: string;
  mainTabHeader?: boolean;
  headerRight?: ReactNode;
  onBackPress?: () => void;
  floatingAction?: ReactNode;
  bottomPadding?: number;
  children: ReactNode;
}

export function RoyalScreenShell({
  title,
  subtitle,
  mainTabHeader = false,
  headerRight,
  onBackPress,
  floatingAction,
  bottomPadding = 80,
  children,
}: RoyalScreenShellProps): JSX.Element {
  return (
    <View className="flex-1 bg-background">
      <SafeAreaView edges={["top"]} className="bg-background">
        {mainTabHeader ? (
          <RbcMainTabHeader title={title} subtitle={subtitle} rightSlot={headerRight} />
        ) : (
          <RbcScreenHeader
            title={title}
            subtitle={subtitle}
            onBackPress={onBackPress}
            rightSlot={headerRight}
          />
        )}
      </SafeAreaView>

      <TutorialScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{
          padding: RBC_SPACING.screen,
          paddingBottom: bottomPadding,
          gap: RBC_SPACING.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </TutorialScrollView>

      {floatingAction}
    </View>
  );
}
