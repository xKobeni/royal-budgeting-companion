import { technicalRoutesEnabled, TechnicalUnavailable } from "../application/technical";
import Foundation from "../components/Foundation";
import { useLocalSearchParams } from "expo-router";
import VisualParityPreview from "../components/VisualParityPreview";
export default function Route() {
  const { visual } = useLocalSearchParams();
  return technicalRoutesEnabled ? (
    visual === "1" ? (
      <VisualParityPreview />
    ) : (
      <Foundation />
    )
  ) : (
    <TechnicalUnavailable />
  );
}
