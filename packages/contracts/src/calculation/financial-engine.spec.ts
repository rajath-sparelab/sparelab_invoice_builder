import {
  calculateDocumentFinancials,
  type FinancialDocumentInput,
} from '../schemas/financial-data';
import { determineGstTreatment } from './gst-engine';

function baseInput(overrides: Partial<FinancialDocumentInput> = {}): FinancialDocumentInput {
  return {
    documentType: 'TAX_INVOICE',
    currency: 'INR',
    issueDate: '2026-11-26',
    financialYear: '26-27',
    supplier: {
      name: 'SpareLab Auto Parts Pvt. Ltd.',
      address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
      gstin: '27AABCU9603R1ZM',
      state: 'Karnataka',
      stateCode: '29',
    },
    buyer: {
      name: 'Acme Motors Pvt. Ltd.',
      address: '456 Market Street, Bengaluru, Karnataka 560001',
      gstin: '29ABCDE1234F1Z5',
      state: 'Karnataka',
      stateCode: '29',
    },
    billingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
    shippingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
    placeOfSupply: { state: 'Karnataka', stateCode: '29' },
    items: [
      {
        itemId: 'item-1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        hsnSac: '842123',
        quantity: 2,
        unit: 'Nos',
        unitPrice: 450,
        discountType: 'PERCENTAGE',
        discountValue: 0,
        gstRate: 18,
        pricingBasis: 'TAX_EXCLUSIVE',
        taxTreatment: 'STANDARD',
        reverseCharge: false,
      },
      {
        itemId: 'item-2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        hsnSac: '870830',
        quantity: 1,
        unit: 'Set',
        unitPrice: 1850,
        discountType: 'FIXED',
        discountValue: 100,
        gstRate: 28,
        pricingBasis: 'TAX_EXCLUSIVE',
        taxTreatment: 'STANDARD',
        reverseCharge: false,
      },
    ],
    additionalCharges: [],
    roundingAdjustment: 0,
    ...overrides,
  };
}

describe('Financial calculation engine', () => {
  it('calculates intra-state CGST/SGST correctly', () => {
    const input = baseInput();
    const result = calculateDocumentFinancials(input);

    // Item 1: gross=900, discount=0, taxable=900, tax=162 (18%), cgst=81, sgst=81, total=1062
    // Item 2: gross=1850, discount=100, taxable=1750, tax=490 (28%), cgst=245, sgst=245, total=2240
    // subtotal=2750, discount=100, taxable=2650, cgst=326, sgst=326, igst=0, grand=3302
    expect(result.items[0].grossAmount).toBe(900);
    expect(result.items[0].taxableAmount).toBe(900);
    expect(result.items[0].taxAmount).toBe(162);
    expect(result.items[0].cgst).toBe(81);
    expect(result.items[0].sgst).toBe(81);
    expect(result.items[0].igst).toBe(0);
    expect(result.items[0].lineTotal).toBe(1062);

    expect(result.items[1].grossAmount).toBe(1850);
    expect(result.items[1].discountAmount).toBe(100);
    expect(result.items[1].taxableAmount).toBe(1750);
    expect(result.items[1].taxAmount).toBe(490);
    expect(result.items[1].cgst).toBe(245);
    expect(result.items[1].sgst).toBe(245);
    expect(result.items[1].lineTotal).toBe(2240);

    expect(result.grossSubtotal).toBe(2750);
    expect(result.totalDiscount).toBe(100);
    expect(result.totalTaxableAmount).toBe(2650);
    expect(result.cgst).toBe(326);
    expect(result.sgst).toBe(326);
    expect(result.igst).toBe(0);
    expect(result.grandTotal).toBe(3302);
    expect(result.amountInWords).toContain('Rupees');
  });

  it('applies inter-state IGST when place of supply differs', () => {
    const input = baseInput({
      placeOfSupply: { state: 'Gujarat', stateCode: '24' },
      supplier: {
        ...baseInput().supplier,
        state: 'Maharashtra',
        stateCode: '27',
      },
    });
    const result = calculateDocumentFinancials(input);

    expect(result.igst).toBeGreaterThan(0);
    expect(result.cgst).toBe(0);
    expect(result.sgst).toBe(0);
  });

  it('does not double-apply discount', () => {
    const input = baseInput({
      items: [
        {
          ...baseInput().items[0],
          discountType: 'PERCENTAGE',
          discountValue: 10,
        },
      ],
    });
    const result = calculateDocumentFinancials(input);
    // gross=900, discount=90, taxable=810, tax=145.8, total=955.8
    expect(result.items[0].discountAmount).toBe(90);
    expect(result.items[0].taxableAmount).toBe(810);
    expect(result.items[0].lineTotal).toBe(955.8);
  });

  it('clamps taxable at zero when discount exceeds gross', () => {
    const input = baseInput({
      items: [
        {
          ...baseInput().items[0],
          discountType: 'FIXED',
          discountValue: 1000,
        },
      ],
    });
    const result = calculateDocumentFinancials(input);
    expect(result.items[0].taxableAmount).toBe(0);
    expect(result.items[0].lineTotal).toBe(0);
  });

  it('handles tax-inclusive pricing', () => {
    const input = baseInput({
      items: [
        {
          ...baseInput().items[0],
          pricingBasis: 'TAX_INCLUSIVE',
          unitPrice: 1180,
          quantity: 1,
        },
      ],
    });
    const result = calculateDocumentFinancials(input);
    // inclusive=1180, rate=18%, taxable=1000, tax=180
    expect(result.items[0].taxableAmount).toBe(1000);
    expect(result.items[0].taxAmount).toBe(180);
    expect(result.items[0].lineTotal).toBe(1180);
  });

  it('adds taxable additional charges', () => {
    const input = baseInput({
      additionalCharges: [
        { description: 'Shipping', amount: 100, taxTreatment: 'TAXABLE', gstRate: 18 },
      ],
    });
    const result = calculateDocumentFinancials(input);
    expect(result.additionalCharges).toBe(100);
    expect(result.grandTotal).toBe(3302 + 100 + 18);
  });

  it('exempts non-taxable additional charges', () => {
    const input = baseInput({
      additionalCharges: [
        { description: 'Shipping', amount: 100, taxTreatment: 'TAX_EXEMPT' },
      ],
    });
    const result = calculateDocumentFinancials(input);
    expect(result.additionalCharges).toBe(100);
    expect(result.grandTotal).toBe(3302 + 100);
  });

  it('groups GST breakdown by rate', () => {
    const result = calculateDocumentFinancials(baseInput());
    const rates = result.gstBreakdown.map((b) => b.gstRate).sort();
    expect(rates).toContain(18);
    expect(rates).toContain(28);
    const rate18 = result.gstBreakdown.find((b) => b.gstRate === 18);
    expect(rate18?.taxableValue).toBe(900);
    expect(rate18?.cgst).toBe(81);
    expect(rate18?.sgst).toBe(81);
  });
});

describe('GST determination', () => {
  it('determines intra-state when supplier state == place of supply', () => {
    const d = determineGstTreatment({
      supplierState: 'Maharashtra',
      supplierStateCode: '27',
      placeOfSupply: 'Maharashtra',
      placeOfSupplyStateCode: '27',
    });
    expect(d.treatment).toBe('INTRA_STATE');
    expect(d.appliesCgstSgst).toBe(true);
    expect(d.appliesIgst).toBe(false);
  });

  it('determines inter-state when they differ', () => {
    const d = determineGstTreatment({
      supplierState: 'Maharashtra',
      supplierStateCode: '27',
      placeOfSupply: 'Karnataka',
      placeOfSupplyStateCode: '29',
    });
    expect(d.treatment).toBe('INTER_STATE');
    expect(d.appliesCgstSgst).toBe(false);
    expect(d.appliesIgst).toBe(true);
  });

  it('defaults place of supply to supplier state (intra-state)', () => {
    const d = determineGstTreatment({
      supplierState: 'Maharashtra',
      supplierStateCode: '27',
    });
    expect(d.treatment).toBe('INTRA_STATE');
  });

  it('throws on invalid state code', () => {
    expect(() =>
      determineGstTreatment({
        supplierState: 'Maharashtra',
        supplierStateCode: '99',
      }),
    ).toThrow();
  });
});
