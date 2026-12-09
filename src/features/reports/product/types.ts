/** Shapes returned by GET /reports/products (routes/reports.py, services/product_report_service.py). Money is a decimal string. */

/** A product's dropdown choice from Settings -> Product fields, e.g. Material: Steel. */
export type ProductVariant = { field: string; label: string; value: string };

export type ProductRow = {
  product_id: number;
  name: string;
  sku: string | null;
  /** Offer price when set, else list price. */
  price: string;
  is_active: boolean;
  variants: ProductVariant[];
  /** 1 = the product with the most leads. */
  rank: number;
  /** Contacts that have the product attached, counted by when it was attached. */
  leads: number;
  /** The product's leads as a percent of all leads that have any product. */
  share: number | null;
  quoted_leads: number;
  sold_leads: number;
  /** sold / leads; null when the product had no leads. */
  conversion_rate: number | null;
  /** Units those leads asked for, e.g. "6". */
  quantity: string;
  interest_value: string;
  sales_value: string;
};

export type VariantOption = {
  value: string;
  products: number;
  leads: number;
  share: number | null;
  sold_leads: number;
  conversion_rate: number | null;
  sales_value: string;
};

/** One dropdown field with every option, only present when the tenant defined such a field. */
export type VariantGroup = { field: string; label: string; options: VariantOption[] };

export type ProductSummary = {
  leads: number;
  products_listed: number;
  products_with_leads: number;
  quoted_leads: number;
  sold_leads: number;
  conversion_rate: number | null;
  interest_value: string;
  sales_value: string;
  top_product: { name: string; leads: number } | null;
  top_by_conversion: { name: string; conversion_rate: number; leads: number } | null;
  top_variant: { field_label: string; value: string; leads: number } | null;
  has_variants: boolean;
};

export type ProductReportResponse = {
  summary: ProductSummary;
  items: ProductRow[];
  variants: VariantGroup[];
  total: number;
  generated_at: string;
};

export type ProductFilters = { from?: string; to?: string; employee?: number };
