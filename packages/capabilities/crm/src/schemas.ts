import { z } from "zod";

export const RelationshipRoleEnum = z.enum([
  "OWNER",
  "TENANT",
  "PROPERTY_MANAGER",
  "BILLING_CONTACT",
  "PRIMARY",
]);

const moneyString = z.string().regex(/^-?\d+(\.\d{1,2})?$/, "Must be a valid monetary amount");
const coordString = z.string().regex(/^-?\d+(\.\d{1,7})?$/, "Must be a valid coordinate").nullable().optional();

export const CreateContactInput = z
  .object({
    name: z.string().min(1).max(255),
    companyName: z.string().max(255).nullable().optional(),
    contactType: z.string().min(1).max(32).default("INDIVIDUAL"),
    email: z.string().email().max(255).nullable().optional(),
    phone: z.string().max(40).nullable().optional(),
    mobile: z.string().max(40).nullable().optional(),
    taxId: z.string().max(32).nullable().optional(),
    billingAddress: z.string().max(1000).nullable().optional(),
    paymentTermsDays: z.number().int().min(0).max(365).nullable().optional(),
    creditBalance: moneyString.optional(),
    notes: z.string().max(4000).nullable().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export type CreateContactInputType = z.infer<typeof CreateContactInput>;

export const UpdateContactInput = CreateContactInput.partial()
  .extend({ id: z.string().uuid() })
  .strict();

export type UpdateContactInputType = z.infer<typeof UpdateContactInput>;

export const CreateSiteInput = z
  .object({
    name: z.string().min(1).max(255),
    addressLine1: z.string().min(1).max(255),
    addressLine2: z.string().max(255).nullable().optional(),
    suburb: z.string().max(120).nullable().optional(),
    state: z.string().max(64).nullable().optional(),
    postcode: z.string().max(20).nullable().optional(),
    country: z.string().min(2).max(80).default("AU"),
    latitude: coordString,
    longitude: coordString,
    accessNotes: z.string().max(2000).nullable().optional(),
    accessCode: z.string().max(64).nullable().optional(),
    siteContactName: z.string().max(255).nullable().optional(),
    siteContactPhone: z.string().max(40).nullable().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
    contactId: z.string().uuid().optional(),
    relationshipRole: RelationshipRoleEnum.optional(),
    isPrimary: z.boolean().optional(),
  })
  .strict();

export type CreateSiteInputType = z.infer<typeof CreateSiteInput>;

export const UpdateSiteInput = CreateSiteInput.omit({
  contactId: true,
  relationshipRole: true,
  isPrimary: true,
})
  .partial()
  .extend({ id: z.string().uuid() })
  .strict();

export type UpdateSiteInputType = z.infer<typeof UpdateSiteInput>;

export const LinkContactSiteInput = z
  .object({
    contactId: z.string().uuid(),
    siteId: z.string().uuid(),
    relationshipRole: RelationshipRoleEnum.default("OWNER"),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export type LinkContactSiteInputType = z.infer<typeof LinkContactSiteInput>;

export const CrmIdInput = z.object({ id: z.string().uuid() }).strict();

export const CrmSearchListInput = z
  .object({
    search: z.string().max(120).optional(),
    limit: z.number().int().min(1).max(100).default(50),
  })
  .strict();
