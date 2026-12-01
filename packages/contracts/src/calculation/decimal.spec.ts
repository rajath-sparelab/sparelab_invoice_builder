import {
  add,
  compare,
  divide,
  fromMinorUnits,
  fromNumber,
  fromString,
  isNegative,
  isZero,
  multiply,
  round,
  roundToDisplay,
  subtract,
  sum,
  toCurrency,
  toFixed,
  ZERO,
} from './decimal';

describe('Decimal fixed-scale arithmetic', () => {
  describe('fromString / fromNumber', () => {
    it('parses whole numbers', () => {
      expect(toFixed(fromString('123'))).toBe('123.00');
    });

    it('parses decimals', () => {
      expect(toFixed(fromString('123.45'))).toBe('123.45');
    });

    it('parses negative values', () => {
      expect(toFixed(fromString('-45.67'))).toBe('-45.67');
    });

    it('rounds half-up when more than SCALE decimals are given', () => {
      expect(toFixed(fromString('1.23456'))).toBe('1.2346');
      expect(toFixed(fromString('1.23454'))).toBe('1.2345');
    });

    it('throws on empty string', () => {
      expect(() => fromString('')).toThrow();
    });

    it('throws on invalid input', () => {
      expect(() => fromString('abc')).toThrow();
      expect(() => fromString('1.2.3')).toThrow();
    });

    it('rejects non-finite numbers', () => {
      expect(() => fromNumber(NaN)).toThrow();
      expect(() => fromNumber(Infinity)).toThrow();
    });
  });

  describe('add / subtract', () => {
    it('adds two decimals exactly', () => {
      expect(toFixed(add(fromString('0.1'), fromString('0.2')))).toBe('0.30');
    });

    it('subtracts exactly', () => {
      expect(toFixed(subtract(fromString('1.00'), fromString('0.30')))).toBe('0.70');
    });

    it('handles negatives', () => {
      expect(toFixed(add(fromString('-5'), fromString('3')))).toBe('-2.00');
    });
  });

  describe('multiply', () => {
    it('multiplies two decimals', () => {
      expect(toFixed(multiply(fromString('2.5'), fromString('4')))).toBe('10.00');
    });

    it('keeps scale', () => {
      expect(toFixed(multiply(fromString('1.5555'), fromString('2')))).toBe('3.1110');
    });
  });

  describe('divide', () => {
    it('divides two decimals', () => {
      expect(toFixed(divide(fromString('10'), fromString('4')))).toBe('2.5000');
    });

    it('throws on division by zero', () => {
      expect(() => divide(fromString('5'), fromString('0'))).toThrow();
    });
  });

  describe('round / roundToDisplay', () => {
    it('rounds to display scale (2 decimals)', () => {
      expect(toFixed(roundToDisplay(fromString('1.235')))).toBe('1.24');
      expect(toFixed(roundToDisplay(fromString('1.234')))).toBe('1.23');
    });

    it('rounds to arbitrary scale', () => {
      expect(toFixed(round(fromString('1.2345'), 3))).toBe('1.235');
    });
  });

  describe('sum / compare / isZero / isNegative', () => {
    it('sums an array', () => {
      expect(toFixed(sum([fromString('1'), fromString('2'), fromString('3')]))).toBe('6.00');
    });

    it('compares', () => {
      expect(compare(fromString('1'), fromString('2'))).toBe(-1);
      expect(compare(fromString('2'), fromString('2'))).toBe(0);
      expect(compare(fromString('3'), fromString('2'))).toBe(1);
    });

    it('detects zero and negative', () => {
      expect(isZero(ZERO)).toBe(true);
      expect(isZero(fromString('0.00'))).toBe(true);
      expect(isNegative(fromString('-1'))).toBe(true);
    });
  });

  describe('toCurrency', () => {
    it('formats with thousands separators', () => {
      expect(toCurrency(fromString('1234567.89'))).toBe('1,234,567.89');
    });

    it('formats negative values', () => {
      expect(toCurrency(fromString('-1000.5'))).toBe('-1,000.50');
    });
  });

  describe('fromMinorUnits', () => {
    it('converts minor units to decimal', () => {
      expect(toFixed(fromMinorUnits(12345))).toBe('123.45');
    });
  });
});
