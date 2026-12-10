import { BottomSheet, CloseButton, type BottomSheetRef, useThemeColor } from "heroui-native";
import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  TurboModuleRegistry,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMotionPreference } from "@/theme/MotionPreferenceContext";
import { RBC_FONT_FAMILIES } from "@/theme/tokens";

export type { BottomSheetRef as RbcBottomSheetRef };

export interface RbcBottomSheetProps {
  title: string;
  description?: string;
  detents?: ("auto" | number)[];
  children: ReactNode;
  footer?: ReactNode;
  onDismiss?: () => void;
  onVisibilityChange?: (visible: boolean) => void;
}

const isTrueSheetLinked = TurboModuleRegistry.get("TrueSheetModule") != null;

export const RbcBottomSheet = forwardRef<BottomSheetRef, RbcBottomSheetProps>(
  function RbcBottomSheet(
    { title, description, detents = ["auto"], children, footer, onDismiss, onVisibilityChange },
    ref
  ) {
    if (isTrueSheetLinked) {
      return (
        <NativeTrueSheetWrapper
          ref={ref}
          title={title}
          description={description}
          detents={detents}
          footer={footer}
          onDismiss={onDismiss}
          onVisibilityChange={onVisibilityChange}
        >
          {children}
        </NativeTrueSheetWrapper>
      );
    }

    return (
      <FallbackModalSheet
        ref={ref}
        title={title}
        description={description}
        footer={footer}
        onDismiss={onDismiss}
        onVisibilityChange={onVisibilityChange}
      >
        {children}
      </FallbackModalSheet>
    );
  }
);

const NativeTrueSheetWrapper = forwardRef<BottomSheetRef, RbcBottomSheetProps>(
  function NativeTrueSheetWrapper(
    { title, description, detents = ["auto"], children, footer, onDismiss, onVisibilityChange },
    ref
  ) {
    const surfaceColor = useThemeColor("surface");
    const { effectiveReducedMotion } = useMotionPreference();
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const maxContentHeight = Math.max(
      1,
      windowHeight - insets.top - insets.bottom - 16
    );
    const maxDetent = Math.min(1, maxContentHeight / Math.max(windowHeight, 1));
    const safeDetents = detents.map((detent) =>
      typeof detent === "number" ? Math.min(detent, maxDetent) : detent
    );
    const scrollableRef = useRef<ScrollViewInstance>(null);

    return (
      <BottomSheet
        ref={ref}
        detents={safeDetents}
        maxContentHeight={maxContentHeight}
        backgroundColor={surfaceColor}
        backgroundStyle={{ backgroundColor: surfaceColor }}
        cornerRadius={28}
        dimmed
        dimColor="#000000"
        dimOpacity={0.45}
        dismissible
        draggable
        grabber
        insetAdjustment="automatic"
        scrollableRef={scrollableRef}
        scrollableOptions={{
          contentInsetAdjustment: "automatic",
          keyboardScrollOffset: 12,
        }}
        animation={effectiveReducedMotion ? "disable-all" : undefined}
        onDidPresent={() => onVisibilityChange?.(true)}
        onDidDismiss={() => {
          onVisibilityChange?.(false);
          onDismiss?.();
        }}
      >
        <BottomSheet.Content
          className="overflow-hidden rounded-t-[28px] bg-surface"
          style={{ backgroundColor: surfaceColor, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
        >
          <BottomSheet.Header
            isSticky
            className="flex-row items-center justify-between gap-3"
            style={{
              backgroundColor: surfaceColor,
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 8,
            }}
          >
            <View className="flex-1 gap-1">
              <BottomSheet.Title
                className="text-foreground"
                style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
              >
                {title}
              </BottomSheet.Title>
              {description ? (
                <BottomSheet.Description className="text-muted">
                  {description}
                </BottomSheet.Description>
              ) : null}
            </View>
            <BottomSheet.Close aria-label="Close sheet" className="min-h-[44px] min-w-[44px]" />
          </BottomSheet.Header>

          <BottomSheet.Body className="flex-1" style={{ paddingHorizontal: 0 }}>
            <ScrollView
              ref={scrollableRef}
              style={{ flexGrow: 1, flexShrink: 1, minHeight: 0, backgroundColor: surfaceColor }}
              contentContainerStyle={{
                gap: 12,
                paddingHorizontal: 20,
                paddingTop: 8,
                paddingBottom: 20,
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </BottomSheet.Body>

          {footer ? (
            <BottomSheet.Footer
              isSticky
              className="border-t border-border bg-surface"
              style={{
                backgroundColor: surfaceColor,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 12,
              }}
            >
              {footer}
            </BottomSheet.Footer>
          ) : null}
        </BottomSheet.Content>
      </BottomSheet>
    );
  }
);

const FallbackModalSheet = forwardRef<BottomSheetRef, Omit<RbcBottomSheetProps, "detents">>(
  function FallbackModalSheet(
    { title, description, children, footer, onDismiss, onVisibilityChange },
    ref
  ) {
    const { effectiveReducedMotion } = useMotionPreference();
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const surfaceColor = useThemeColor("surface");
    const borderColor = useThemeColor("border");
    const maxPanelHeight = Math.max(
      1,
      windowHeight - insets.top - insets.bottom - 16
    );
    const [visible, setVisible] = useState(false);

    const closeSheet = () => {
      setVisible(false);
      onVisibilityChange?.(false);
      onDismiss?.();
    };

    useImperativeHandle(
      ref,
      () => ({
        present: async () => {
          setVisible(true);
          onVisibilityChange?.(true);
        },
        resize: async () => {
          // Fallback Modal auto-fits content up to max height.
        },
        dismiss: async () => {
          closeSheet();
        },
        dismissStack: async () => {
          closeSheet();
        },
      }),
      [onDismiss, onVisibilityChange]
    );

    return (
      <Modal
        visible={visible}
        transparent
        animationType={effectiveReducedMotion ? "none" : "slide"}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closeSheet}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end bg-black/45"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss sheet"
            onPress={closeSheet}
            className="flex-1"
          />

          <View
            className="flex-shrink rounded-t-[28px] border-t border-border"
            style={{
              maxHeight: maxPanelHeight,
              backgroundColor: surfaceColor,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderTopColor: borderColor,
              paddingBottom: Math.max(insets.bottom, 12),
            }}
          >
            <View className="mb-3 items-center">
              <View className="h-1 w-10 rounded-full bg-border" />
            </View>

            <View
              className="mb-3 flex-row items-center justify-between gap-3"
              style={{ paddingHorizontal: 20 }}
            >
              <View className="flex-1 gap-1">
                <Text
                  className="text-lg text-foreground"
                  style={{ fontFamily: RBC_FONT_FAMILIES.bold }}
                >
                  {title}
                </Text>
                {description ? (
                  <Text
                    className="text-xs text-muted"
                    style={{ fontFamily: RBC_FONT_FAMILIES.regular }}
                  >
                    {description}
                  </Text>
                ) : null}
              </View>
              <CloseButton
                onPress={closeSheet}
                aria-label="Close sheet"
                className="min-h-[44px] min-w-[44px]"
              />
            </View>

            <ScrollView
              style={{
                flexShrink: 1,
                minHeight: 0,
                backgroundColor: surfaceColor,
              }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: 20 }}
            >
              {children}
            </ScrollView>

            {footer ? (
              <View
                className="border-t border-border"
                style={{ borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 }}
              >
                {footer}
              </View>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);
