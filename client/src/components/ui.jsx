import { useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";
import { CircleNotchIcon, WarningCircleIcon } from "@phosphor-icons/react";

const BUTTON_BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 py-2 text-base font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50";

const BUTTON_VARIANTS = {
  primary:
    "border-action bg-action text-white enabled:hover:border-action-hover enabled:hover:bg-action-hover [a&]:hover:border-action-hover [a&]:hover:bg-action-hover",
  secondary:
    "border-line-strong bg-surface text-ink enabled:hover:bg-tint [a&]:hover:bg-tint",
  quiet:
    "border-transparent text-ink-muted enabled:hover:bg-tint enabled:hover:text-ink [a&]:hover:bg-tint [a&]:hover:text-ink",
  danger:
    "border-alert bg-alert text-white enabled:hover:border-alert-hover enabled:hover:bg-alert-hover",
};

export function Button({ variant = "primary", busy = false, disabled, className = "", children, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    >
      {busy && <CircleNotchIcon size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", className = "", ...props }) {
  return <Link className={`${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${className}`} {...props} />;
}

export function TextLink({ className = "", ...props }) {
  return (
    <Link
      className={`font-semibold text-action underline underline-offset-4 hover:text-action-hover hover:decoration-2 ${className}`}
      {...props}
    />
  );
}

// `children` is a function that receives the props linking the control to its
// label, hint and error.
export function Field({ label, optional, hint, error, children }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="font-normal text-ink-muted"> {optional}</span>}
      </label>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm font-semibold text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Notice({ tone = "alert", action, className = "", children }) {
  const tones = {
    alert: "border-alert bg-alert-tint text-alert",
    caution: "border-caution bg-caution-tint text-caution",
  };
  return (
    <div
      role={tone === "alert" ? "alert" : "status"}
      className={`flex gap-3 rounded-md border px-4 py-3 text-sm ${tones[tone]} ${className}`}
    >
      <WarningCircleIcon size={20} weight="bold" className="mt-px shrink-0" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <p className="min-w-0 flex-1 basis-48">{children}</p>
        {action}
      </div>
    </div>
  );
}

export function NoticeAction(props) {
  return (
    <button
      type="button"
      className="min-h-8 rounded font-semibold underline underline-offset-4 hover:decoration-2 disabled:opacity-50"
      {...props}
    />
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="max-w-md py-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mt-1 text-ink-muted">{children}</div>}
    </div>
  );
}

export function Skeleton({ label, lines = 4 }) {
  const widths = ["w-2/5", "w-full", "w-11/12", "w-3/4", "w-full", "w-1/2"];
  return (
    <div role="status" className="animate-pulse space-y-3 py-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`h-4 rounded bg-line ${widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

// Native <dialog>: focus trapping, Escape and focus return come with it.
export function ConfirmDialog({ open, title, body, confirmLabel, cancelLabel, danger, onConfirm, onClose }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-lg bg-surface p-6 text-ink shadow-xl"
    >
      <h2 id={titleId} className="text-xl font-bold">
        {title}
      </h2>
      <p className="mt-2 text-ink-muted">{body}</p>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
