/**
 * Fixed-scale decimal arithmetic for monetary values.
 *
 * All monetary calculations in the document builder use this module instead of
 * ordinary JavaScript floating-point arithmetic. Values are stored as a signed
 * BigInt scaled by a fixed number of decimal places (SCALE), so addition,
 * subtraction and multiplication are exact and division is performed with
 * defined rounding.
 *
 * Internal scale: 4 decimal places. This gives enough headroom for GST rate
 * division (taxable value = inclusive / (1 + rate/100)) before the final
 * display rounding to 2 decimal places.
 *
 * Design notes:
 * - Deterministic: same inputs always produce the same outputs.
 * - Independently testable: pure functions, no I/O, no global state.
 * - Reusable: exported for use by the calculation engine, the backend API and
 *   any consumer that needs authoritative monetary values.
 * - No new dependencies: only built-in BigInt arithmetic.
 *
 * Rounding policy (documented):
 * - Intermediate results are kept at scale 4 (no premature rounding).
 * - Rounding to display scale (2 decimals) happens only when producing a
 *   display string or a final monetary field that is persisted/displayed.
 * - Rounding mode is half-up (round half away from zero) for display values,
 *   matching common invoicing practice. Division rounds at scale 4 using
 *   half-up.
 */

const SCALE = 4;
const DISPLAY_SCALE = 2;
const POWER = 10n ** BigInt(SCALE);
const DISPLAY_POWER = 10n ** BigInt(DISPLAY_SCALE);

/**
 * A monetary value represented as a scaled BigInt. Do not construct directly;
 * use `fromNumber`, `fromString` or `zero`.
 */
export type Decimal = {
  readonly kind: 'Decimal';
  readonly value: bigint;
};

/** The constant zero value. */
export const ZERO: Decimal = { kind: 'Decimal', value: 0n };

/** Parse a numeric string into a Decimal. Accepts optional sign and decimals. */
export function fromString(input: string): Decimal {
  const trimmed = input.trim();
  if (trimmed === '') {
    throw new Error('Decimal: empty string is not a valid number');
  }

  const signMatch = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(trimmed);
  if (!signMatch) {
    throw new Error(`Decimal: invalid numeric value "${input}"`);
  }

  const [, sign, intPart, fracPart = ''] = signMatch;
  const digits = intPart + fracPart;
  if (digits === '' || /[^0-9]/.test(digits)) {
    throw new Error(`Decimal: invalid numeric value "${input}"`);
  }

  // Pad/truncate the fractional part to SCALE digits.
  let scaled = BigInt(digits);
  const fracLen = fracPart.length;
  if (fracLen > SCALE) {
    // Round half-up when truncating excess fractional digits.
    const drop = fracLen - SCALE;
    const divisor = 10n ** BigInt(drop);
    const dropped = scaled % divisor;
    scaled = (scaled - dropped) / divisor;
    if (dropped * 2n >= divisor) {
      scaled += 1n;
    }
  } else if (fracLen < SCALE) {
    scaled *= 10n ** BigInt(SCALE - fracLen);
  }

  return { kind: 'Decimal', value: sign === '-' ? -scaled : scaled };
}

/** Convert a finite JavaScript number into a Decimal. */
export function fromNumber(input: number): Decimal {
  if (!Number.isFinite(input)) {
    throw new Error(`Decimal: "${input}" is not a finite number`);
  }
  return fromString(input.toString());
}

/** Create a Decimal from an integer minor-unit value (e.g. paise). */
export function fromMinorUnits(minorUnits: number | string | bigint): Decimal {
  const units =
    typeof minorUnits === 'bigint'
      ? minorUnits
      : BigInt(String(minorUnits));
  return { kind: 'Decimal', value: units * POWER };
}

/** Return the raw scaled BigInt value (internal representation). */
export function toRaw(decimal: Decimal): bigint {
  return decimal.value;
}

/** Format a Decimal to a string at the given scale (default 2). */
export function toFixed(decimal: Decimal, scale: number = DISPLAY_SCALE): string {
  if (scale < 0 || scale > SCALE) {
    throw new Error(`Decimal: scale must be between 0 and ${SCALE}`);
  }

  const negative = decimal.value < 0n;
  const magnitude = negative ? -decimal.value : decimal.value;

  const divisor = 10n ** BigInt(SCALE - scale);
  const scaled = magnitude / divisor;
  const remainder = magnitude % divisor;

  // Round half-up at the requested scale.
  const roundThreshold = divisor / 10n;
  let rounded = scaled;
  if (remainder * 2n >= divisor) {
    rounded += 1n;
  }

  const intPart = rounded / (10n ** BigInt(scale));
  const fracPart = rounded % (10n ** BigInt(scale));
  const fracStr = fracPart.toString().padStart(scale, '0');

  return (negative ? '-' : '') + intPart.toString() + (scale > 0 ? '.' + fracStr : '');
}

/** Format a Decimal as a currency string with thousands separators (2 decimals). */
export function toCurrency(decimal: Decimal): string {
  const formatted = toFixed(decimal, DISPLAY_SCALE);
  const negative = formatted.startsWith('-');
  const body = negative ? formatted.slice(1) : formatted;

  const [intPart, fracPart = ''] = body.split('.');
  const groups: string[] = [];
  let remaining = intPart;
  while (remaining.length > 3) {
    groups.unshift(remaining.slice(-3));
    remaining = remaining.slice(0, -3);
  }
  if (remaining.length > 0) groups.unshift(remaining);

  return (negative ? '-' : '') + groups.join(',') + (fracPart.length ? '.' + fracPart : '');
}

/** Compare two Decimals: -1, 0 or 1. */
export function compare(a: Decimal, b: Decimal): number {
  if (a.value < b.value) return -1;
  if (a.value > b.value) return 1;
  return 0;
}

export function add(a: Decimal, b: Decimal): Decimal {
  return { kind: 'Decimal', value: a.value + b.value };
}

export function subtract(a: Decimal, b: Decimal): Decimal {
  return { kind: 'Decimal', value: a.value - b.value };
}

export function negate(a: Decimal): Decimal {
  return { kind: 'Decimal', value: -a.value };
}

/** Multiply two Decimals, keeping result at SCALE. */
export function multiply(a: Decimal, b: Decimal): Decimal {
  const product = a.value * b.value;
  // product is scaled by 2*SCALE; divide by POWER to get back to SCALE, rounding half-up.
  const divisor = POWER;
  const quotient = product / divisor;
  const remainder = product % divisor;
  const half = divisor / 2n;
  let rounded = quotient;
  const absRemainder = remainder < 0n ? -remainder : remainder;
  if (absRemainder * 2n >= divisor) {
    rounded = product >= 0n ? quotient + 1n : quotient - 1n;
  }
  return { kind: 'Decimal', value: rounded };
}

/**
 * Divide two Decimals, result at SCALE, rounding half-up.
 * Throws when dividing by zero.
 */
export function divide(a: Decimal, b: Decimal): Decimal {
  if (b.value === 0n) {
    throw new Error('Decimal: division by zero');
  }
  // Scale numerator up by SCALE digits before dividing to preserve SCALE decimals.
  const scaled = a.value * POWER;
  const quotient = scaled / b.value;
  const remainder = scaled % b.value;
  const absRemainder = remainder < 0n ? -remainder : remainder;
  let rounded = quotient;
  if (absRemainder * 2n >= b.value) {
    rounded = scaled >= 0n ? quotient + 1n : quotient - 1n;
  }
  return { kind: 'Decimal', value: rounded };
}

/** Round a Decimal to DISPLAY_SCALE (2 decimals), half-up. */
export function roundToDisplay(decimal: Decimal): Decimal {
  return toDecimalFromFixed(toFixed(decimal, DISPLAY_SCALE));
}

/** Round a Decimal to a given scale, half-up. */
export function round(decimal: Decimal, scale: number): Decimal {
  return toDecimalFromFixed(toFixed(decimal, scale));
}

/** Parse a fixed-scale decimal string back into a Decimal. */
function toDecimalFromFixed(input: string): Decimal {
  return fromString(input);
}

/** Check whether a Decimal is negative. */
export function isNegative(decimal: Decimal): boolean {
  return decimal.value < 0n;
}

/** Check whether a Decimal is zero. */
export function isZero(decimal: Decimal): boolean {
  return decimal.value === 0n;
}

/** Sum an array of Decimals. */
export function sum(values: Decimal[]): Decimal {
  return values.reduce((acc, v) => add(acc, v), ZERO);
}

/** Maximum of two Decimals. */
export function max(a: Decimal, b: Decimal): Decimal {
  return compare(a, b) >= 0 ? a : b;
}

/**
 * Compute the larger of zero and a Decimal (clamp negative to zero).
 * Used so discounts never push taxable value below zero.
 */
export function clampZero(decimal: Decimal): Decimal {
  return isNegative(decimal) ? ZERO : decimal;
}

export { SCALE, DISPLAY_SCALE };
