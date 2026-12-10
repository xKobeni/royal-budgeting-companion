import type { JSX } from "react";
import { Image, View } from "react-native";

interface RbcCrestProps {
  size?: number;
  withFrame?: boolean;
}

export function RbcCrest({ size = 48, withFrame = true }: RbcCrestProps): JSX.Element {
  const image = (
    <Image
      source={require("@/assets/branding/school-logo.png")}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible
      accessibilityLabel="Official school crest"
    />
  );

  if (!withFrame) {
    return image;
  }

  return (
    <View
      className="items-center justify-center rounded-2xl bg-white/95 p-1.5 shadow-sm"
      style={{ width: size + 12, height: size + 12 }}
    >
      {image}
    </View>
  );
}
