import {
  type Block,
  type Section,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, itemTableColumns, labelValuePair, section, styles, tableBlock, textBlock } from './template-helpers';

/**
 * Template 1 — Tax Invoice (Indian automotive, GST compliant).
 *
 * Layout:
 *   - config.header: company branding (logo, name, address, GSTIN, contact,
 *     email) — renders on every page.
 *   - Section 1: document title, invoice details, buyer details, item table.
 *   - Section 2: totals summary + amount in words.
 *   - config.footer: bank details, terms, declaration, authorised signatory.
 *
 * All values are dynamic bindings; nothing is hardcoded company/customer data.
 * Each dynamic field uses a label (static) + value ({{binding}}) block pair so
 * missing optional fields resolve to an empty label/value without hardcoding.
 */

export const TAX_INVOICE = {
  name: 'Tax Invoice',
  description:
    'Professional Indian automotive tax invoice with GST breakdown (CGST / SGST / IGST), HSN/SAC item lines and authorised signatory.',
  documentType: 'INVOICE' as const,
  configuration: {
    schemaVersion: '1.0.0',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 22, right: 20, bottom: 22, left: 20 },
    },
    header: headerFooter([
      textBlock('hdr-logo', {
        binding: '{{seller.logoUrl}}',
        style: { ...styles.title, textAlign: 'center' as const },
      }),
      textBlock('hdr-company', {
        binding: '{{seller.name}}',
        style: { fontSize: 16, fontWeight: '700', textAlign: 'center' as const, marginBottom: 1 },
      }),
      textBlock('hdr-address', {
        binding: '{{seller.address}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('hdr-gstin', {
        binding: '{{seller.gstin}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('hdr-contact', {
        binding: '{{seller.contact}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('hdr-email', {
        binding: '{{seller.email}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
    ]),
    sections: [
      section('sec-invoice-body', 'Invoice body', [
        textBlock('inv-title', {
          content: 'TAX INVOICE',
          style: { ...styles.title, marginBottom: 4 },
        }),
        textBlock('inv-divider-label', {
          content: '',
          style: { borderBottom: '1px solid #94a3b8', paddingBottom: 2, marginBottom: 6 },
        }),
        textBlock('inv-section-label', {
          content: 'INVOICE DETAILS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'inv-number-label',
          'inv-number-value',
          'Invoice Number',
          '{{document.number}}',
        ),
        ...labelValuePair(
          'inv-date-label',
          'inv-date-value',
          'Invoice Date',
          '{{document.date}}',
        ),
        ...labelValuePair(
          'inv-due-date-label',
          'inv-due-date-value',
          'Due Date',
          '{{document.dueDate}}',
        ),
        ...labelValuePair(
          'inv-place-of-supply-label',
          'inv-place-of-supply-value',
          'Place of Supply',
          '{{document.placeOfSupply}}',
        ),
        ...labelValuePair(
          'inv-reverse-charge-label',
          'inv-reverse-charge-value',
          'Reverse Charge',
          '{{document.reverseCharge}}',
        ),
        ...labelValuePair(
          'inv-state-label',
          'inv-state-value',
          'State',
          '{{document.state}}',
        ),
        ...labelValuePair(
          'inv-state-code-label',
          'inv-state-code-value',
          'State Code',
          '{{document.stateCode}}',
        ),
        textBlock('buyer-section-label', {
          content: 'BUYER DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'buyer-name-label',
          'buyer-name-value',
          'Buyer Name',
          '{{customer.name}}',
        ),
        ...labelValuePair(
          'buyer-billing-address-label',
          'buyer-billing-address-value',
          'Billing Address',
          '{{customer.billingAddress}}',
        ),
        ...labelValuePair(
          'buyer-shipping-address-label',
          'buyer-shipping-address-value',
          'Shipping Address',
          '{{customer.shippingAddress}}',
        ),
        ...labelValuePair(
          'buyer-gstin-label',
          'buyer-gstin-value',
          'GSTIN',
          '{{customer.gstin}}',
        ),
        ...labelValuePair(
          'buyer-contact-label',
          'buyer-contact-value',
          'Contact',
          '{{customer.contact}}',
        ),
        textBlock('items-section-label', {
          content: 'ITEMS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        tableBlock('inv-items-table', {
          columns: itemTableColumns(),
          repeat: '{{items}}',
        }),
      ]),
      section('sec-invoice-summary', 'Invoice summary', [
        textBlock('sum-section-label', {
          content: 'SUMMARY',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'sum-subtotal-label',
          'sum-subtotal-value',
          'Subtotal',
          '{{totals.grossSubtotal}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-discount-label',
          'sum-discount-value',
          'Discount',
          '{{totals.totalDiscount}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-taxable-value-label',
          'sum-taxable-value-value',
          'Taxable Value',
          '{{totals.totalTaxableAmount}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-cgst-label',
          'sum-cgst-value',
          'CGST',
          '{{totals.cgst}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-sgst-label',
          'sum-sgst-value',
          'SGST',
          '{{totals.sgst}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-igst-label',
          'sum-igst-value',
          'IGST',
          '{{totals.igst}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-other-charges-label',
          'sum-other-charges-value',
          'Other Charges',
          '{{totals.otherCharges}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'sum-grand-total-label',
          'sum-grand-total-value',
          'Grand Total',
          '{{totals.grandTotal}}',
          { valueStyle: styles.grandTotal },
        ),
        textBlock('sum-amount-in-words-label', {
          content: 'Amount in Words',
          style: styles.totalsLabel,
        }),
        textBlock('sum-amount-in-words-value', {
          binding: '{{totals.amountInWords}}',
          style: { fontSize: 10, fontWeight: '600', marginBottom: 4 },
        }),
      ]),
    ],
    footer: headerFooter([
      textBlock('ftr-bank-label', {
        content: 'BANK / PAYMENT DETAILS',
        style: styles.sectionHeading,
      }),
      ...labelValuePair(
        'ftr-bank-name-label',
        'ftr-bank-name-value',
        'Bank Name',
        '{{bank.name}}',
        { valueStyle: styles.totalsValue },
      ),
      ...labelValuePair(
        'ftr-bank-account-label',
        'ftr-bank-account-value',
        'Account No.',
        '{{bank.accountNumber}}',
        { valueStyle: styles.totalsValue },
      ),
      ...labelValuePair(
        'ftr-bank-ifsc-label',
        'ftr-bank-ifsc-value',
        'IFSC',
        '{{bank.ifsc}}',
        { valueStyle: styles.totalsValue },
      ),
      ...labelValuePair(
        'ftr-bank-branch-label',
        'ftr-bank-branch-value',
        'Branch',
        '{{bank.branch}}',
        { valueStyle: styles.totalsValue },
      ),
      textBlock('ftr-terms-label', {
        content: 'TERMS & CONDITIONS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('ftr-terms', {
        binding: '{{terms.footer}}',
        style: styles.footerSmall,
      }),
      textBlock('ftr-declaration-label', {
        content: 'Declaration',
        style: styles.totalsLabel,
      }),
      textBlock('ftr-declaration', {
        binding: '{{declaration.text}}',
        style: styles.footerSmall,
      }),
      textBlock('ftr-signatory-label', {
        content: 'AUTHORISED SIGNATORY',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('ftr-signatory-name', {
        binding: '{{signatory.name}}',
        style: styles.signatory,
      }),
      textBlock('ftr-signatory-desig', {
        binding: '{{signatory.designation}}',
        style: styles.footerSmall,
      }),
      textBlock('ftr-signature', {
        content: 'Signature :  ______________________',
        style: styles.footerSmall,
      }),
    ]),
  } as unknown as TemplateConfiguration,
  sampleData: {
    seller: {
      name: 'SpareLab Auto Parts Pvt. Ltd.',
      address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
      gstin: '27AABCU9603R1ZM',
      contact: '+91-22-6789-1234',
      email: 'billing@sparelab.co.in',
      logoUrl: '',
    },
    customer: {
      name: 'Acme Motors Pvt. Ltd.',
      billingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
      shippingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
      gstin: '29ABCDE1234F1Z5',
      contact: '+91-80-4567-8901',
    },
    document: {
      title: 'TAX INVOICE',
      number: 'INV-2026-0147',
      date: '26 Nov 2026',
      dueDate: '10 Dec 2026',
      placeOfSupply: 'Karnataka',
      reverseCharge: 'No',
      state: 'Karnataka',
      stateCode: '29',
    },
    items: [
      {
        slNo: '1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        hsnSac: '842123',
        quantity: '2',
        unit: 'Nos',
        rate: '450.00',
        discount: '0.00',
        taxableAmount: '900.00',
        gstPercent: '18%',
        taxAmount: '162.00',
        totalAmount: '1062.00',
      },
      {
        slNo: '2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        hsnSac: '870830',
        quantity: '1',
        unit: 'Set',
        rate: '1850.00',
        discount: '100.00',
        taxableAmount: '1750.00',
        gstPercent: '28%',
        taxAmount: '490.00',
        totalAmount: '2240.00',
      },
      {
        slNo: '3',
        partNumber: 'SLB-BAT-007',
        description: 'Battery 35Ah - Maintenance Free',
        hsnSac: '850710',
        quantity: '1',
        unit: 'Nos',
        rate: '4200.00',
        discount: '0.00',
        taxableAmount: '4200.00',
        gstPercent: '28%',
        taxAmount: '1176.00',
        totalAmount: '5376.00',
      },
    ],
    totals: {
      subtotal: '6,850.00',
      discount: '100.00',
      taxableValue: '6,850.00',
      cgst: '918.00',
      sgst: '918.00',
      igst: '0.00',
      otherCharges: '0.00',
      grandTotal: '8,686.00',
      amountInWords: 'Rupees Eight Thousand Six Hundred Eighty Six Only',
    },
    bank: {
      name: 'HDFC Bank',
      accountNumber: '50200012345678',
      ifsc: 'HDFC0001234',
      branch: 'Andheri East, Mumbai',
    },
    terms: {
      footer: 'Goods once sold will not be taken back. E. & O.E.',
    },
    declaration: {
      text: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
    },
    signatory: {
      name: 'R. Iyer',
      designation: 'Authorised Signatory',
    },
  },
};
