import { useTabSwipeBlock } from "@/navigation/useTabSwipeBlock";
import { BottomSheet, CloseButton, type BottomSheetRef, useThemeColor } from "heroui-native";
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TurboModuleRegistry,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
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

/**
 * Phase 05C.1: Android always uses the Modal backend.
 *
 * The native TrueSheet backend rendered blank sheet content in the standalone
 * release APK while forms worked in development (Expo Go has no TrueSheet
 * module, so development exercised the Modal backend). Until the native path
 * is verified on-device, Android stays on the hardened React Native Modal
 * backend in every build. iOS keeps the native TrueSheet path.
 */
const useNativeTrueSheetBackend = Platform.OS !== "android" && isTrueSheetLinked;

export const RbcBottomSheet = forwardRef<BottomSheetRef, RbcBottomSheetProps>(
  function RbcBottomSheet(
    { title, description, detents = ["auto"], children, footer, onDismiss, onVisibilityChange },
    ref
  ) {
    const [swipeBlocked, setSwipeBlocked] = useState(false);
    useTabSwipeBlock(swipeBlocked);
    const handleVisibility = useCallback(
      (visible: boolean) => {
        setSwipeBlocked(visible);
        onVisibilityChange?.(visible);
      },
      [onVisibilityChange]
    );
    if (useNativeTrueSheetBackend) {
      return (
        <NativeTrueSheetWrapper
          ref={ref}
          title={title}
          description={description}
          detents={detents}
          footer={footer}
          onDismiss={onDismiss}
          onVisibilityChange={handleVisibility}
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
        onVisibilityChange={handleVisibility}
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
    const foregroundColor = useThemeColor("foreground");
    const mutedColor = useThemeColor("muted");
    const { effectiveReducedMotion } = useMotionPreference();
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const maxContentHeight = Math.max(1, windowHeight - insets.top - insets.bottom - 16);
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
          style={{
            backgroundColor: surfaceColor,
            alignSelf: "stretch",
            width: "100%",
            overflow: "hidden",
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
          }}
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
                style={{ fontFamily: RBC_FONT_FAMILIES.bold, color: foregroundColor }}
              >
                {title}
              </BottomSheet.Title>
              {description ? (
                <BottomSheet.Description className="text-muted" style={{ color: mutedColor }}>
                  {description}
                </BottomSheet.Description>
              ) : null}
            </View>
            <BottomSheet.Close
              aria-label="Close sheet"
              className="min-h-[44px] min-w-[44px]"
              style={{ minHeight: 44, minWidth: 44 }}
            />
          </BottomSheet.Header>

          <BottomSheet.Body
            className="flex-1"
            style={{
              paddingHorizontal: 0,
              flexGrow: 1,
              flexShrink: 1,
              minHeight: 0,
            }}
          >
            <ScrollView
              ref={scrollableRef}
              style={{
                flexGrow: 1,
                flexShrink: 1,
                minHeight: 0,
                maxHeight: maxContentHeight,
                backgroundColor: surfaceColor,
              }}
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
    const foregroundColor = useThemeColor("foreground");
    const mutedColor = useThemeColor("muted");
    const maxPanelHeight = Math.max(1, windowHeight - insets.top - insets.bottom - 16);
    const [visible, setVisible] = useState(false);

    const closeSheet = useCallback(() => {
      setVisible(false);
      onVisibilityChange?.(false);
      onDismiss?.();
    }, [onDismiss, onVisibilityChange]);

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
      [closeSheet, onVisibilityChange]
    );

    return (
      <Modal
        visible={visible}
        transparent
        animationType={effectiveReducedMotion ? "none" : "slide"}
        statusBarTranslucent
        navigationBarTranslucent
        hardwareAccelerated
        onRequestClose={closeSheet}
      >
        {/* Gesture handler renders into a separate window for RN Modals on
            Android, so sheet content needs its own root inside the Modal. */}
        <GestureHandlerRootView style={fallbackStyles.backdrop}>
          {/* Android modal windows already use SOFT_INPUT_ADJUST_RESIZE, so the
              keyboard resizes this container; only iOS needs padding behavior. */}
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={fallbackStyles.backdrop}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss sheet"
              onPress={closeSheet}
              style={fallbackStyles.backdropDismiss}
            />

            <View
              style={[
                fallbackStyles.panel,
                {
                  maxHeight: maxPanelHeight,
                  backgroundColor: surfaceColor,
                  borderTopColor: borderColor,
                  paddingBottom: Math.max(insets.bottom, 12),
                },
              ]}
            >
              <View style={fallbackStyles.grabberTrack}>
                <View style={[fallbackStyles.grabber, { backgroundColor: borderColor }]} />
              </View>

              <View style={fallbackStyles.header}>
                <View style={fallbackStyles.headerText}>
                  <Text
                    style={[
                      fallbackStyles.title,
                      { fontFamily: RBC_FONT_FAMILIES.bold, color: foregroundColor },
                    ]}
                  >
                    {title}
                  </Text>
                  {description ? (
                    <Text
                      style={[
                        fallbackStyles.description,
                        { fontFamily: RBC_FONT_FAMILIES.regular, color: mutedColor },
                      ]}
                    >
                      {description}
                    </Text>
                  ) : null}
                </View>
                <CloseButton
                  onPress={closeSheet}
                  aria-label="Close sheet"
                  className="min-h-[44px] min-w-[44px]"
                  style={{ minHeight: 44, minWidth: 44 }}
                />
              </View>

              <ScrollView
                style={[
                  fallbackStyles.body,
                  { maxHeight: maxPanelHeight, backgroundColor: surfaceColor },
                ]}
                contentContainerStyle={fallbackStyles.bodyContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {children}
              </ScrollView>

              {footer ? (
                <View
                  style={[
                    fallbackStyles.footer,
                    { borderTopColor: borderColor, backgroundColor: surfaceColor },
                  ]}
                >
                  {footer}
                </View>
              ) : null}
            </View>
          </KeyboardAvoidingView>
        </GestureHandlerRootView>
      </Modal>
    );
  }
);

/**
 * Explicit native styles for every critical piece of sheet geometry so the
 * Modal backend never depends on className resolution for layout.
 */
const fallbackStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  backdropDismiss: {
    flex: 1,
  },
  panel: {
    width: "100%",
    alignSelf: "stretch",
    overflow: "hidden",
    borderTopWidth: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  grabberTrack: {
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 4,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  description: {
    fontSize: 12,
    lineHeight: 16,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  bodyContent: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
});
