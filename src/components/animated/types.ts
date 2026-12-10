export interface RbcAnimatedProps {
  size?: number;
  autoPlay?: boolean;
  loop?: boolean;
  playTrigger?: number;
  onAnimationFinish?: () => void;
  accessibilityLabel?: string;
}
