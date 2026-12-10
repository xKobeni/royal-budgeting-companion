import * as Haptics from "expo-haptics";

let hapticFeedbackEnabled = true;

export function setHapticFeedbackEnabled(enabled: boolean): void {
  hapticFeedbackEnabled = enabled;
}

export async function triggerLightHaptic(enabled = true): Promise<void> {
  if (!enabled || !hapticFeedbackEnabled) {
    return;
  }
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics may be unavailable on web or certain Android devices.
  }
}

export async function triggerSelectionHaptic(enabled = true): Promise<void> {
  if (!enabled || !hapticFeedbackEnabled) {
    return;
  }
  try {
    await Haptics.selectionAsync();
  } catch {
    // Ignore unsupported haptic environment errors.
  }
}
