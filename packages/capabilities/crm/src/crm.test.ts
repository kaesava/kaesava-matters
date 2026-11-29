import { describe, it, expect } from "vitest";
import { CreateContactInput, CreateSiteInput, LinkContactSiteInput } from "./schemas.js";

describe("@kaesava/capability-crm schemas", () => {
  it("validates a generic Ring 2 contact with taxId and metadata", () => {
    const parsed = CreateContactInput.parse({
      name: "Acme Corp",
      contactType: "COMMERCIAL",
      taxId: "51824753556",
      metadata: { industry: "plumbing" },
    });
    expect(parsed.name).toBe("Acme Corp");
    expect(parsed.taxId).toBe("51824753556");
    expect(parsed.contactType).toBe("COMMERCIAL");
  });

  it("rejects unknown fields via strict Zod schemas", () => {
    expect(() =>
      CreateContactInput.parse({ name: "Test", unknownField: true })
    ).toThrow();
  });

  it("validates a Ring 2 site with accessCode and contact link", () => {
    const parsed = CreateSiteInput.parse({
      name: "North Warehouse",
      addressLine1: "42 Industrial Way",
      accessCode: "9912#",
      country: "AU",
    });
    expect(parsed.accessCode).toBe("9912#");
  });

  it("validates contact-site link", () => {
    const parsed = LinkContactSiteInput.parse({
      contactId: "00000000-0000-4000-8000-000000000001",
      siteId: "00000000-0000-4000-8000-000000000002",
    });
    expect(parsed.relationshipRole).toBe("OWNER");
    expect(parsed.isPrimary).toBe(false);
  });
});
