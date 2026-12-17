import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "./cn";
import { UiIcon, type UiIconName } from "./icons";

/** danger is the quiet outlined button for a row; destructive is the solid one that confirms a delete or reject. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

/**
 * Rules: one primary (green) button per view. Secondary is the default for everything else.
 * Touch targets are 44px on phones and 40px on larger screens (36px for `sm`, which is for dense toolbars).
 * Loading keeps the button's width and blocks clicks, and announces itself to screen readers.
 */
const BASE =
  "tap inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium " +
  "transition-[background-color,border-color,color,box-shadow] duration-150 " +
  "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-offset-white " +
  "disabled:cursor-not-allowed aria-busy:cursor-progress";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-brand-800/70 bg-brand-gradient text-white shadow-brand hover:brightness-110 active:brightness-95 " +
    "focus-visible:ring-brand-600/35 disabled:border-navy-100 disabled:bg-none disabled:bg-navy-100 disabled:text-navy-400 disabled:shadow-none disabled:brightness-100",
  secondary:
    "border-navy-200 bg-white text-navy-800 shadow-card hover:border-navy-300 hover:bg-navy-50 active:bg-navy-100 " +
    "focus-visible:ring-brand-600/35 disabled:border-navy-100 disabled:bg-white disabled:text-navy-400 disabled:shadow-none",
  ghost:
    "border-transparent bg-transparent text-navy-600 hover:bg-navy-100 hover:text-navy-800 active:bg-navy-200 " +
    "focus-visible:ring-brand-600/35 disabled:text-navy-300",
  danger:
    "border-danger-200 bg-white text-danger-600 shadow-xs hover:border-danger-600/40 hover:bg-danger-50 active:bg-danger-50 " +
    "focus-visible:ring-danger-600/30 disabled:border-navy-100 disabled:text-navy-400 disabled:shadow-none",
  destructive:
    "border-danger-600 bg-danger-600 text-white shadow-xs hover:border-danger-700 hover:bg-danger-700 active:bg-danger-700 " +
    "focus-visible:ring-danger-600/30 disabled:border-danger-200 disabled:bg-danger-200 disabled:shadow-none",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-[13px] sm:min-h-8",
  md: "min-h-11 px-4 text-sm sm:min-h-9",
  lg: "min-h-11 px-5 text-sm",
};

/** The button look for a link or any element that is not a <button>, so a "New quote" link matches the real buttons. */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("size-4 motion-safe:animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and ignores clicks. Keep the label as it is, or change it to "Saving…". */
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  /** Phones only: show just the leading icon in a square button (the label stays for screen readers). Needs `leadingIcon`. */
  compactOnPhone?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({ variant = "secondary", size = "md", loading = false, leadingIcon, trailingIcon, compactOnPhone = false, disabled, type = "button", className, children, ref, onClick, ...rest }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      {...rest}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={cn(BASE, VARIANTS[variant], SIZES[size], compactOnPhone && leadingIcon ? "max-sm:size-11 max-sm:px-0!" : undefined, className)}
    >
      {loading ? <Spinner /> : leadingIcon}
      {compactOnPhone && leadingIcon ? <span className="max-sm:sr-only">{children}</span> : children}
      {!loading && trailingIcon}
    </button>
  );
}

export type IconButtonProps = Omit<ButtonProps, "children" | "leadingIcon" | "trailingIcon" | "size"> & {
  /** Required: icon-only buttons need a name for screen readers. */
  label: string;
  icon: UiIconName;
  size?: "sm" | "md";
};

/** A square, icon-only button. 44px on phones, 40px (or 32px for `sm`) on larger screens. */
export function IconButton({ label, icon, variant = "ghost", size = "md", className, ...rest }: IconButtonProps) {
  return (
    <Button {...rest} variant={variant} aria-label={label} title={label} className={cn("tap-square px-0!", size === "sm" ? "size-9 sm:size-8" : "size-11 sm:size-10", className)}>
      <UiIcon name={icon} className="size-[18px]" />
    </Button>
  );
}
