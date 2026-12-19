/** The products on a quote: the shared document-style table (see LineItemsTable in the kit). */

import { LineItemsTable, documentMoney } from "@/components/ui";
import type { QuotationResponse } from "../types";

export const quoteMoney = documentMoney;

export function QuoteItemsTable({ quote }: { quote: Pick<QuotationResponse, "items" | "discount_total" | "total_amount"> }) {
  return <LineItemsTable items={quote.items} discountTotal={quote.discount_total} total={quote.total_amount} caption="Products on this quote" />;
}
