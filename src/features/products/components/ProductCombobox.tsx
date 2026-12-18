"use client";

/**
 * ProductCombobox — pick a product from a dropdown that lists the catalogue as soon as it opens,
 * and narrows as you type (name or SKU). Nobody has to remember product names.
 *
 * - Click, focus or the chevron opens the list (first 50 active products); typing filters it on the server.
 * - Arrow keys move, Enter picks, Escape closes.
 * - `onCustom` adds a "Use “text” as a custom item" row for things that are not in the catalogue.
 * - Controlled text mode (`value` + `onValueChange`) is for table cells where the typed name is kept;
 *   without it the input clears after a pick (the "Add item" box on a sale).
 * The list is rendered in a portal and positioned from the input, so scrolling tables never clip it.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { listProducts, type ProductListItem } from "@/features/products/api/products";
import { formatRupees } from "@/lib/shared/format";

type Props = {
  token: string | null;
  onPick: (product: ProductListItem) => void;
  /** Offer typed text as a custom item. Omit when only catalogue products are allowed. */
  onCustom?: (name: string) => void;
  /** Controlled text. Omit for an input that clears after each pick. */
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  "aria-label"?: string;
  id?: string;
  className?: string;
};

const FIELD =
  "min-h-11 w-full rounded-control border border-navy-200 bg-white pl-3 pr-9 text-base text-navy-800 shadow-xs outline-none transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 sm:min-h-9 sm:text-sm";

export default function ProductCombobox({ token, onPick, onCustom, value, onValueChange, placeholder = "Search products", id, className, ...rest }: Props) {
  const controlled = value !== undefined;
  const [inner, setInner] = useState("");
  const text = controlled ? value : inner;
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false); // user typed since opening: only then filter by the text
  const [items, setItems] = useState<ProductListItem[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; maxH: number; up: boolean } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const term = dirty ? text.trim() : "";

  const place = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 220 && above > below;
    setRect({ left: r.left, top: up ? r.top - 6 : r.bottom + 6, width: Math.max(r.width, 280), maxH: Math.min(320, Math.max(160, up ? above : below)), up });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  // Load while open. The first load is immediate; typing waits for a short pause.
  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setState("loading");
      listProducts(token, { q: term || undefined, active: true, limit: 50 })
        .then((res) => {
          if (cancelled) return;
          setItems(res.items);
          setActive(0);
          setState("idle");
        })
        .catch(() => {
          if (!cancelled) setState("error");
        });
    }, term ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, token, term]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wrapRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
      setDirty(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const customText = onCustom && dirty && text.trim() ? text.trim() : "";
  const rows = items.length + (customText ? 1 : 0);

  function setText(next: string) {
    if (controlled) onValueChange?.(next);
    else setInner(next);
  }

  function pick(product: ProductListItem) {
    onPick(product);
    if (controlled) onValueChange?.(product.name);
    else setInner("");
    setOpen(false);
    setDirty(false);
  }

  function pickCustom() {
    if (!customText) return;
    onCustom?.(customText);
    if (!controlled) setInner("");
    setOpen(false);
    setDirty(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(rows - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (active < items.length) pick(items[active]);
      else pickCustom();
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setDirty(false);
    }
  }

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const list =
    open && rect
      ? createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            style={{ left: rect.left, width: rect.width, maxHeight: rect.maxH, ...(rect.up ? { bottom: window.innerHeight - rect.top } : { top: rect.top }) }}
            className="fixed z-[1300] m-0 list-none overflow-y-auto rounded-card border border-navy-200/80 bg-white p-1.5 shadow-glass"
          >
            {state === "loading" && items.length === 0 && <li className="px-3 py-3 text-sm text-navy-500">Loading products…</li>}
            {state === "error" && <li className="px-3 py-3 text-sm text-danger-600">Couldn’t load products. Close and try again.</li>}
            {state === "idle" && items.length === 0 && !customText && <li className="px-3 py-3 text-sm text-navy-500">{term ? "No product matches." : "No active products yet."}</li>}
            {items.map((p, index) => {
              const price = p.offer_price ?? p.price;
              return (
                <li key={p.id} role="option" aria-selected={index === active} data-index={index}>
                  <button
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(p)}
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left sm:min-h-10 ${index === active ? "bg-brand-50" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-navy-900">{p.name}</span>
                      {p.sku && <span className="block truncate text-xs text-navy-500">{p.sku}</span>}
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums text-navy-800">
                      {formatRupees(price)}
                      {p.offer_price && <span className="block text-xs text-navy-400 line-through">{formatRupees(p.price)}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
            {customText && (
              <li role="option" aria-selected={active === items.length} data-index={items.length} className={items.length ? "mt-1 border-t border-navy-100 pt-1" : ""}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(items.length)}
                  onClick={pickCustom}
                  className={`min-h-11 w-full rounded-control px-3 py-2 text-left text-sm font-medium text-brand-700 sm:min-h-10 ${active === items.length ? "bg-brand-50" : ""}`}
                >
                  Use “{customText}” as a custom item
                </button>
              </li>
            )}
          </ul>,
          document.body,
        )
      : null;

  return (
    <div ref={wrapRef} className={`relative ${className ?? ""}`}>
      <input
        {...rest}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        className={FIELD}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? "Close product list" : "Show product list"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (open) {
            setOpen(false);
            setDirty(false);
          } else {
            wrapRef.current?.querySelector("input")?.focus();
            setOpen(true);
          }
        }}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-navy-400 hover:text-navy-700"
      >
        <svg className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {list}
    </div>
  );
}
