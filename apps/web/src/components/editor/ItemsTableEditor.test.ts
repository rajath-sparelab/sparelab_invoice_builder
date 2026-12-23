import { DEFAULT_ITEM_COLUMNS, computeItemPreviewCalc, createEmptyItemRow, normalizeItemRow } from './ItemsTableEditor';

describe('ItemsTableEditor row utils', () => {
  test('createEmptyItemRow includes all default editable fields', () => {
    const row = createEmptyItemRow(0);
    for (const c of DEFAULT_ITEM_COLUMNS) {
      expect(row).toHaveProperty(c.key);
    }
    expect(row._id).toBeTruthy();
    expect(row.slNo).toBe('1');
    expect(row.quantity).toBe(1);
    expect(row.unit).toBe('NOS');
    expect(row.discount).toBe(0);
  });

  test('normalizeItemRow preserves missing controls by schema (values may be undefined in source)', () => {
    const row = normalizeItemRow({ description: 'X' }, 3);
    for (const c of DEFAULT_ITEM_COLUMNS) {
      expect(row).toHaveProperty(c.key);
    }
    expect(row.description).toBe('X');
    expect(row.slNo).toBe('4');
  });

  test('zero values do not disappear', () => {
    const row = normalizeItemRow({ quantity: 0, rate: 0, discount: 0, gstPercent: 0 }, 0);
    expect(row.quantity).toBe(0);
    expect(row.rate).toBe(0);
    expect(row.discount).toBe(0);
    expect(row.gstPercent).toBe(0);
  });

  test('adds rows after empty table shape is valid', () => {
    const row = createEmptyItemRow(0, DEFAULT_ITEM_COLUMNS);
    expect(row.rate).toBe('');
    expect(row.gstPercent).toBe('');
  });

  test('duplicate-like normalization keeps entered values and recalcs preview', () => {
    const row = normalizeItemRow({ quantity: 2, rate: 100, discount: 10, gstPercent: 18, description: 'A' }, 0);
    expect(row.taxableAmount).toBe('190.00');
    expect(row.taxAmount).toBe('34.20');
    expect(row.totalAmount).toBe('224.20');
  });

  test('custom/extra keys are preserved', () => {
    const row = normalizeItemRow({ partNumber: 'P1', customNote: 'hello' }, 0);
    expect((row as any).customNote).toBe('hello');
  });

  test('legacy aliases map to canonical editable keys', () => {
    const row = normalizeItemRow({ unitPrice: 50, gstRate: 5, discountAmount: 2, quantity: 2 }, 0);
    expect(row.rate).toBe(50);
    expect(row.gstPercent).toBe(5);
    expect(row.discount).toBe(2);
  });
});
