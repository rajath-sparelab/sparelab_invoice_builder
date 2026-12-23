/**
 * Shared financial data contracts.
 *
 * Defines the runtime business-document data model used by the calculation
 * engine, backend API and frontend. It reuses the existing `DocumentData`
 * contract conventions rather than creating a parallel structure, and adds
 * typed Zod schemas for financial line items and document totals.
 *
 * Design principle: raw input fields are distinguished from server-calculated
 * output fields. The backend is the authoritative source of calculated
 * financial values; client-supplied totals/taxes/document numbers are never
 * trusted.
 */

import { z } from 'zod';
import { documentDataSchema, type DocumentData } from './document-data';

// ---------------------------------------------------------------------------
// GST rate set — standard Indian GST rates used for validation. Not a claim
// of universality; line items carry their own validated rate and the engine
// never hardcodes a single rate for automotive parts.
// ---------------------------------------------------------------------------

export const STANDARD_GST_RATES = [0, 5, 12, 18, 28] as const;
export type StandardGstRate = (typeof STANDARD_GST_RATES)[number];

const STANDARD_GST_RATE_SET = new Set<StandardGstRate>(STANDARD_GST_RATES);

export function isStandardGstRate(value: unknown): value is StandardGstRate {
  return (
    typeof value === 'number' && STANDARD_GST_RATE_SET.has(value as StandardGstRate)
  );
}

// ---------------------------------------------------------------------------
// Document types supported by the business document builder.
// ---------------------------------------------------------------------------

export const FinancialDocumentTypeSchema = z.enum([
  'TAX_INVOICE',
  'QUOTATION',
  'PROFORMA_INVOICE',
  'PURCHASE_ORDER',
  'DELIVERY_CHALLAN',
]);
export type FinancialDocumentType = z.infer<typeof FinancialDocumentTypeSchema>;

// ---------------------------------------------------------------------------
// Tax treatment classification (5.6).
// ---------------------------------------------------------------------------

export const TaxTreatmentSchema = z.enum([
  'STANDARD',      // normal taxable supply
  'ZERO_RATED',    // 0% taxable (e.g. exports)
  'NIL_RATED',     // explicitly nil-rated
  'EXEMPT',        // exempt from GST
  'NON_GST',       // outside GST (e.g. petrol, alcohol for human consumption)
  'REVERSE_CHARGE', // liability on recipient
]);
export type TaxTreatment = z.infer<typeof TaxTreatmentSchema>;

// ---------------------------------------------------------------------------
// Discount type (4.1).
// ---------------------------------------------------------------------------

export const DiscountTypeSchema = z.enum(['PERCENTAGE', 'FIXED']);
export type DiscountType = z.infer<typeof DiscountTypeSchema>;

// ---------------------------------------------------------------------------
// Pricing basis (tax-inclusive vs tax-exclusive, 5.5).
// ---------------------------------------------------------------------------

export const PricingBasisSchema = z.enum(['TAX_EXCLUSIVE', 'TAX_INCLUSIVE']);
export type PricingBasis = z.infer<typeof PricingBasisSchema>;

// ---------------------------------------------------------------------------
// Additional charge tax treatment (4.2).
// ---------------------------------------------------------------------------

export const AdditionalChargeTaxTreatmentSchema = z.enum([
  'TAXABLE',   // charge attracts GST at the document/standard rate
  'TAX_EXEMPT', // charge is not taxable
]);
export type AdditionalChargeTaxTreatment = z.infer<
  typeof AdditionalChargeTaxTreatmentSchema
>;

// ---------------------------------------------------------------------------
// Line-item INPUT (raw business input, not server-calculated).
// ---------------------------------------------------------------------------

export const FinancialLineItemInputSchema = z
  .object({
    itemId: z.string().trim().min(1, 'itemId is required'),
    partNumber: z.string().trim().min(1, 'part number or SKU is required'),
    description: z.string().trim().min(1, 'description is required'),
    hsnSac: z.string().trim().min(1, 'HSN/SAC is required'),
    quantity: z.number().positive('quantity must be positive').finite(),
    unit: z.string().trim().min(1, 'unit is required'),
    unitPrice: z.number().nonnegative('unit price must be non-negative').finite(),
    discountType: DiscountTypeSchema.default('PERCENTAGE'),
    discountValue: z.number().nonnegative('discount value must be non-negative').finite(),
    gstRate: z
      .number()
      .nonnegative('GST rate must be non-negative')
      .finite()
      .refine(
        (v) => isStandardGstRate(v),
        'GST rate must be one of 0, 5, 12, 18, 28',
      ),
    pricingBasis: PricingBasisSchema.default('TAX_EXCLUSIVE'),
    taxTreatment: TaxTreatmentSchema.default('STANDARD'),
    reverseCharge: z.boolean().default(false),
    customFields: documentDataSchema.optional(),
  })
  .strict()
  .refine(
    (data) => {
      // A percentage discount must be between 0 and 100.
      if (
        data.discountType === 'PERCENTAGE' &&
        data.discountValue > 100
      ) {
        return false;
      }
      return true;
    },
    {
      path: ['discountValue'],
      message: 'Percentage discount must be between 0 and 100',
    },
  )
  .refine(
    (data) => {
      // Fixed discount must not exceed the gross amount.
      if (data.discountType === 'FIXED') {
        const gross = data.quantity * data.unitPrice;
        return data.discountValue <= gross;
      }
      return true;
    },
    {
      path: ['discountValue'],
      message: 'Fixed discount must not exceed the gross amount',
    },
  );
export type FinancialLineItemInput = z.infer<typeof FinancialLineItemInputSchema>;

// ---------------------------------------------------------------------------
// Line-item OUTPUT (server-calculated).
// ---------------------------------------------------------------------------

export const FinancialLineItemOutputSchema = z
  .object({
    itemId: z.string(),
    partNumber: z.string(),
    description: z.string(),
    hsnSac: z.string(),
    quantity: z.number().finite(),
    unit: z.string(),
    unitPrice: z.number().finite(),
    discountType: DiscountTypeSchema,
    discountValue: z.number().finite(),
    discountAmount: z.number().finite(),
    gstRate: z.number().finite(),
    pricingBasis: PricingBasisSchema,
    taxTreatment: TaxTreatmentSchema,
    reverseCharge: z.boolean(),
    grossAmount: z.number().finite(),
    taxableAmount: z.number().finite(),
    taxAmount: z.number().finite(),
    cgst: z.number().finite(),
    sgst: z.number().finite(),
    igst: z.number().finite(),
    lineTotal: z.number().finite(),
    customFields: documentDataSchema.optional(),
  })
  .strict();
export type FinancialLineItemOutput = z.infer<typeof FinancialLineItemOutputSchema>;

// ---------------------------------------------------------------------------
// Document-level INPUT.
// ---------------------------------------------------------------------------

export const FinancialDocumentInputSchema = z
  .object({
    // Document information
    documentType: FinancialDocumentTypeSchema,
    currency: z.string().trim().min(1).max(10).default('INR'),
    issueDate: z.string().trim().min(1, 'issue date is required'),
    dueDate: z.string().trim().optional(),
    validityDate: z.string().trim().optional(),
    financialYear: z.string().trim().min(1, 'financial year is required'),
    referenceDocumentNumber: z.string().trim().optional(),

    // Business information
    supplier: z
      .object({
        name: z.string().trim().min(1),
        address: z.string().trim().min(1),
        gstin: z.string().trim().optional(),
        state: z.string().trim().min(1),
        stateCode: z.string().trim().min(1),
        contact: z.string().trim().optional(),
        email: z.string().trim().optional(),
      })
      .strict(),
    buyer: z
      .object({
        name: z.string().trim().min(1),
        address: z.string().trim().min(1),
        gstin: z.string().trim().optional(),
        state: z.string().trim().min(1),
        stateCode: z.string().trim().min(1),
        contact: z.string().trim().optional(),
        email: z.string().trim().optional(),
      })
      .strict(),
    billingAddress: z.string().trim().min(1, 'billing address is required'),
    shippingAddress: z.string().trim().min(1, 'shipping address is required'),
    placeOfSupply: z
      .object({
        state: z.string().trim().min(1),
        stateCode: z.string().trim().min(1),
      })
      .strict()
      .optional(),

    // Line items
    items: z.array(FinancialLineItemInputSchema).min(1, 'at least one item is required'),

    // Additional charges (explicit tax treatment required)
    additionalCharges: z
      .array(
        z
          .object({
            description: z.string().trim().min(1),
            amount: z.number().nonnegative().finite(),
            taxTreatment: AdditionalChargeTaxTreatmentSchema.default('TAXABLE'),
            gstRate: z.number().nonnegative().finite().optional(),
          })
          .strict(),
      )
      .default([]),

    roundingAdjustment: z.number().finite().default(0),
    customFields: documentDataSchema.optional(),
  })
  .strict();
export type FinancialDocumentInput = z.infer<typeof FinancialDocumentInputSchema>;

// ---------------------------------------------------------------------------
// Document-level OUTPUT (server-calculated financial snapshot).
// ---------------------------------------------------------------------------

export const FinancialDocumentOutputSchema = z
  .object({
    // Document information (echoed input)
    documentType: FinancialDocumentTypeSchema,
    documentNumber: z.string().optional(),
    currency: z.string(),
    issueDate: z.string(),
    dueDate: z.string().optional(),
    validityDate: z.string().optional(),
    financialYear: z.string(),

    // Business information (echoed input)
    supplier: z.object({
      name: z.string(),
      address: z.string(),
      gstin: z.string().optional(),
      state: z.string(),
      stateCode: z.string(),
    }),
    buyer: z.object({
      name: z.string(),
      address: z.string(),
      gstin: z.string().optional(),
      state: z.string(),
      stateCode: z.string(),
    }),
    billingAddress: z.string(),
    shippingAddress: z.string(),
    placeOfSupply: z
      .object({ state: z.string(), stateCode: z.string() })
      .optional(),

    // Line items (calculated)
    items: z.array(FinancialLineItemOutputSchema),

    // Financial summary (calculated)
    grossSubtotal: z.number().finite(),
    totalDiscount: z.number().finite(),
    totalTaxableAmount: z.number().finite(),
    cgst: z.number().finite(),
    sgst: z.number().finite(),
    igst: z.number().finite(),
    additionalCharges: z.number().finite(),
    roundingAdjustment: z.number().finite(),
    grandTotal: z.number().finite(),
    amountInWords: z.string(),

    // GST breakdown grouped by rate
    gstBreakdown: z.array(
      z.object({
        gstRate: z.number().finite(),
        taxableValue: z.number().finite(),
        cgst: z.number().finite(),
        sgst: z.number().finite(),
        igst: z.number().finite(),
        totalTax: z.number().finite(),
      }),
    ),

    // Metadata
    taxTreatmentSummary: z.string(),
    calculatedAt: z.string().datetime(),
    customFields: documentDataSchema.optional(),
  })
  .strict();
export type FinancialDocumentOutput = z.infer<typeof FinancialDocumentOutputSchema>;

// ---------------------------------------------------------------------------
// Request / response DTOs for the calculation API.
// ---------------------------------------------------------------------------

export const CalculateDocumentRequestSchema = z
  .object({
    templateId: z.string().uuid('templateId must be a UUID').optional(),
    templateVersionId: z.string().uuid('templateVersionId must be a UUID'),
    documentType: FinancialDocumentTypeSchema,
    data: documentDataSchema,
    externalReferenceId: z.string().trim().min(1).max(200).optional(),
    createdBy: z.string().trim().min(1).max(200).optional(),
  })
  .strict();
export type CalculateDocumentRequest = z.infer<typeof CalculateDocumentRequestSchema>;

export const IssueDocumentRequestSchema = z
  .object({
    documentId: z.string().uuid('documentId must be a UUID'),
    createdBy: z.string().trim().min(1).max(200).optional(),
  })
  .strict();
export type IssueDocumentRequest = z.infer<typeof IssueDocumentRequestSchema>;

export const FinancialDocumentDataSchema = z.record(z.any());
export type FinancialDocumentData = z.infer<typeof FinancialDocumentDataSchema>;

/**
 * Validate financial document input data (raw input) and return the parsed
 * result. Throws a ZodError when invalid.
 */
export function validateFinancialDocumentInput(
  value: unknown,
): FinancialDocumentInput {
  return FinancialDocumentInputSchema.parse(value);
}

export { documentDataSchema, type DocumentData };
