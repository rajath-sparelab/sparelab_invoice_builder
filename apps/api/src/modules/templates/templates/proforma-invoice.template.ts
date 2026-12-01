import {
  type Block,
  type Section,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, itemTableColumns, labelValuePair, section, styles, tableBlock, textBlock } from './template-helpers';

/**
 * Template 3 — Proforma Invoice (automotive).
 *
 * Layout:
 *   - config.header: company branding — renders on every page.
 *   - Section 1: document title, proforma details, buyer details, shipping details, item table.
 *   - Section 2: totals summary.
 *   - config.footer: validity, payment instructions, bank details, delivery terms, notes, authorised signature.
 *
 * Clearly distinguished from the final Tax Invoice (title states "PROFORMA INVOICE",
 * not an invoice for payment of tax).
 */

export const PROFORMA_INVOICE = {
  name: 'Proforma Invoice',
  description:
    'Professional automotive proforma invoice — a preliminary bill of sale clearly distinguished from the final Tax Invoice, with validity and payment instructions.',
  documentType: 'PROFORMA_INVOICE' as const,
  configuration: {
    schemaVersion: '1.0.0',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 22, right: 20, bottom: 22, left: 20 },
    },
    header: headerFooter([
      textBlock('pf-company', {
        binding: '{{seller.name}}',
        style: { fontSize: 16, fontWeight: '700', textAlign: 'center' as const, marginBottom: 1 },
      }),
      textBlock('pf-address', {
        binding: '{{seller.address}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('pf-gstin', {
        binding: '{{seller.gstin}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('pf-contact', {
        binding: '{{seller.contact}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('pf-email', {
        binding: '{{seller.email}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
    ]),
    sections: [
      section('sec-proforma-body', 'Proforma body', [
        textBlock('pf-title', {
          content: 'PROFORMA INVOICE',
          style: { ...styles.title, marginBottom: 4 },
        }),
        textBlock('pf-divider', {
          content: '',
          style: { borderBottom: '1px solid #94a3b8', paddingBottom: 2, marginBottom: 6 },
        }),
        textBlock('pf-notice', {
          content: 'This is a proforma invoice only — it is not a tax invoice and does not constitute a demand for payment.',
          style: { fontSize: 9, fontStyle: 'italic' as const, color: '#64748b', marginBottom: 6 },
        }),
        textBlock('pf-section-label', {
          content: 'PROFORMA DETAILS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'pf-number-label',
          'pf-number-value',
          'Proforma Invoice No.',
          '{{document.number}}',
        ),
        ...labelValuePair(
          'pf-date-label',
          'pf-date-value',
          'Issue Date',
          '{{document.date}}',
        ),
        ...labelValuePair(
          'pf-validity-date-label',
          'pf-validity-date-value',
          'Validity Date',
          '{{document.validUntil}}',
        ),
        textBlock('buyer-section-label', {
          content: 'BUYER DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'pf-buyer-name-label',
          'pf-buyer-name-value',
          'Buyer Name',
          '{{customer.name}}',
        ),
        ...labelValuePair(
          'pf-buyer-address-label',
          'pf-buyer-address-value',
          'Address',
          '{{customer.address}}',
        ),
        ...labelValuePair(
          'pf-buyer-gstin-label',
          'pf-buyer-gstin-value',
          'GSTIN',
          '{{customer.gstin}}',
        ),
        ...labelValuePair(
          'pf-buyer-contact-label',
          'pf-buyer-contact-value',
          'Contact',
          '{{customer.contact}}',
        ),
        textBlock('shipping-section-label', {
          content: 'SHIPPING DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'pf-shipping-name-label',
          'pf-shipping-name-value',
          'Deliver To',
          '{{shipping.name}}',
        ),
        ...labelValuePair(
          'pf-shipping-address-label',
          'pf-shipping-address-value',
          'Address',
          '{{shipping.address}}',
        ),
        textBlock('items-section-label', {
          content: 'ITEMS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        tableBlock('pf-items-table', {
          columns: itemTableColumns(),
          repeat: '{{items}}',
        }),
      ]),
      section('sec-proforma-summary', 'Proforma summary', [
        textBlock('pf-sum-section-label', {
          content: 'TOTALS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'pf-sum-subtotal-label',
          'pf-sum-subtotal-value',
          'Subtotal',
          '{{totals.subtotal}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'pf-sum-discount-label',
          'pf-sum-discount-value',
          'Discount',
          '{{totals.discount}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'pf-sum-taxable-value-label',
          'pf-sum-taxable-value-value',
          'Taxable Value',
          '{{totals.taxableValue}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'pf-sum-gst-label',
          'pf-sum-gst-value',
          'GST (Total)',
          '{{totals.gstTotal}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'pf-sum-grand-total-label',
          'pf-sum-grand-total-value',
          'Total Estimated Amount',
          '{{totals.grandTotal}}',
          { valueStyle: styles.grandTotal },
        ),
        textBlock('pf-sum-amount-in-words-label', {
          content: 'Amount in Words',
          style: styles.totalsLabel,
        }),
        textBlock('pf-sum-amount-in-words-value', {
          binding: '{{totals.amountInWords}}',
          style: { fontSize: 10, fontWeight: '600', marginBottom: 4 },
        }),
      ]),
    ],
    footer: headerFooter([
      textBlock('pf-ftr-validity-label', {
        content: 'VALIDITY',
        style: styles.sectionHeading,
      }),
      textBlock('pf-ftr-validity', {
        content: 'Rates are valid until the validity date shown above, subject to confirmation at the time of order.',
        style: styles.totalsValue,
      }),
      textBlock('pf-ftr-payment-label', {
        content: 'PAYMENT INSTRUCTIONS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('pf-ftr-payment', {
        content: '{{payment.instructions}}',
        style: styles.totalsValue,
      }),
      textBlock('pf-ftr-bank-label', {
        content: 'BANK DETAILS',
        style: { ...styles.sectionHeading, marginTop: 8 },
      }),
      ...labelValuePair(
        'pf-ftr-bank-name-label',
        'pf-ftr-bank-name-value',
        'Bank Name',
        '{{bank.name}}',
        { valueStyle: styles.totalsValue },
      ),
      ...labelValuePair(
        'pf-ftr-bank-account-label',
        'pf-ftr-bank-account-value',
        'Account No.',
        '{{bank.accountNumber}}',
        { valueStyle: styles.totalsValue },
      ),
      ...labelValuePair(
        'pf-ftr-bank-ifsc-label',
        'pf-ftr-bank-ifsc-value',
        'IFSC',
        '{{bank.ifsc}}',
        { valueStyle: styles.totalsValue },
      ),
      textBlock('pf-ftr-delivery-label', {
        content: 'DELIVERY TERMS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('pf-ftr-delivery', {
        content: '{{delivery.terms}}',
        style: styles.totalsValue,
      }),
      textBlock('pf-ftr-notes-label', {
        content: 'NOTES & CONDITIONS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('pf-ftr-notes', {
        binding: '{{notes.footer}}',
        style: styles.footerSmall,
      }),
      textBlock('pf-ftr-signatory-label', {
        content: 'AUTHORISED SIGNATORY',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('pf-ftr-signatory-name', {
        binding: '{{signatory.name}}',
        style: styles.signatory,
      }),
      textBlock('pf-ftr-signatory-desig', {
        binding: '{{signatory.designation}}',
        style: styles.footerSmall,
      }),
      textBlock('pf-ftr-signature', {
        content: 'Signature :  ______________________   Date :  {{document.date}}',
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
      email: 'sales@sparelab.co.in',
    },
    customer: {
      name: 'Acme Motors Pvt. Ltd.',
      address: '456 Market Street, Bengaluru, Karnataka 560001',
      gstin: '29ABCDE1234F1Z5',
      contact: '+91-80-4567-8901',
    },
    shipping: {
      name: 'Acme Motors - Warehouse',
      address: '789 Industrial Suburb, Bengaluru, Karnataka 560058',
    },
    document: {
      title: 'PROFORMA INVOICE',
      number: 'PI-2026-0205',
      date: '26 Nov 2026',
      validUntil: '10 Dec 2026',
    },
    items: [
      {
        slNo: '1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        hsnSac: '842123',
        quantity: '6',
        unit: 'Nos',
        rate: '450.00',
        discount: '0.00',
        taxableAmount: '2700.00',
        gstPercent: '18%',
        taxAmount: '486.00',
        totalAmount: '3186.00',
      },
      {
        slNo: '2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        hsnSac: '870830',
        quantity: '2',
        unit: 'Set',
        rate: '1850.00',
        discount: '100.00',
        taxableAmount: '3600.00',
        gstPercent: '28%',
        taxAmount: '1008.00',
        totalAmount: '4608.00',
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
      subtotal: '10,500.00',
      discount: '100.00',
      taxableValue: '10,500.00',
      gstTotal: '2,670.00',
      grandTotal: '13,170.00',
      amountInWords: 'Rupees Thirteen Thousand One Hundred Seventy Only',
    },
    payment: {
      instructions: '100% advance payment against proforma invoice before dispatch.',
    },
    bank: {
      name: 'HDFC Bank',
      accountNumber: '50200012345678',
      ifsc: 'HDFC0001234',
    },
    delivery: {
      terms: 'Delivery within 7-10 working days from receipt of advance payment.',
    },
    notes: {
      footer: 'This proforma invoice is for quotation purposes only and is not a tax invoice. E. & O.E.',
    },
    signatory: {
      name: 'R. Iyer',
      designation: 'Authorised Signatory',
    },
  },
};
