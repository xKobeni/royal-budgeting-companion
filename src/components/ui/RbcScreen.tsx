import type { JSX, ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { RBC_SPACING } from "@/theme/tokens";

export interface RbcScreenProps {
  children: ReactNode;
  header?: ReactNode;
  floatingAction?: ReactNode;
  scroll?: boolean;
  safeAreaTop?: boolean;
  bottomPadding?: number;
  className?: string;
}

export function RbcScreen({
  children,
  header,
  floatingAction,
  scroll = true,
  safeAreaTop = true,
  bottomPadding = 96,
  className,
}: RbcScreenProps): JSX.Element {
  const body = scroll ? (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{
        paddingHorizontal: RBC_SPACING.screen,
        paddingTop: RBC_SPACING.md,
        paddingBottom: bottomPadding,
        gap: RBC_SPACING.lg,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      className="flex-1 bg-background"
      style={{
        paddingHorizontal: RBC_SPACING.screen,
        paddingTop: RBC_SPACING.md,
        paddingBottom: bottomPadding,
        gap: RBC_SPACING.lg,
      }}
    >
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className={`flex-1 bg-background ${className ?? ""}`}
    >
      {safeAreaTop ? (
        <SafeAreaView edges={["top"]} className="bg-background">
          {header}
        </SafeAreaView>
      ) : (
        header
      )}
      {body}
      {floatingAction}
    </KeyboardAvoidingView>
  );
}
