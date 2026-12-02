import { z } from "zod";

const coordString = z.string().regex(/^-?\d+(\.\d{1,7})?$/, "Must be a valid coordinate").nullable().optional();
const decimalString = z.string().regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal");

export const PhotoCategoryEnum = z.enum([
  "BEFORE",
  "PROGRESS",
  "AFTER",
  "SAFETY",
  "COMPLIANCE",
  "RECEIPT",
]);
export const AttachmentVisibilityEnum = z.enum(["INTERNAL", "CUSTOMER_PORTAL", "INVOICE"]);
export const TaxCodeEnum = z.enum(["GST", "GST_FREE", "EXEMPT"]);
export const MaterialSourceEnum = z.enum(["MANUAL", "PRICEBOOK", "RECEIPT_OCR"]);

export const CheckInVisitInput = z
  .object({
    visitId: z.string().uuid(),
    timestamp: z.string().datetime().optional(),
    latitude: coordString,
    longitude: coordString,
    visitNotes: z.string().max(2000).nullable().optional(),
    clientMutationId: z.string().max(120).optional(),
  })
  .strict();

export type CheckInVisitInputType = z.infer<typeof CheckInVisitInput>;

export const CheckOutVisitInput = z
  .object({
    visitId: z.string().uuid(),
    timestamp: z.string().datetime().optional(),
    latitude: coordString,
    longitude: coordString,
    visitNotes: z.string().max(2000).nullable().optional(),
    isBillable: z.boolean().default(true),
    notes: z.string().max(2000).nullable().optional(),
    clientMutationId: z.string().max(120).optional(),
  })
  .strict();

export type CheckOutVisitInputType = z.infer<typeof CheckOutVisitInput>;

export const LogManualTimeEntryInput = z
  .object({
    jobId: z.string().uuid().nullable().optional(),
    visitId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().optional(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime(),
    breakMinutes: z.number().int().min(0).max(480).default(0),
    isBillable: z.boolean().default(true),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export type LogManualTimeEntryInputType = z.infer<typeof LogManualTimeEntryInput>;

export const UpdateTimeEntryInput = z
  .object({
    id: z.string().uuid(),
    jobId: z.string().uuid().nullable().optional(),
    visitId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().optional(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime(),
    breakMinutes: z.number().int().min(0).max(480).default(0),
    isBillable: z.boolean().default(true),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export type UpdateTimeEntryInputType = z.infer<typeof UpdateTimeEntryInput>;

export const DeleteTimeEntryInput = z
  .object({
    id: z.string().uuid(),
  })
  .strict();

export type DeleteTimeEntryInputType = z.infer<typeof DeleteTimeEntryInput>;

export const VariationLineInput = z
  .object({
    pricebookItemId: z.string().uuid().nullable().optional(),
    description: z.string().min(1).max(500),
    quantity: decimalString.default("1.00"),
    unitCostExTax: decimalString.default("0.00"),
    unitSellPriceExTax: decimalString.default("0.00"),
    taxCode: TaxCodeEnum.default("GST"),
    sortOrder: z.number().int().min(0).default(0),
  })
  .strict();

export const CreateVariationInput = z
  .object({
    jobId: z.string().uuid(),
    variationNumber: z.string().min(1).max(40).optional(),
    title: z.string().min(1).max(255),
    description: z.string().max(4000).nullable().optional(),
    lines: z.array(VariationLineInput).min(1),
  })
  .strict();

export type CreateVariationInputType = z.infer<typeof CreateVariationInput>;

export const ApproveVariationInput = z
  .object({
    variationId: z.string().uuid(),
    approvedByName: z.string().min(1).max(255),
  })
  .strict();

export type ApproveVariationInputType = z.infer<typeof ApproveVariationInput>;

export const LogMaterialUsageInput = z
  .object({
    jobId: z.string().uuid(),
    visitId: z.string().uuid().nullable().optional(),
    pricebookItemId: z.string().uuid().nullable().optional(),
    description: z.string().min(1).max(500),
    quantity: decimalString.default("1.00"),
    unitCostSnapshot: decimalString.optional(),
    unitSellPriceExTax: decimalString.optional(),
    taxCode: TaxCodeEnum.default("GST"),
    isBillable: z.boolean().default(true),
    supplierName: z.string().trim().max(255).nullable().optional(),
    receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    receiptFileNoteId: z.string().uuid().nullable().optional(),
    source: MaterialSourceEnum.default("MANUAL"),
    clientMutationId: z.string().max(120).optional(),
  })
  .strict();

export type LogMaterialUsageInputType = z.infer<typeof LogMaterialUsageInput>;

export const UpdateMaterialUsageInput = z
  .object({
    id: z.string().uuid(),
    description: z.string().trim().min(1).max(500).optional(),
    quantity: decimalString.optional(),
    unitCostSnapshot: decimalString.optional(),
    unitSellPriceExTax: decimalString.optional(),
    taxCode: TaxCodeEnum.optional(),
    isBillable: z.boolean().optional(),
    supplierName: z.string().trim().max(255).nullable().optional(),
    receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    receiptFileNoteId: z.string().uuid().nullable().optional(),
  })
  .strict();

export type UpdateMaterialUsageInputType = z.infer<typeof UpdateMaterialUsageInput>;

export const ArchiveMaterialUsageInput = z.object({ id: z.string().uuid() }).strict();
export type ArchiveMaterialUsageInputType = z.infer<typeof ArchiveMaterialUsageInput>;

export const AttachJobPhotoInput = z
  .object({
    jobId: z.string().uuid(),
    visitId: z.string().uuid().nullable().optional(),
    fileNoteId: z.string().uuid(),
    photoCategory: PhotoCategoryEnum.default("PROGRESS"),
    visibility: AttachmentVisibilityEnum.default("INTERNAL"),
    caption: z.string().max(500).nullable().optional(),
  })
  .strict();

export type AttachJobPhotoInputType = z.infer<typeof AttachJobPhotoInput>;

export const SyncFieldMutationItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("CHECK_IN"), clientMutationId: z.string().min(1).max(120), payload: CheckInVisitInput }).strict(),
  z.object({ kind: z.literal("CHECK_OUT"), clientMutationId: z.string().min(1).max(120), payload: CheckOutVisitInput }).strict(),
  z.object({ kind: z.literal("LOG_MATERIAL"), clientMutationId: z.string().min(1).max(120), payload: LogMaterialUsageInput }).strict(),
  z.object({ kind: z.literal("ATTACH_PHOTO"), clientMutationId: z.string().min(1).max(120), payload: AttachJobPhotoInput }).strict(),
]);

export const SyncFieldMutationsInput = z
  .object({
    mutations: z.array(SyncFieldMutationItem).max(100),
  })
  .strict();

export type SyncFieldMutationsInputType = z.infer<typeof SyncFieldMutationsInput>;
