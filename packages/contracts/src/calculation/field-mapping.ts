/**
 * Centralized financial field mapping for the precision quotation template.
 *
 * The precision template (Automotive Quotation — Precision Reference) uses
 * column keys such as `discountPerQty`, `unitPriceAfterDiscount`, `netTaxableAmount`,
 * `cgstPercent`, `cgstAmount`, `sgstPercent`, `sgstAmount`, `igstPercent`, `igstAmount`,
 * plus summary bindings `totals.netTaxableAmount`, `totals.cgstAmount`, etc.
 *
 * The authoritative financial engine outputs `unitPrice`, `discountValue`, `discountAmount`,
 * `taxableAmount`, `lineTotal`, `cgst`, `sgst`, `igst`, `gstRate`, etc.
 *
 * Correct semantics (per precision template spec):
 *   - discountPerQty      = discount applicable to ONE unit  = discountAmount / quantity
 *   - unitPriceAfterDiscount = unitPrice - discountPerQty   (= taxableAmount / quantity)
 *   - netTaxableAmount    = quantity × unitPriceAfterDiscount  (= taxableAmount)
 *   - totalDiscount       = quantity × discountPerQty          (= discountAmount)
 *
 * This utility centralizes all mapping logic so the editor, preview and PDF
 * generator never duplicate it.
 */

import type { Decimal } from './decimal';
import { divide, fromNumber, roundToDisplay, subtract, multiply, toFixed } from './decimal';

/**
 * Map authoritative engine output to precision-template column keys for a single line item.
 *
 * Returns values already formatted to 2 decimal display scale.
 */
export interface PrecisionLineItemMapping {
  /** Discount applicable to one unit (2 dp). */
  discountPerQty: string;
  /** Unit price after discount (2 dp). */
  unitPriceAfterDiscount: string;
  /** Net taxable amount for the line (2 dp). */
  netTaxableAmount: string;
  /** CGST percent (2 dp, no % suffix). */
  cgstPercent: string;
  /** CGST amount (2 dp). */
  cgstAmount: string;
  /** SGST percent (2 dp, no % suffix). */
  sgstPercent: string;
  /** SGST amount (2 dp). */
  sgstAmount: string;
  /** IGST percent (2 dp, no % suffix). */
  igstPercent: string;
  /** IGST amount (2 dp). */
  igstAmount: string;
  /** Total amount for the line (2 dp). */
  totalAmount: string;
}

/** Format a Decimal to 2 decimal places as a string. */
const fmt2 = (d: Decimal): string => toFixed(d, 2);

/**
 * Compute precision-template column values from authoritative engine output.
 *
 * Uses roundToDisplay for all monetary fields so the UI and PDF agree.
 */
export function mapPrecisionLineItem({
  quantity,
  unitPrice,
  discountAmount,
  discountType,
  discountValue,
  gstRate,
  taxableAmount,
  cgst,
  sgst,
  igst,
  lineTotal,
  gstTreatment = 'INTRA_STATE',
}: {
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  gstRate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
  gstTreatment?: 'INTRA_STATE' | 'INTER_STATE';
}): PrecisionLineItemMapping {
  const qtyD = roundToDisplay(fromNumber(quantity));
  const unitPriceD = roundToDisplay(fromNumber(unitPrice));
  const discountAmountD = roundToDisplay(fromNumber(discountAmount));

  // discountPerQty = discountAmount / quantity (per-unit discount, 2 dp).
  const discountPerQtyD = quantity > 0
    ? roundToDisplay(divide(discountAmountD, qtyD))
    : { kind: 'Decimal' as const, value: 0n };

  // unitPriceAfterDiscount = unitPrice - discountPerQty (per-unit).
  const unitPriceAfterDiscountD = roundToDisplay(
    subtract(unitPriceD, discountPerQtyD),
  );

  // netTaxableAmount = quantity × unitPriceAfterDiscount (= taxableAmount).
  const netTaxableAmountD = roundToDisplay(multiply(qtyD, unitPriceAfterDiscountD));

  // GST percentage split by tax classification (authoritative, not inferred from amounts).
  const halfRate = gstRate / 2;
  let cgstPercent: string;
  let sgstPercent: string;
  let igstPercent: string;
  if (gstTreatment === 'INTRA_STATE') {
    cgstPercent = fmt2(roundToDisplay(fromNumber(halfRate)));
    sgstPercent = fmt2(roundToDisplay(fromNumber(halfRate)));
    igstPercent = '0';
  } else {
    cgstPercent = '0';
    sgstPercent = '0';
    igstPercent = fmt2(roundToDisplay(fromNumber(gstRate)));
  }

  return {
    discountPerQty: fmt2(discountPerQtyD),
    unitPriceAfterDiscount: fmt2(unitPriceAfterDiscountD),
    netTaxableAmount: fmt2(netTaxableAmountD),
    cgstPercent,
    cgstAmount: fmt2(roundToDisplay(fromNumber(cgst))),
    sgstPercent,
    sgstAmount: fmt2(roundToDisplay(fromNumber(sgst))),
    igstPercent,
    igstAmount: fmt2(roundToDisplay(fromNumber(igst))),
    totalAmount: fmt2(roundToDisplay(fromNumber(lineTotal))),
  };
}

/**
 * Read precision-template column keys from a user-edited item row and normalize
 * them into financial engine input fields. Does not overwrite values already
 * present under the engine's canonical names.
 */
export interface PrecisionItemInput {
  quantity: number;
  unitPrice: number;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  gstRate: number;
}

/**
 * Read precision-template column keys from a user-edited item row and normalize
 * them into financial engine input fields. Non-destructive: existing
 * engine-named keys (unitPrice, gstRate, discountValue) take priority.
 */
export function normalizePrecisionItemInput(row: Record<string, any>): PrecisionItemInput {
  const qty = Number(String(row.quantity ?? '').replace(/,/g, ''));
  const quantity = Number.isFinite(qty) && qty > 0 ? qty : 1;

  const rateRaw = Number(String(row.rate ?? row.unitPrice ?? '').replace(/,/g, ''));
  const unitPrice = Number.isFinite(rateRaw) ? Math.max(0, rateRaw) : 0;

  // Discount per qty (per-unit). Read discountPerQty first, fall back to
  // discount/discountAmount/discountValue. If discountType is already PERCENTAGE,
  // discountValue is a percentage rate (not per-unit); otherwise treat as per-unit
  // absolute and convert to a total for FIXED engine input.
  const existingDiscountType = row.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED';
  const discRaw = Number(String(row.discountPerQty ?? row.discount ?? row.discountAmount ?? row.discountValue ?? '').replace(/,/g, ''));
  let discountValue: number;
  let discountType: 'PERCENTAGE' | 'FIXED';
  if (existingDiscountType === 'PERCENTAGE') {
    discountValue = Number.isFinite(discRaw) ? Math.max(0, discRaw) : 0;
    discountType = 'PERCENTAGE';
  } else {
    // Per-unit absolute amount → total discount = per-unit × quantity.
    discountValue = Number.isFinite(discRaw) ? Math.max(0, discRaw * quantity) : 0;
    discountType = 'FIXED';
  }

  // GST rate: for intra-state precision templates, CGST + SGST combine to the
  // total rate (e.g. cgstPercent=9 + sgstPercent=9 → gstRate=18). Fall back to
  // an explicitly-set gstRate/gstPercent if present.
  let gstRate: number;
  const gstRateExplicit = row.gstRate !== undefined && row.gstRate !== '' && row.gstRate !== null
    ? Number(String(row.gstRate).replace('%', '').replace(/,/g, '').trim())
    : row.gstPercent !== undefined && row.gstPercent !== '' && row.gstPercent !== null
      ? Number(String(row.gstPercent).replace('%', '').replace(/,/g, '').trim())
      : NaN;
  if (Number.isFinite(gstRateExplicit)) {
    gstRate = Math.max(0, gstRateExplicit);
  } else {
    const cgst = Number(String(row.cgstPercent ?? '').replace('%', '').replace(/,/g, '').trim()) || 0;
    const sgst = Number(String(row.sgstPercent ?? '').replace('%', '').replace(/,/g, '').trim()) || 0;
    const igst = Number(String(row.igstPercent ?? '').replace('%', '').replace(/,/g, '').trim()) || 0;
    gstRate = cgst + sgst + igst;
  }

  return {
    quantity,
    unitPrice,
    discountType,
    discountValue,
    gstRate,
  };
}
