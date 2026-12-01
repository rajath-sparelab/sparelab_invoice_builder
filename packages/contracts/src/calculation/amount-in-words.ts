/**
 * Amount-in-words conversion for Indian currency (rupees and paise).
 *
 * Pure, deterministic utility that turns a monetary Decimal into the
 * conventional Indian English wording used on invoices:
 *
 *   ₹1,180.00  →  "One Thousand One Hundred Eighty Rupees Only."
 *   ₹1,25,450.50 → "One Lakh Twenty-Five Thousand Four Hundred Fifty Rupees
 *   and Fifty Paise Only."
 *   ₹0.00      →  "Zero Rupees Only."
 *
 * Indian grouping: the rightmost three digits form the last group, then digits
 * are grouped in pairs (lakhs, crores, ...). Supports values up to
 * 99 crores 99 lakhs 99 thousand 999 rupees 99 paise (effectively
 * ₹99,99,99,99,999.99).
 */

import type { Decimal } from './decimal';
import { fromNumber, isZero, toFixed, ZERO } from './decimal';

const UNITS = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
];

const TEENS = [
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

/** Convert a number 1..999 to words. */
function underThousand(n: number): string {
  const words: string[] = [];
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;

  if (hundreds > 0) {
    words.push(`${UNITS[hundreds]} Hundred`);
  }

  if (remainder >= 20) {
    const tens = Math.floor(remainder / 10);
    const ones = remainder % 10;
    words.push(TENS[tens] + (ones > 0 ? ` ${UNITS[ones]}` : ''));
  } else if (remainder >= 10) {
    words.push(TEENS[remainder - 10]);
  } else if (remainder > 0) {
    words.push(UNITS[remainder]);
  }

  return words.join(' ');
}

/** Convert a non-negative whole number (up to 99 crores...) to Indian words. */
function wholeNumberWords(n: number): string {
  if (n === 0) return 'Zero';

  const parts: string[] = [];

  // Crores: top pair of digits (up to 99 crores).
  const crores = Math.floor(n / 10000000);
  const remainder = n % 10000000;

  if (crores > 0) {
    const croreLabel = crores === 1 ? 'Crore' : 'Crores';
    if (crores >= 100) {
      parts.push(underThousand(crores) + ' ' + croreLabel);
    } else if (crores >= 20 || crores >= 10) {
      // two-digit crore value
      const tens = Math.floor(crores / 10);
      const ones = crores % 10;
      parts.push(
        TENS[tens] + (ones > 0 ? ` ${UNITS[ones]}` : '') + ' ' + croreLabel,
      );
    } else {
      parts.push(`${UNITS[crores]} ${croreLabel}`);
    }
  }

  // Lakhs: next pair (up to 99 lakhs).
  const lakhs = Math.floor(remainder / 100000);
  const afterLakhs = remainder % 100000;

  if (lakhs > 0) {
    const lakhLabel = lakhs === 1 ? 'Lakh' : 'Lakhs';
    if (lakhs >= 20 || lakhs >= 10) {
      const tens = Math.floor(lakhs / 10);
      const ones = lakhs % 10;
      parts.push(
        TENS[tens] + (ones > 0 ? ` ${UNITS[ones]}` : '') + ' ' + lakhLabel,
      );
    } else {
      parts.push(`${UNITS[lakhs]} ${lakhLabel}`);
    }
  }

  // Thousands: next pair (up to 99 thousand).
  const thousands = Math.floor(afterLakhs / 1000);
  const afterThousands = afterLakhs % 1000;

  if (thousands > 0) {
    if (thousands >= 20 || thousands >= 10) {
      const tens = Math.floor(thousands / 10);
      const ones = thousands % 10;
      parts.push(
        TENS[tens] + (ones > 0 ? ` ${UNITS[ones]}` : '') + ' Thousand',
      );
    } else {
      parts.push(`${UNITS[thousands]} Thousand`);
    }
  }

  // Hundreds/tens/ones (up to 999).
  if (afterThousands > 0) {
    parts.push(underThousand(afterThousands));
  }

  return parts.join(' ');
}

/** Maximum supported whole rupees (99 crores 99 lakhs 99 thousand 999). */
const MAX_RUPEES = 999999999;

/**
 * Convert a Decimal monetary amount to Indian currency words.
 *
 * The amount is rounded to 2 decimal places (paise precision) before
 * conversion so the result derives from the authoritative rounded amount,
 * never from an independently calculated frontend value.
 *
 * Returns a string ending with "Rupees Only." for whole amounts, or
 * "... Rupees and X Paise Only." when paise is non-zero.
 */
export function amountInWords(amount: Decimal): string {
  const rounded = toFixed(amount, 2);
  const [wholePart, fracPart = '00'] = rounded.split('.');
  const absWhole = Math.abs(parseInt(wholePart, 10) || 0);
  const paise = Math.abs(parseInt(fracPart.padEnd(2, '0').slice(0, 2), 10) || 0);

  if (absWhole > MAX_RUPEES) {
    throw new Error(
      `amountInWords: amount exceeds supported maximum of ₹${MAX_RUPEES.toLocaleString()}`,
    );
  }

  const rupeesWords =
    absWhole === 0 ? 'Zero' : wholeNumberWords(absWhole);

  const rupeeLabel = absWhole === 1 ? 'Rupee' : 'Rupees';

  let paisePart = '';
  if (paise > 0) {
    const paiseWords =
      paise === 1 ? 'One Paise' : `${wholeNumberWords(paise)} Paise`;
    paisePart = ` and ${paiseWords}`;
  }

  return `${rupeesWords} ${rupeeLabel}${paisePart} Only.`;
}

/**
 * Convenience wrapper: convert a JavaScript number to amount-in-words.
 * Throws for non-finite values.
 */
export function amountInWordsFromNumber(input: number): string {
  return amountInWords(fromNumber(input));
}

export { ZERO };
