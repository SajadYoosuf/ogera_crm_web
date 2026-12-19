import { cn } from "@/components/ui";
import { formatRupees } from "@/lib/shared/format";

/** What a customer pays for a product, and how far that is below the list price. */
export function pricing(price: string | number, offer: string | number | null | undefined) {
  const list = Number(price) || 0;
  const hasOffer = offer !== null && offer !== undefined && offer !== "" && Number(offer) < list;
  const pays = hasOffer ? Number(offer) : list;
  return { list, pays, hasOffer, saving: list - pays, percent: hasOffer && list > 0 ? Math.round(((list - pays) / list) * 100) : 0 };
}

/** The price in a list: what the customer pays, with the list price struck through when there is an offer. */
export function PriceTag({ price, offer, className }: { price: string; offer: string | null; className?: string }) {
  const p = pricing(price, offer);
  return (
    <div className={cn("text-right tabular-nums", className)}>
      <p className="text-base font-semibold text-navy-900">{formatRupees(p.pays)}</p>
      {p.hasOffer && (
        <p className="mt-0.5 flex items-center justify-end gap-1.5 text-xs">
          <s className="text-navy-400"><span className="sr-only">List price </span>{formatRupees(p.list)}</s>
          {p.percent > 0 && <span className="rounded-full bg-brand-50 px-1.5 py-0.5 font-medium text-brand-700">{p.percent}% off</span>}
        </p>
      )}
    </div>
  );
}
