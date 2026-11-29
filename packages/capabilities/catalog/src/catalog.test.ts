import { describe, it, expect } from "vitest";
import { CreateCatalogItemInput, calculateSellPriceFromMarkup } from "./schemas.js";

describe("@kaesava/capability-catalog", () => {
  it("validates a generic catalog item", () => {
    const item = CreateCatalogItemInput.parse({
      name: "Standard Consultation",
      itemType: "SERVICE",
      unitCostExTax: "80.00",
      markupPct: "50.00",
      sellPriceExTax: "120.00",
    });
    expect(item.name).toBe("Standard Consultation");
  });

  it("calculates sell price from cost and markup", () => {
    expect(calculateSellPriceFromMarkup("100.00", "25.00")).toBe("125.00");
  });
});
