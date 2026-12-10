import type { ReactNode } from "react";
import { Button } from "./Button";
import { cn } from "./cn";
import { UiIcon, type UiIconName } from "./icons";

/**
 * What to show when a list has nothing in it. It is an invitation: name the space, say what goes
 * in it, and offer the one action that fills it. Keep the action visible; never hide it behind the empty state.
 */
export function EmptyState({ icon = "inbox", title, description, action, className }: { icon?: UiIconName; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <div className="flex size-11 items-center justify-center rounded-xl border border-navy-100 bg-navy-50 text-navy-500">
        <UiIcon name={icon} className="size-5" />
      </div>
      <h3 className="mt-4 text-[15px] font-medium text-navy-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-5 text-navy-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** A request failed. Say what happened and offer a retry. Never show raw error text or a stack trace. */
export function ErrorState({ title = "Couldn't load this", description, onRetry, className }: { title?: string; description?: ReactNode; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center rounded-card border border-danger-200 bg-danger-50/60 px-6 py-10 text-center", className)}>
      <div className="flex size-11 items-center justify-center rounded-xl bg-white text-danger-600 shadow-xs">
        <UiIcon name="alert" className="size-5" />
      </div>
      <h3 className="mt-4 text-[15px] font-medium text-navy-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-5 text-navy-600">{description}</p>}
      {onRetry && (
        <Button className="mt-5" leadingIcon={<UiIcon name="refresh" />} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** A grey block that pulses while data loads. Size it like the thing it stands in for, so the page does not jump. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-shimmer rounded-control bg-navy-100 motion-reduce:animate-none", className)} />;
}
