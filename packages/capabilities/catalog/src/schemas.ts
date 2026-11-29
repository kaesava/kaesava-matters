import { z } from "zod";

const moneyString = z.string().regex(/^-?\d+(\.\d{1,2})?$/, "Must be a valid monetary amount");

export const CreateCatalogItemInput = z
  .object({
    sku: z.string().max(80).nullable().optional(),
    name: z.string().min(1).max(255),
    description: z.string().max(2000).nullable().optional(),
    itemType: z.string().min(1).max(32).default("SERVICE"),
    category: z.string().max(100).nullable().optional(),
    unitOfMeasure: z.string().min(1).max(32).default("EACH"),
    searchAliases: z.string().max(500).nullable().optional(),
    unitCostExTax: moneyString.default("0.00"),
    markupPct: moneyString.default("0.00"),
    sellPriceExTax: moneyString.default("0.00"),
    taxCode: z.string().min(1).max(32).default("TAX"),
    isFavourite: z.boolean().default(false),
    supplierName: z.string().max(255).nullable().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export type CreateCatalogItemInputType = z.infer<typeof CreateCatalogItemInput>;

export const UpdateCatalogItemInput = CreateCatalogItemInput.partial()
  .extend({ id: z.string().uuid() })
  .strict();

export type UpdateCatalogItemInputType = z.infer<typeof UpdateCatalogItemInput>;

export const CatalogIdInput = z.object({ id: z.string().uuid() }).strict();

export const CatalogSearchInput = z
  .object({
    query: z.string().max(120).optional(),
    category: z.string().max(100).optional(),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .strict();

export function calculateSellPriceFromMarkup(unitCostExTax: string, markupPct: string): string {
  const cost = Number.parseFloat(unitCostExTax) || 0;
  const markup = Number.parseFloat(markupPct) || 0;
  return (cost * (1 + markup / 100)).toFixed(2);
}
