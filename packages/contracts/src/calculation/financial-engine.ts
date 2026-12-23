/**
 * Financial calculation engine for business documents.
 *
 * Deterministic, independently testable and reusable across all document
 * types. This is the authoritative source of calculated financial values; the
 * renderer and PDF generator must never perform financial calculations.
 *
 * Calculation order (documented, 4.1):
 *   1. Gross amount   = Quantity × Unit price
 *   2. Discount amount = percentage of gross OR fixed amount
 *   3. Taxable amount = Gross amount − Discount amount (clamped at zero)
 *   4. Tax amount     = Taxable amount × GST rate / 100
 *      (for tax-inclusive pricing, the inclusive amount is decomposed first)
 *   5. Line total     = Taxable amount + Tax amount
 *
 * Document-level (4.2):
 *   Gross subtotal       = sum of line gross amounts
 *   Total discount       = sum of line discount amounts
 *   Total taxable amount = sum of line taxable amounts
 *   CGST / SGST / IGST   = sum of line-level taxes
 *   Additional charges   = summed with explicit tax treatment
 *   Rounding adjustment  = applied to grand total
 *   Grand total          = total taxable + total tax + additional charges + rounding
 *
 * Rounding policy (4.3):
 *   - Intermediate values kept at scale 4 (no premature rounding).
 *   - Rounding to display scale (2 decimals) only for persisted/displayed fields.
 *   - Half-up rounding.
 *
 * A discount is never applied twice: line-item discount is applied once per
 * line to reach the taxable amount.
 */

import type { Decimal } from './decimal';
import {
  add,
  clampZero,
  divide,
  fromNumber,
  multiply,
  roundToDisplay,
  subtract,
  sum,
  toFixed,
  ZERO,
} from './decimal';
import {
  calculateLineItemGst,
  calculateAdditionalChargeGst,
  determineGstTreatment,
  decomposeInclusivePrice,
  type GstDetermination,
} from './gst-engine';
import { amountInWords } from './amount-in-words';
import {
  FinancialDocumentInput,
  FinancialDocumentOutput,
  FinancialLineItemOutput,
} from '../schemas/financial-data';

const HUNDRED = fromNumber(100);

/** Internal computed line item (keeps Decimal precision). */
interface ComputedLineItem {
  input: FinancialDocumentInput['items'][number];
  grossAmount: Decimal;
  discountAmount: Decimal;
  taxableAmount: Decimal;
  taxAmount: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  lineTotal: Decimal;
}

interface ComputedAdditionalCharge {
  amount: Decimal;
  taxableAmount: Decimal;
  taxAmount: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  gstRate: number;
  taxTreatment: 'TAXABLE' | 'TAX_EXEMPT';
}

/**
 * Calculate all financial values for a business document.
 *
 * Single authoritative entry point: validates input (already parsed by the
 * caller), determines GST treatment, computes each line item, aggregates
 * document totals and returns a fully calculated FinancialDocumentOutput.
 */
export function calculateDocumentFinancials(
  input: FinancialDocumentInput,
): FinancialDocumentOutput {
  const determination = determineGstTreatment({
    supplierState: input.supplier.state,
    supplierStateCode: input.supplier.stateCode,
    placeOfSupply: input.placeOfSupply?.state,
    placeOfSupplyStateCode: input.placeOfSupply?.stateCode,
  });

  // Line items.
  const computedItems: ComputedLineItem[] = input.items.map((item) =>
    computeLineItem(item, determination),
  );

  // Additional charges.
  const computedCharges: ComputedAdditionalCharge[] = (
    input.additionalCharges ?? []
  ).map((charge) => computeAdditionalCharge(charge, determination));

  // Document-level aggregation.
  const grossSubtotal = sum(computedItems.map((i) => i.grossAmount));
  const totalDiscount = sum(computedItems.map((i) => i.discountAmount));
  const totalTaxableAmount = sum(computedItems.map((i) => i.taxableAmount));

  const chargeTaxableTotal = sum(computedCharges.map((c) => c.taxableAmount));
  const chargeTaxTotal = sum(computedCharges.map((c) => c.taxAmount));
  const chargeAmountTotal = sum(computedCharges.map((c) => c.amount));

  const chargeCgst = sum(computedCharges.map((c) => c.cgst));
  const chargeSgst = sum(computedCharges.map((c) => c.sgst));
  const chargeIgst = sum(computedCharges.map((c) => c.igst));

  const totalCgst = sum(computedItems.map((i) => i.cgst));
  const totalSgst = sum(computedItems.map((i) => i.sgst));
  const totalIgst = sum(computedItems.map((i) => i.igst));

  const overallCgst = add(totalCgst, chargeCgst);
  const overallSgst = add(totalSgst, chargeSgst);
  const overallIgst = add(totalIgst, chargeIgst);
  const overallTax = add(add(overallCgst, overallSgst), overallIgst);

  const rounding = fromNumber(input.roundingAdjustment ?? 0);

  // Grand total = taxable + tax + additional charge amounts + rounding.
  const grandTotal = add(
    add(add(totalTaxableAmount, overallTax), chargeAmountTotal),
    rounding,
  );

  const gstBreakdown = buildGstBreakdown(computedItems, computedCharges);

  const amountInWordsValue = amountInWords(grandTotal);

  const taxTreatmentSummary = buildTaxTreatmentSummary(
    computedItems,
    determination,
  );

  const result: FinancialDocumentOutput & Record<string, unknown> = {
    documentType: input.documentType,
    documentNumber: undefined,
    currency: input.currency,
    issueDate: input.issueDate,
    dueDate: input.dueDate ?? undefined,
    validityDate: input.validityDate ?? undefined,
    financialYear: input.financialYear,
    supplier: {
      name: input.supplier.name,
      address: input.supplier.address,
      gstin: input.supplier.gstin ?? undefined,
      state: input.supplier.state,
      stateCode: input.supplier.stateCode,
    },
    buyer: {
      name: input.buyer.name,
      address: input.buyer.address,
      gstin: input.buyer.gstin ?? undefined,
      state: input.buyer.state,
      stateCode: input.buyer.stateCode,
    },
    billingAddress: input.billingAddress,
    shippingAddress: input.shippingAddress,
    placeOfSupply: input.placeOfSupply
      ? {
          state: input.placeOfSupply.state,
          stateCode: input.placeOfSupply.stateCode,
        }
      : undefined,
    items: computedItems.map(lineItemToOutput),
    grossSubtotal: toNumber(grossSubtotal),
    totalDiscount: toNumber(totalDiscount),
    totalTaxableAmount: toNumber(totalTaxableAmount),
    cgst: toNumber(overallCgst),
    sgst: toNumber(overallSgst),
    igst: toNumber(overallIgst),
    additionalCharges: toNumber(chargeAmountTotal),
    roundingAdjustment: toNumber(rounding),
    grandTotal: toNumber(grandTotal),
    amountInWords: amountInWordsValue,
    gstBreakdown: gstBreakdown.map((b) => ({
      gstRate: b.gstRate,
      taxableValue: toNumber(b.taxableValue),
      cgst: toNumber(b.cgst),
      sgst: toNumber(b.sgst),
      igst: toNumber(b.igst),
      totalTax: toNumber(b.totalTax),
    })),
    taxTreatmentSummary,
    calculatedAt: new Date().toISOString(),
  };
  // Preserve explicitly namespaced custom data without allowing override of
  // authoritative calculated fields.
  if (input.customFields && typeof input.customFields === 'object') {
    (result as any).customFields = input.customFields;
  }
  return result;
}

/** Compute a single line item with full precision. */
function computeLineItem(
  input: FinancialDocumentInput['items'][number],
  determination: GstDetermination,
): ComputedLineItem {
  const quantity = fromNumber(input.quantity);
  const unitPrice = fromNumber(input.unitPrice);

  // 1. Gross amount = Quantity × Unit price
  const grossAmount = multiply(quantity, unitPrice);

  // 2. Discount amount (applied once per line — never applied twice).
  let discountAmount: Decimal;
  if (input.discountType === 'FIXED') {
    discountAmount = fromNumber(input.discountValue);
  } else {
    discountAmount = multiply(
      grossAmount,
      divide(fromNumber(input.discountValue), HUNDRED),
    );
  }

  // 3. Taxable amount = Gross − Discount, clamped at zero.
  const taxableAmount = clampZero(subtract(grossAmount, discountAmount));

  let taxBase: Decimal;
  let taxAmount: Decimal;

  if (input.pricingBasis === 'TAX_INCLUSIVE') {
    // Decompose inclusive amount into taxable value + tax.
    const decomposed = decomposeInclusivePrice({
      inclusiveAmount: taxableAmount,
      gstRate: input.gstRate,
    });
    taxBase = decomposed.taxableValue;
    taxAmount = decomposed.taxAmount;
  } else {
    // 4. Tax amount = Taxable × GST rate / 100
    taxAmount = multiply(
      taxableAmount,
      divide(fromNumber(input.gstRate), HUNDRED),
    );
    taxBase = taxableAmount;
  }

  // GST split by treatment.
  const gstResult = calculateLineItemGst({
    taxableAmount: taxBase,
    gstRate: input.gstRate,
    determination,
    taxTreatment: input.taxTreatment,
  });

  // 5. Line total = taxable + tax.
  const lineTotal = add(taxBase, gstResult.taxAmount);

  return {
    input,
    grossAmount,
    discountAmount,
    taxableAmount: gstResult.taxableAmount,
    taxAmount: gstResult.taxAmount,
    cgst: gstResult.cgst,
    sgst: gstResult.sgst,
    igst: gstResult.igst,
    lineTotal,
  };
}

function computeAdditionalCharge(
  charge: NonNullable<FinancialDocumentInput['additionalCharges']>[number],
  determination: GstDetermination,
): ComputedAdditionalCharge {
  const result = calculateAdditionalChargeGst({
    amount: fromNumber(charge.amount),
    gstRate: charge.gstRate,
    taxTreatment: charge.taxTreatment,
    determination,
  });

  return {
    amount: result.amount,
    taxableAmount: result.taxableAmount,
    taxAmount: result.taxAmount,
    cgst: result.cgst,
    sgst: result.sgst,
    igst: result.igst,
    gstRate: charge.gstRate ?? 0,
    taxTreatment: charge.taxTreatment,
  };
}

function lineItemToOutput(c: ComputedLineItem): FinancialLineItemOutput & Record<string, unknown> {
  const out: FinancialLineItemOutput & Record<string, unknown> = {
    itemId: c.input.itemId,
    partNumber: c.input.partNumber,
    description: c.input.description,
    hsnSac: c.input.hsnSac,
    quantity: c.input.quantity,
    unit: c.input.unit,
    unitPrice: c.input.unitPrice,
    discountType: c.input.discountType,
    discountValue: c.input.discountValue,
    discountAmount: toNumber(c.discountAmount),
    gstRate: c.input.gstRate,
    pricingBasis: c.input.pricingBasis,
    taxTreatment: c.input.taxTreatment,
    reverseCharge: c.input.reverseCharge,
    grossAmount: toNumber(c.grossAmount),
    taxableAmount: toNumber(c.taxableAmount),
    taxAmount: toNumber(c.taxAmount),
    cgst: toNumber(c.cgst),
    sgst: toNumber(c.sgst),
    igst: toNumber(c.igst),
    lineTotal: toNumber(c.lineTotal),
  };
  if ((c.input as any).customFields && typeof (c.input as any).customFields === 'object') {
    (out as any).customFields = (c.input as any).customFields;
  }
  return out;
}

function buildGstBreakdown(
  items: ComputedLineItem[],
  charges: ComputedAdditionalCharge[],
): Array<{
  gstRate: number;
  taxableValue: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  totalTax: Decimal;
}> {
  const byRate = new Map<number, {
    taxableValue: Decimal;
    cgst: Decimal;
    sgst: Decimal;
    igst: Decimal;
    totalTax: Decimal;
  }>();

  const ensure = (rate: number) => {
    if (!byRate.has(rate)) {
      byRate.set(rate, {
        taxableValue: ZERO,
        cgst: ZERO,
        sgst: ZERO,
        igst: ZERO,
        totalTax: ZERO,
      });
    }
    return byRate.get(rate)!;
  };

  for (const item of items) {
    const bucket = ensure(item.input.gstRate);
    bucket.taxableValue = add(bucket.taxableValue, item.taxableAmount);
    bucket.cgst = add(bucket.cgst, item.cgst);
    bucket.sgst = add(bucket.sgst, item.sgst);
    bucket.igst = add(bucket.igst, item.igst);
    bucket.totalTax = add(bucket.totalTax, item.taxAmount);
  }

  // Additional charges group at their GST rate (0 if exempt/no rate).
  for (const charge of charges) {
    const rate =
      charge.taxTreatment === 'TAXABLE' && charge.gstRate != null
        ? charge.gstRate
        : 0;
    const bucket = ensure(rate);
    bucket.taxableValue = add(bucket.taxableValue, charge.taxableAmount);
    bucket.cgst = add(bucket.cgst, charge.cgst);
    bucket.sgst = add(bucket.sgst, charge.sgst);
    bucket.igst = add(bucket.igst, charge.igst);
    bucket.totalTax = add(bucket.totalTax, charge.taxAmount);
  }

  return Array.from(byRate.entries()).map(([rate, b]) => ({
    gstRate: rate,
    taxableValue: b.taxableValue,
    cgst: b.cgst,
    sgst: b.sgst,
    igst: b.igst,
    totalTax: b.totalTax,
  }));
}

function buildTaxTreatmentSummary(
  items: ComputedLineItem[],
  determination: GstDetermination,
): string {
  const treatments = new Set(items.map((i) => i.input.taxTreatment));
  const parts: string[] = [];
  if (treatments.has('STANDARD') && treatments.size === 1) {
    parts.push('Standard GST supply');
  } else {
    for (const t of treatments) {
      parts.push(t.replace(/_/g, ' ').toLowerCase());
    }
  }
  parts.push(
    determination.treatment === 'INTRA_STATE' ? 'Intra-state' : 'Inter-state',
  );
  return parts.join('; ');
}

function toNumber(decimal: Decimal): number {
  return Number(toFixed(decimal, 2));
}
