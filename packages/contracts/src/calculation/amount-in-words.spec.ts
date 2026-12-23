import { amountInWords } from './amount-in-words';
import { fromString, fromNumber } from './decimal';

describe('Amount in words (Indian currency)', () => {
  it('converts zero', () => {
    expect(amountInWords(fromString('0'))).toBe('Zero Rupees Only.');
    expect(amountInWords(fromString('0.00'))).toBe('Zero Rupees Only.');
  });

  it('converts a simple thousand value', () => {
    expect(amountInWords(fromString('1180.00'))).toBe(
      'One Thousand One Hundred Eighty Rupees Only.',
    );
  });

  it('converts a lakh value with paise', () => {
    expect(amountInWords(fromString('125450.50'))).toBe(
      'One Lakh Twenty-Five Thousand Four Hundred Fifty Rupees and Fifty Paise Only.',
    );
  });

  it('converts a crore value', () => {
    expect(amountInWords(fromString('50000000'))).toBe(
      'Five Crores Rupees Only.',
    );
  });

  it('handles crores lakhs thousands combined', () => {
    expect(amountInWords(fromString('123456789.99'))).toBe(
      'Twelve Crores Thirty-Four Lakhs Fifty-Six Thousand Seven Hundred Eighty-Nine Rupees and Ninety-Nine Paise Only.',
    );
  });

  it('handles paise of one', () => {
    expect(amountInWords(fromString('100.01'))).toBe(
      'One Hundred Rupees and One Paise Only.',
    );
  });

  it('handles values under 100', () => {
    expect(amountInWords(fromString('45.60'))).toBe(
      'Forty-Five Rupees and Sixty Paise Only.',
    );
    expect(amountInWords(fromString('7.00'))).toBe('Seven Rupees Only.');
  });

  it('handles teen values', () => {
    expect(amountInWords(fromString('17.00'))).toBe('Seventeen Rupees Only.');
  });

  it('handles requested regression cases', () => {
    expect(amountInWords(fromString('0'))).toBe('Zero Rupees Only.');
    expect(amountInWords(fromString('10'))).toBe('Ten Rupees Only.');
    expect(amountInWords(fromString('19'))).toBe('Nineteen Rupees Only.');
    expect(amountInWords(fromString('21'))).toBe('Twenty-One Rupees Only.');
    expect(amountInWords(fromString('100'))).toBe('One Hundred Rupees Only.');
    expect(amountInWords(fromString('999'))).toBe('Nine Hundred Ninety-Nine Rupees Only.');
    expect(amountInWords(fromString('1000'))).toBe('One Thousand Rupees Only.');
    expect(amountInWords(fromString('10000'))).toBe('Ten Thousand Rupees Only.');
    expect(amountInWords(fromString('10738'))).toBe('Ten Thousand Seven Hundred Thirty-Eight Rupees Only.');
    expect(amountInWords(fromString('99999'))).toBe('Ninety-Nine Thousand Nine Hundred Ninety-Nine Rupees Only.');
    expect(amountInWords(fromString('100000'))).toBe('One Lakh Rupees Only.');
    expect(amountInWords(fromString('10000000'))).toBe('One Crore Rupees Only.');
    expect(amountInWords(fromString('24756.40'))).toBe('Twenty-Four Thousand Seven Hundred Fifty-Six Rupees and Forty Paise Only.');
  });

  it('rounds to 2 decimals before conversion', () => {
    expect(amountInWords(fromString('1.235'))).toBe(
      'One Rupees and Twenty-Four Paise Only.',
    );
  });

  it('throws for amounts above the supported maximum', () => {
    expect(() => amountInWords(fromString('1000000000'))).toThrow();
  });

  it('works with a plain number input via fromNumber', () => {
    expect(amountInWords(fromNumber(1180))).toBe(
      'One Thousand One Hundred Eighty Rupees Only.',
    );
  });
});
