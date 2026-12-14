import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
  type HTMLAttributes,
} from "react";
import { ArrowLeft, X } from "lucide-react-native";
import { Chip } from "heroui-native/chip";
import { Primary, containModalFocus, reducedMotion } from "./ui";
export { Toast as RbcToast, useToast as useRbcToast } from "heroui-native/toast";
export { RbcTextField, RbcSegmentedControl, RbcProgressBar } from "./ui";

export function RbcButton({
  label,
  ...props
}: Omit<ComponentProps<typeof Primary>, "children"> & { label: string }) {
  return <Primary {...props}>{label}</Primary>;
}
export function RbcIconButton({
  label,
  icon,
  onClick,
  disabled,
  tone = "surface",
  size = "md",
}: {
  label: string;
  icon: ReactNode;
  onClick?: ComponentProps<"button">["onClick"];
  disabled?: boolean;
  tone?: "surface" | "lavender" | "ghost" | "hero";
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      type="button"
      className={`rbc-icon-button is-${tone} size-${size}`}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
    </button>
  );
}
export function RbcCard({
  variant = "surface",
  className = "",
  ...props
}: HTMLAttributes<HTMLElement> & { variant?: "surface" | "elevated" | "lavender" | "muted" }) {
  return <section {...props} className={`rbc-card is-${variant} ${className}`} />;
}
export function RbcScreen({ children, header }: { children: ReactNode; header?: ReactNode }) {
  return (
    <div className="rbc-screen">
      {header}
      <main className="rbc-screen-body">{children}</main>
    </div>
  );
}
export function RbcScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="rbc-screen-header">
      {onBack && (
        <RbcIconButton
          size="sm"
          label="Go back"
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            onBack();
          }}
          icon={<ArrowLeft size={18} color="currentColor" />}
        />
      )}
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}
export function RbcSectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rbc-section-header">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button type="button" className="rbc-text-button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
export function RbcChip({ label, ...props }: ComponentProps<typeof Chip> & { label: string }) {
  return (
    <Chip
      color="accent"
      variant="soft"
      size="sm"
      {...props}
      style={{ minHeight: props.onPress ? 44 : 28 }}
    >
      <Chip.Label
        style={{ fontFamily: "PlusJakartaSans_600SemiBold", fontSize: 12, lineHeight: 16 }}
      >
        {label}
      </Chip.Label>
    </Chip>
  );
}
export function RbcEmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <RbcCard className="rbc-empty-state">
      {icon && <div className="rbc-development-icon">{icon}</div>}
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {actionLabel && onAction && <RbcButton label={actionLabel} onPress={onAction} size="md" />}
    </RbcCard>
  );
}

type OverlayProps = {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode | ((dismiss: () => void) => ReactNode);
  onClose: () => void;
  closeDisabled?: boolean;
};
function Overlay({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  closeDisabled = false,
  sheet = false,
}: OverlayProps & { sheet?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backdropPress = useRef(false);
  const grip = useRef<{ id: number; x: number; y: number } | null>(null);
  const finishDismiss = () => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    onClose();
  };
  const dismiss = () => {
    if (timer.current !== null || closing || closeDisabled) return;
    if (reducedMotion()) {
      onClose();
      return;
    }
    setClosing(true);
    // Animation end handles the normal path. Keep a fallback when motion changes mid-close.
    timer.current = setTimeout(finishDismiss, 300);
  };
  function outside(x: number, y: number) {
    const bounds = dialog.current?.getBoundingClientRect();
    return bounds && (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom);
  }
  useEffect(() => {
    const node = dialog.current!;
    if (!open) {
      node.close();
      return;
    }
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      node.close();
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className={`rbc-modal ${sheet ? "rbc-sheet" : ""} ${closing ? "is-closing" : ""}`}
      aria-labelledby={id}
      aria-describedby={description ? `${id}-description` : undefined}
      onClose={() => setClosing(false)}
      onKeyDown={containModalFocus}
      onAnimationEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          (event.animationName === "rbc-sheet-out" || event.animationName === "rbc-dialog-out")
        )
          finishDismiss();
      }}
      onPointerDown={(event) => {
        backdropPress.current =
          event.target === event.currentTarget && !!outside(event.clientX, event.clientY);
      }}
      onClick={(event) => {
        if (
          backdropPress.current &&
          event.target === event.currentTarget &&
          outside(event.clientX, event.clientY)
        )
          dismiss();
        backdropPress.current = false;
      }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      {sheet && (
        <div
          className="rbc-sheet-grabber"
          aria-hidden="true"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || closeDisabled || closing) return;
            grip.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onLostPointerCapture={() => {
            grip.current = null;
          }}
          onPointerUp={(event) => {
            const start = grip.current;
            grip.current = null;
            if (
              start?.id === event.pointerId &&
              event.clientY - start.y >= Math.max(56, Math.abs(event.clientX - start.x) * 1.25)
            )
              dismiss();
          }}
        />
      )}
      <div className="rbc-modal-header">
        <div>
          <h2 id={id}>{title}</h2>
          {description && <p id={`${id}-description`}>{description}</p>}
        </div>
        <RbcIconButton
          tone="ghost"
          size="sm"
          label="Close"
          disabled={closing || closeDisabled}
          icon={<X size={20} color="currentColor" />}
          onClick={dismiss}
        />
      </div>
      <div className="rbc-modal-body" inert={closing}>
        {children}
      </div>
      {footer && (
        <footer inert={closing}>{typeof footer === "function" ? footer(dismiss) : footer}</footer>
      )}
    </dialog>
  );
}
export function RbcDialog(props: OverlayProps) {
  return <Overlay {...props} />;
}
export function RbcBottomSheet(props: OverlayProps) {
  return <Overlay {...props} sheet />;
}
