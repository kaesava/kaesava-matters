import type { CreateCatalogItemInputType, UpdateCatalogItemInputType } from "./schemas.js";

export interface CatalogItemRecord {
  id: string;
  sku: string | null;
  name: string;
  description: string | null;
  itemType: string;
  category: string | null;
  unitOfMeasure: string;
  unitCostExTax: string;
  markupPct: string;
  sellPriceExTax: string;
  taxCode: string;
  isFavourite: boolean;
  supplierName: string | null;
}

export interface CatalogUiConfig {
  pageTitle: string;
  pageSubtitle: string;
  itemSingular: string;
  itemPlural: string;
  addItemCta: string;
  searchPlaceholder: string;
  emptyMessage: string;
  itemTypes: ReadonlyArray<{ value: string; label: string }>;
  defaultItemType: string;
  enableCostMarkup: boolean;
}

export interface CatalogWorkspaceData {
  items: readonly CatalogItemRecord[];
  isLoading?: boolean;
  search: string;
  onSearchChange: (val: string) => void;
  onCreate: (input: CreateCatalogItemInputType) => Promise<void>;
  onUpdate: (input: UpdateCatalogItemInputType) => Promise<void>;
  onArchive: (id: string) => Promise<void>;
  isMutating?: boolean;
}
