import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "./cn";

/**
 * Table parts with one look: a tinted header row, quiet row lines, a hover tint and tabular figures.
 * Wrap in a Card with `padded={false}` so the header runs edge to edge. Numeric columns use `align="right"`.
 * On phones, show a card list instead of a wide table, so nothing scrolls sideways.
 */
export function TableWrap({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto", className)}>{children}</div>;
}

export function Table({ className, ...rest }: HTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-left text-sm tabular-nums", className)} {...rest} />;
}

export function THead({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("border-y border-navy-100 bg-navy-50/80", className)} {...rest} />;
}

export function Th({ align = "left", className, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" | "center" }) {
  return <th scope="col" className={cn("whitespace-nowrap px-4 py-2.5 text-[13px] font-medium text-navy-500 first:pl-5 last:pr-5", align === "right" && "text-right", align === "center" && "text-center", className)} {...rest} />;
}

export function Tr({ interactive = false, className, ...rest }: HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return <tr className={cn("border-b border-navy-100 last:border-0", interactive && "cursor-pointer transition-colors hover:bg-brand-50/50", className)} {...rest} />;
}

export function Td({ align = "left", className, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { align?: "left" | "right" | "center" }) {
  return <td className={cn("px-4 py-3 text-navy-700 first:pl-5 last:pr-5", align === "right" && "text-right", align === "center" && "text-center", className)} {...rest} />;
}
