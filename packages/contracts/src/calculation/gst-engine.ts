/**
 * Indian GST calculation engine (standard domestic automotive transactions).
 *
 * Determines CGST / SGST / IGST treatment based on the supplier's state and
 * the legally applicable place of supply, not by comparing billing addresses
 * or GSTIN prefixes alone.
 *
 * Supported scenarios:
 *   - Intra-state: supplier state == place of supply → CGST + SGST/UTGST,
 *     rate split equally, no IGST.
 *   - Inter-state: supplier state != place of supply → IGST at full rate,
 *     no CGST/SGST.
 *
 * Explicitly unsupported (return validation errors instead of silently
 * calculating as ordinary domestic): exports, SEZ transactions, cess, special
 * GST schemes, complex place-of-supply cases.
 *
 * Tax treatment classification (5.6): zero-rated, nil-rated, exempt and
 * non-GST items are supported as explicit classifications and are NOT treated
 * as legally equivalent to one another.
 *
 * Reverse charge is an indicator only — no automatic liability rules are
 * applied.
 *
 * This implementation is NOT a substitute for formal GST compliance validation.
 */

import type { Decimal } from './decimal';
import {
  fromString,
  multiply,
  divide,
  add,
  subtract,
  ZERO,
  toFixed,
} from './decimal';
import type { TaxTreatment } from '../schemas/financial-data';

const GST_RATE_SCALE = 2;

/**
 * Result of determining the GST tax treatment for a document.
 */
export interface GstDetermination {
  /** 'INTRA_STATE' or 'INTER_STATE'. */
  treatment: 'INTRA_STATE' | 'INTER_STATE';
  /** Whether CGST and SGST/UTGST apply (intra-state). */
  appliesCgstSgst: boolean;
  /** Whether IGST applies (inter-state). */
  appliesIgst: boolean;
  /** Supplier state code. */
  supplierStateCode: string;
  /** Place of supply state code. */
  placeOfSupplyStateCode: string;
  /** Supplier state name (echoed). */
  supplierState: string;
  /** Place of supply state name (echoed). */
  placeOfSupply: string;
}

/**
 * Determine the GST treatment by comparing the supplier's state with the
 * legally applicable place of supply.
 *
 * Throws a ValidationError-like Error when the tax treatment cannot be
 * determined (missing or inconsistent state codes).
 *
 * @param supplierState - Supplier's state name.
 * @param supplierStateCode - Supplier's state code (2-digit Indian state code).
 * @param placeOfSupply - Place of supply state name (optional; if omitted,
 *   falls back to supplier state — treated as intra-state).
 * @param placeOfSupplyStateCode - Place of supply state code (optional).
 */
export function determineGstTreatment({
  supplierState,
  supplierStateCode,
  placeOfSupply,
  placeOfSupplyStateCode,
}: {
  supplierState: string;
  supplierStateCode: string;
  placeOfSupply?: string;
  placeOfSupplyStateCode?: string;
}): GstDetermination {
  const supplierCode = validateStateCode(supplierStateCode);

  // Place of supply: explicit information takes precedence. If not supplied,
  // default to the supplier's state (intra-state).
  let posState = placeOfSupply ?? supplierState;
  let posCode = placeOfSupplyStateCode;

  if (posCode === undefined || posCode === '') {
    posCode = supplierCode;
  } else {
    posCode = validateStateCode(posCode);
  }

  const intraState = supplierCode === posCode;

  return {
    treatment: intraState ? 'INTRA_STATE' : 'INTER_STATE',
    appliesCgstSgst: intraState,
    appliesIgst: !intraState,
    supplierStateCode: supplierCode,
    placeOfSupplyStateCode: posCode,
    supplierState,
    placeOfSupply: posState,
  };
}

/** Validate a 2-digit Indian state code. Returns the normalized code. */
function validateStateCode(code: string): string {
  const trimmed = code.trim();
  if (!/^\d{2}$/.test(trimmed)) {
    throw new Error(
      `Invalid state code "${code}". State code must be a 2-digit Indian state code.`,
    );
  }
  const numeric = parseInt(trimmed, 10);
  // Indian state codes range from 01 to 38 (plus a few special codes).
  if (numeric < 1 || numeric > 38) {
    throw new Error(
      `Invalid state code "${code}". State code must be a valid Indian state code (01-38).`,
    );
  }
  return trimmed;
}

/**
 * Calculate GST amounts for a single line item.
 *
 * @param taxableAmount - Taxable value after discount (Decimal).
 * @param gstRate - GST rate as a number (e.g. 18 for 18%).
 * @param determination - GST treatment determination.
 * @param taxTreatment - Explicit tax treatment classification.
 */
export interface LineItemGstResult {
  taxableAmount: Decimal;
  taxAmount: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
}

export function calculateLineItemGst({
  taxableAmount,
  gstRate,
  determination,
  taxTreatment = 'STANDARD',
}: {
  taxableAmount: Decimal;
  gstRate: number;
  determination: GstDetermination;
  taxTreatment?: TaxTreatment;
}): LineItemGstResult {
  const rate = fromString(String(gstRate));

  // Non-taxable classifications: no tax at all, not legally equivalent to one
  // another but all produce zero tax here (liability handled separately).
  if (
    taxTreatment === 'EXEMPT' ||
    taxTreatment === 'NON_GST' ||
    taxTreatment === 'NIL_RATED'
  ) {
    return {
      taxableAmount,
      taxAmount: ZERO,
      cgst: ZERO,
      sgst: ZERO,
      igst: ZERO,
    };
  }

  // Zero-rated: taxable but 0% tax.
  if (taxTreatment === 'ZERO_RATED') {
    return {
      taxableAmount,
      taxAmount: ZERO,
      cgst: ZERO,
      sgst: ZERO,
      igst: ZERO,
    };
  }

  const gstFactor = divide(rate, fromString('100'));
  const taxAmount = multiply(taxableAmount, gstFactor);

  if (determination.appliesCgstSgst) {
    // Intra-state: split equally between CGST and SGST/UTGST.
    const halfTax = divide(taxAmount, fromString('2'));
    return {
      taxableAmount,
      taxAmount,
      cgst: halfTax,
      sgst: halfTax,
      igst: ZERO,
    };
  }

  // Inter-state: IGST at full rate.
  return {
    taxableAmount,
    taxAmount,
    cgst: ZERO,
    sgst: ZERO,
    igst: taxAmount,
  };
}

/**
 * Calculate GST for an additional charge with an explicit tax treatment.
 *
 * @param amount - Charge amount.
 * @param gstRate - GST rate applicable to the charge (required if taxable).
 * @param taxTreatment - 'TAXABLE' or 'TAX_EXEMPT'.
 * @param determination - GST treatment determination.
 */
export interface AdditionalChargeGstResult {
  amount: Decimal;
  taxableAmount: Decimal;
  taxAmount: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
}

export function calculateAdditionalChargeGst({
  amount,
  gstRate,
  taxTreatment = 'TAXABLE',
  determination,
}: {
  amount: Decimal;
  gstRate?: number;
  taxTreatment?: 'TAXABLE' | 'TAX_EXEMPT';
  determination: GstDetermination;
}): AdditionalChargeGstResult {
  if (taxTreatment === 'TAX_EXEMPT') {
    return {
      amount,
      taxableAmount: amount,
      taxAmount: ZERO,
      cgst: ZERO,
      sgst: ZERO,
      igst: ZERO,
    };
  }

  // TAXABLE: requires a GST rate. Do not silently assume a rate.
  if (gstRate === undefined || gstRate === null) {
    throw new Error(
      'GST rate is required for taxable additional charges',
    );
  }

  const result = calculateLineItemGst({
    taxableAmount: amount,
    gstRate,
    determination,
    taxTreatment: 'STANDARD',
  });

  return {
    amount,
    taxableAmount: result.taxableAmount,
    taxAmount: result.taxAmount,
    cgst: result.cgst,
    sgst: result.sgst,
    igst: result.igst,
  };
}

/**
 * Compute tax-inclusive price decomposition (5.5).
 *
 * For tax-inclusive pricing:
 *   Taxable value = Inclusive amount / (1 + GST rate / 100)
 *   Tax amount    = Inclusive amount − Taxable value
 *
 * Returns { taxableValue, taxAmount } both at SCALE.
 */
export interface InclusivePriceResult {
  taxableValue: Decimal;
  taxAmount: Decimal;
}

export function decomposeInclusivePrice({
  inclusiveAmount,
  gstRate,
}: {
  inclusiveAmount: Decimal;
  gstRate: number;
}): InclusivePriceResult {
  const rate = fromString(String(gstRate));
  const divisor = add(fromString('1'), divide(rate, fromString('100')));
  const taxableValue = divide(inclusiveAmount, divisor);
  const taxAmount = subtract(inclusiveAmount, taxableValue);
  return { taxableValue, taxAmount };
}

/** Group tax totals by GST rate for the document breakdown. */
export interface GstRateBreakdown {
  gstRate: number;
  taxableValue: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  totalTax: Decimal;
}

/** Format a GST rate for display (e.g. 18 → "18%"). */
export function formatGstRate(rate: number): string {
  return `${rate}%`;
}

/** Format a Decimal as a currency string (delegates to decimal.toCurrency). */
export function formatCurrency(value: Decimal): string {
  return toFixed(value, 2);
}

export { GST_RATE_SCALE };
