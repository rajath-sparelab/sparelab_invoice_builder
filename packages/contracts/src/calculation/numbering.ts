/**
 * Financial year and document numbering support.
 *
 * Indian financial year runs April 1 to March 31. A date belongs to the FY
 * whose starting April 1 is on or before the date:
 *   - March 31, 2027  → FY 2026-27
 *   - April 1, 2027   → FY 2027-28
 *
 * Document numbers follow a configurable pattern:
 *   {PREFIX}/{FY}/{SEQUENCE}
 * e.g. INV/26-27/0001, QT/26-27/0001, PI/26-27/0001, PO/26-27/0001,
 * DC/26-27/0001.
 *
 * The FY is rendered as a two-digit pair, e.g. 2026-27 → "26-27".
 */

import type { Decimal } from './decimal';

/**
 * Parse a financial year label like "26-27" or "2026-27" into a
 * { startYear, endYear } pair. Two-digit years are expanded assuming the
 * 21st century (2000+).
 */
export interface FinancialYear {
  startYear: number;
  endYear: number;
  label: string; // e.g. "26-27"
}

export function parseFinancialYear(input: string): FinancialYear {
  const trimmed = input.trim();
  const match = /^(\d{2})(?:-(\d{2}))?$|^(\d{4})-(\d{4})$/.exec(trimmed);

  let startYear: number;
  let endYear: number;

  if (match) {
    if (match[3] !== undefined) {
      // Full four-digit form: 2026-2027
      startYear = parseInt(match[3], 10);
      endYear = parseInt(match[4], 10);
    } else {
      const startTwo = parseInt(match[1], 10);
      const endTwo = match[2] !== undefined ? parseInt(match[2], 10) : startTwo + 1;
      startYear = 2000 + startTwo;
      endYear = 2000 + endTwo;
    }
  } else {
    throw new Error(`Invalid financial year: "${input}". Use "26-27" or "2026-2027".`);
  }

  if (endYear !== startYear + 1) {
    throw new Error(
      `Invalid financial year: "${input}". End year must be start year + 1.`,
    );
  }

  return {
    startYear,
    endYear,
    label: `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`,
  };
}

/**
 * Determine the financial year for a given date using the Indian convention
 * (April 1 to March 31).
 *
 * A date on or after April 1 of year Y belongs to FY Y-(Y+1). A date before
 * April 1 of year Y belongs to FY (Y-1)-Y.
 *
 * Example:
 *   new Date(2027, 2, 31)  // March 31, 2027 -> FY 2026-27
 *   new Date(2027, 3, 1)   // April 1, 2027  -> FY 2027-28
 *
 * @param date - The date to classify (local time).
 * @param tzOffsetMinutes - Optional timezone offset in minutes to apply when
 *   determining local calendar boundaries. Defaults to the system offset.
 */
export function financialYearForDate(
  date: Date,
  tzOffsetMinutes?: number,
): FinancialYear {
  // Apply the configured timezone offset so date boundaries use local time.
  const localMs = date.getTime() + (tzOffsetMinutes ?? date.getTimezoneOffset()) * 60000;
  const local = new Date(localMs);

  const year = local.getFullYear();
  const month = local.getMonth(); // 0-based, 3 = April
  const day = local.getDate();

  if (month > 3 || (month === 3 && day >= 1)) {
    // On or after April 1 -> FY year-(year+1)
    return parseFinancialYear(`${String(year).slice(-2)}-${String(year + 1).slice(-2)}`);
  }
  // Before April 1 -> FY (year-1)-year
  return parseFinancialYear(`${String(year - 1).slice(-2)}-${String(year).slice(-2)}`);
}

/** Format a document number from prefix, financial year label and sequence. */
export function formatDocumentNumber(
  prefix: string,
  financialYear: FinancialYear | string,
  sequence: number,
  zeroPadding: number = 4,
): string {
  const label =
    typeof financialYear === 'string' ? parseFinancialYear(financialYear).label : financialYear.label;
  const padded = String(sequence).padStart(zeroPadding, '0');
  return `${prefix}/${label}/${padded}`;
}

/**
 * Parse a document number back into { prefix, financialYear, sequence }.
 * Returns null when the value does not match the expected pattern.
 */
export function parseDocumentNumber(
  documentNumber: string,
): { prefix: string; financialYear: FinancialYear; sequence: number } | null {
  const match = /^(.+)\/(\d{2}-\d{2})\/(\d+)$/.exec(documentNumber.trim());
  if (!match) return null;
  const [, prefix, fyLabel, seq] = match;
  try {
    return {
      prefix,
      financialYear: parseFinancialYear(fyLabel),
      sequence: parseInt(seq, 10),
    };
  } catch {
    return null;
  }
}

/**
 * GST-invoice numbering restrictions (CGST Rule 46 / GST law):
 * - Permitted characters: uppercase letters A-Z, digits 0-9, and the symbols
 *   '/', '-'.
 * - Maximum length: 16 characters.
 * - Must be unique within a financial year.
 *
 * These are validation helpers; uniqueness is enforced at the database layer.
 */
export const GST_INVOICE_CHARSET = /^[A-Z0-9\/\-]+$/;
export const GST_INVOICE_MAX_LENGTH = 16;

/** Validate a GST tax-invoice document number against the permitted format. */
export function validateGstInvoiceNumber(documentNumber: string): {
  valid: boolean;
  error?: string;
} {
  if (documentNumber.length > GST_INVOICE_MAX_LENGTH) {
    return {
      valid: false,
      error: `Document number exceeds ${GST_INVOICE_MAX_LENGTH} characters`,
    };
  }
  if (!GST_INVOICE_CHARSET.test(documentNumber)) {
    return {
      valid: false,
      error: 'Document number may only contain uppercase letters, digits, "/" and "-"',
    };
  }
  return { valid: true };
}

export { parseFinancialYear as parseFy };
