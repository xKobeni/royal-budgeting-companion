import { createContext, useContext } from "react";

export const SplashPreviewContext = createContext<(() => void) | null>(null);

export function useSplashPreview(): () => void {
  const replaySplash = useContext(SplashPreviewContext);
  if (!replaySplash) {
    throw new Error("useSplashPreview must be used inside the application navigator");
  }
  return replaySplash;
}
