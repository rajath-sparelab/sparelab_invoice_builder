import {
  type Block,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, itemTableColumns, section, styles, tableBlock, textBlock } from './template-helpers';

const compact = {
  label: { fontSize: 8.5, fontWeight: '600', color: '#64748b', marginBottom: 2, lineHeight: 1.35 },
  value: { fontSize: 9.5, marginBottom: 0, lineHeight: 1.4, color: '#0f172a' },
  meta: { fontSize: 8.5, color: '#334155', marginBottom: 2, lineHeight: 1.45 },
  section: { fontSize: 9.5, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 0, letterSpacing: 0.2, lineHeight: 1.3 },
  totalLabel: { fontSize: 9.5, color: '#334155', marginBottom: 0, lineHeight: 1.4 },
  totalValue: { fontSize: 9.5, marginBottom: 0, textAlign: 'right' as const, lineHeight: 1.4, color: '#0f172a' },
  grandLabel: { fontSize: 10.5, fontWeight: '700', color: '#0f172a', marginBottom: 0, lineHeight: 1.3 },
  grandValue: { fontSize: 11.5, fontWeight: '700', color: '#0f172a', marginBottom: 0, textAlign: 'right' as const, lineHeight: 1.3 },
};

function container(id: string, children: Block[], opts: any = {}): Block {
  return { id, type: 'container', visible: true, style: opts.style ?? {}, layout: opts.layout ?? 'stack', columns: opts.columns, columnWidths: opts.columnWidths, gap: opts.gap ?? 8, children } as any;
}
function t(id: string, content: string, style: any = {}, extra: any = {}): Block {
  return textBlock(id, { content, style, ...extra });
}
function b(id: string, binding: string, style: any = {}, extra: any = {}): Block {
  return textBlock(id, { binding, content: '', style, ...extra });
}
function field(labelId: string, valueId: string, label: string, binding: string): Block {
  return container(`grp-${valueId}`, [
    t(labelId, label, compact.label),
    b(valueId, binding, compact.value),
  ], { layout: 'stack', gap: 1, style: { marginBottom: 0 } });
}
function kvRow(id: string, label: string, binding: string, opts: any = {}): Block {
  return container(id, [
    t(`${id}-label`, label, opts.labelStyle ?? compact.totalLabel),
    b(`${id}-value`, binding, opts.valueStyle ?? compact.totalValue),
  ], { layout: 'row', columns: 2, columnWidths: [1, 1], gap: 8, style: { alignItems: 'baseline', ...(opts.style ?? {}) } });
}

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
      margins: { top: 14, right: 14, bottom: 14, left: 14 },
    },
    header: headerFooter([
      container('hdr-row', [
        container('hdr-left', [
          b('hdr-logo', '{{seller.logoUrl}}', { fontSize: 10, marginBottom: 4, lineHeight: 1.4 }),
          b('hdr-company', '{{seller.name}}', { fontSize: 17, fontWeight: '700', color: '#0f172a', marginBottom: 4, lineHeight: 1.25 }),
          b('hdr-address', '{{seller.address}}', { ...compact.meta, marginBottom: 3 }),
          container('hdr-gstin-row', [t('hdr-gstin-label', 'GSTIN:', { ...compact.label, marginBottom: 0, width: 34 }), b('hdr-gstin', '{{seller.gstin}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [12, 88], gap: 4, style: { alignItems: 'flex-start', marginBottom: 2 } }),
          container('hdr-contact-row', [t('hdr-contact-label', 'Phone:', { ...compact.label, marginBottom: 0, width: 34 }), b('hdr-contact', '{{seller.contact}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [12, 88], gap: 4, style: { alignItems: 'flex-start', marginBottom: 2 } }),
          container('hdr-email-row', [t('hdr-email-label', 'Email:', { ...compact.label, marginBottom: 0, width: 34 }), b('hdr-email', '{{seller.email}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [12, 88], gap: 4, style: { alignItems: 'flex-start' } }),
        ], { layout: 'stack', gap: 0, style: { paddingRight: 12 } }),
        container('hdr-right', [
          t('inv-title', 'TAX INVOICE', { fontSize: 22, fontWeight: '700', color: '#0f172a', textAlign: 'right', marginBottom: 10, lineHeight: 1.1, letterSpacing: 0.3 }),
          kvRow('hdr-inv-number', 'Invoice No.', '{{document.number}}', { labelStyle: { ...compact.label, textAlign: 'right', marginBottom: 0 }, valueStyle: { fontSize: 10, fontWeight: '600', textAlign: 'right', lineHeight: 1.4 }, style: { marginBottom: 4 } }),
          kvRow('hdr-inv-date', 'Invoice Date', '{{document.date}}', { labelStyle: { ...compact.label, textAlign: 'right', marginBottom: 0 }, valueStyle: { fontSize: 9.5, textAlign: 'right', lineHeight: 1.4 } }),
        ], { layout: 'stack', gap: 0, style: { alignItems: 'stretch', paddingLeft: 8 } }),
      ], { layout: 'row', columns: 2, columnWidths: [64, 36], gap: 12, style: { alignItems: 'flex-start', borderBottom: '1px solid #cbd5e1', paddingBottom: 10, marginBottom: 0 } }),
    ]),
    sections: [
      section('sec-invoice-body', 'Invoice body', [
        container('meta-grid', [
          container('meta-col-1', [
            field('inv-due-date-label', 'inv-due-date-value', 'Due Date', '{{document.dueDate}}'),
            field('inv-place-of-supply-label', 'inv-place-of-supply-value', 'Place of Supply', '{{document.placeOfSupply}}'),
          ], { layout: 'stack', gap: 8 }),
          container('meta-col-2', [
            field('inv-state-label', 'inv-state-value', 'State', '{{document.state}}'),
            field('inv-state-code-label', 'inv-state-code-value', 'State Code', '{{document.stateCode}}'),
          ], { layout: 'stack', gap: 8 }),
          container('meta-col-3', [
            field('inv-reverse-charge-label', 'inv-reverse-charge-value', 'Reverse Charge', '{{document.reverseCharge}}'),
          ], { layout: 'stack', gap: 8 }),
        ], { layout: 'row', columns: 3, columnWidths: [1.2, 1, 0.8], gap: 16, style: { paddingTop: 10, paddingBottom: 10, borderBottom: '1px solid #e2e8f0', marginBottom: 10 } }),

        container('party-row', [
          container('party-bill', [
            t('bill-title', 'BILL TO', compact.section),
            b('buyer-name-value', '{{customer.name}}', { fontSize: 10, fontWeight: '600', marginBottom: 3, lineHeight: 1.35 }),
            b('buyer-billing-address-value', '{{customer.billingAddress}}', { ...compact.meta, marginBottom: 3 }),
            container('bill-gstin-row', [t('buyer-gstin-label', 'GSTIN:', { ...compact.label, marginBottom: 0 }), b('buyer-gstin-value', '{{customer.gstin}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [14, 86], gap: 4, style: { alignItems: 'flex-start', marginBottom: 2 } }),
            container('bill-contact-row', [t('buyer-contact-label', 'Contact:', { ...compact.label, marginBottom: 0 }), b('buyer-contact-value', '{{customer.contact}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [14, 86], gap: 4, style: { alignItems: 'flex-start' } }),
          ], { layout: 'stack', gap: 0, style: { paddingRight: 12, borderRight: '1px solid #e2e8f0' } }),
          container('party-ship', [
            t('ship-title', 'SHIP TO', compact.section),
            b('buyer-shipping-name-value', '{{customer.name}}', { fontSize: 10, fontWeight: '600', marginBottom: 3, lineHeight: 1.35 }),
            b('buyer-shipping-address-value', '{{customer.shippingAddress}}', { ...compact.meta, marginBottom: 3 }),
            container('ship-gstin-row', [t('buyer-shipping-gstin-label', 'GSTIN:', { ...compact.label, marginBottom: 0 }), b('buyer-shipping-gstin-value', '{{customer.gstin}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [14, 86], gap: 4, style: { alignItems: 'flex-start', marginBottom: 2 } }),
            container('ship-contact-row', [t('buyer-shipping-contact-label', 'Contact:', { ...compact.label, marginBottom: 0 }), b('buyer-shipping-contact-value', '{{customer.contact}}', { ...compact.meta, marginBottom: 0 })], { layout: 'row', columns: 2, columnWidths: [14, 86], gap: 4, style: { alignItems: 'flex-start' } }),
          ], { layout: 'stack', gap: 0, style: { paddingLeft: 12 } }),
        ], { layout: 'row', columns: 2, columnWidths: [1, 1], gap: 0, style: { paddingBottom: 10, borderBottom: '1px solid #e2e8f0', marginBottom: 10 } }),

        t('items-section-label', 'ITEMS', { ...compact.section, marginBottom: 4 }),
        tableBlock('inv-items-table', {
          columns: itemTableColumns(),
          repeat: '{{items}}',
          style: { fontSize: 8.5, marginBottom: 10 },
        }),
      ]),
      section('sec-invoice-summary', 'Invoice summary', [
        container('summary-row', [
          container('bank-col', [
            t('ftr-bank-label', 'BANK / PAYMENT DETAILS', compact.section),
            kvRow('ftr-bank-name', 'Bank Name', '{{bank.name}}', { style: { marginBottom: 4 } }),
            kvRow('ftr-bank-account', 'Account No.', '{{bank.accountNumber}}', { style: { marginBottom: 4 } }),
            kvRow('ftr-bank-ifsc', 'IFSC', '{{bank.ifsc}}', { style: { marginBottom: 4 } }),
            kvRow('ftr-bank-branch', 'Branch', '{{bank.branch}}', { style: { marginBottom: 4 } }),
          ], { layout: 'stack', gap: 0, style: { paddingRight: 14 } }),
          container('totals-col', [
            t('sum-section-label', 'FINANCIAL SUMMARY', { ...compact.section, textAlign: 'left', marginBottom: 6 }),
            kvRow('sum-subtotal', 'Subtotal', '{{totals.grossSubtotal}}', { style: { marginBottom: 3 } }),
            kvRow('sum-discount', 'Discount', '{{totals.totalDiscount}}', { style: { marginBottom: 3 } }),
            kvRow('sum-taxable-value', 'Taxable Value', '{{totals.totalTaxableAmount}}', { style: { marginBottom: 3 } }),
            kvRow('sum-cgst', 'CGST', '{{totals.cgst}}', { style: { marginBottom: 3 } }),
            kvRow('sum-sgst', 'SGST', '{{totals.sgst}}', { style: { marginBottom: 3 } }),
            kvRow('sum-igst', 'IGST', '{{totals.igst}}', { style: { marginBottom: 3 } }),
            kvRow('sum-other-charges', 'Other Charges', '{{totals.otherCharges}}', { style: { marginBottom: 3 } }),
            container('sum-grand-total-row', [
              t('sum-grand-total-label', 'Grand Total', compact.grandLabel),
              b('sum-grand-total-value', '{{totals.grandTotal}}', compact.grandValue),
            ], { layout: 'row', columns: 2, columnWidths: [1, 1], gap: 8, style: { borderTop: '1px solid #334155', borderBottom: '1px solid #334155', paddingTop: 6, paddingBottom: 6, marginTop: 6, alignItems: 'baseline', backgroundColor: '#f8fafc' } }),
          ], { layout: 'stack', gap: 0, style: { paddingLeft: 14, borderLeft: '1px solid #e2e8f0' } }),
        ], { layout: 'row', columns: 2, columnWidths: [1, 1], gap: 0, style: { borderTop: '1px solid #cbd5e1', paddingTop: 10, marginBottom: 8, alignItems: 'flex-start' } }),
        container('sum-words-full', [
          t('sum-amount-in-words-label', 'Amount in Words:', { ...compact.label, marginBottom: 0, marginRight: 6 }),
          b('sum-amount-in-words-value', '{{totals.amountInWords}}', { fontSize: 9.5, fontWeight: '600', marginBottom: 0, lineHeight: 1.45, color: '#0f172a' }),
        ], { layout: 'row', columns: 2, columnWidths: [14, 86], gap: 6, style: { paddingTop: 6, paddingBottom: 8, borderBottom: '1px solid #e2e8f0', marginBottom: 8, alignItems: 'flex-start' } }),

        container('terms-sign', [
          container('terms-col', [
            t('ftr-terms-label', 'TERMS & CONDITIONS', compact.section),
            b('ftr-terms', '{{terms.footer}}', { fontSize: 8.5, color: '#475569', marginBottom: 8, lineHeight: 1.5 }),
            t('ftr-declaration-label', 'DECLARATION', compact.section),
            b('ftr-declaration', '{{declaration.text}}', { fontSize: 8.5, color: '#475569', marginBottom: 0, lineHeight: 1.5 }),
          ], { layout: 'stack', gap: 0, style: { paddingRight: 14 } }),
          container('sign-col', [
            t('ftr-signatory-label', 'For {{seller.name}}', { ...compact.section, textAlign: 'right', marginBottom: 0 }),
            b('ftr-sign-line', '{{signatory.signatureLine}}', { fontSize: 10, color: '#0f172a', textAlign: 'right', marginTop: 6, marginBottom: 2, lineHeight: 1 }),
            b('ftr-signatory-name', '{{signatory.name}}', { fontSize: 9.5, fontWeight: '600', textAlign: 'right', marginBottom: 2, lineHeight: 1.4 }),
            b('ftr-signatory-desig', '{{signatory.designation}}', { fontSize: 8.5, color: '#475569', textAlign: 'right', marginBottom: 0, lineHeight: 1.4 }),
          ], { layout: 'stack', gap: 0, style: { paddingLeft: 12 } }),
        ], { layout: 'row', columns: 2, columnWidths: [62, 38], gap: 0, style: { borderTop: '1px solid #e2e8f0', paddingTop: 10, alignItems: 'flex-start' } }),
      ]),
    ],
    footer: headerFooter([]),
    fields: [
      { id: 'f-signatory-signature-line', key: 'signatory.signatureLine', label: 'Signature Line', type: 'text' },
    ],
  } as unknown as TemplateConfiguration,
  sampleData: {
    seller: {
      name: 'SpareLab Auto Parts Pvt. Ltd.',
      address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
      gstin: '27AABCU9603R1ZM',
      contact: '+91-22-6789-1234',
      email: 'billing@sparelab.co.in',
      logoUrl: '',
      state: 'Maharashtra',
      stateCode: '27',
    },
    customer: {
      name: 'Acme Motors Pvt. Ltd.',
      billingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
      shippingAddress: '456 Market Street, Bengaluru, Karnataka 560001',
      gstin: '29ABCDE1234F1Z5',
      contact: '+91-80-4567-8901',
      state: 'Karnataka',
      stateCode: '29',
    },
    document: {
      title: 'TAX INVOICE',
      number: 'INV-2026-0147',
      date: '10 Dec 2026',
      dueDate: '24 Dec 2026',
      placeOfSupply: 'Karnataka (29)',
      reverseCharge: 'No',
      state: 'Karnataka',
      stateCode: '29',
      financialYear: '26-27',
    },
    items: [
      { slNo: '1', partNumber: 'BP-F-2101', description: 'Brake Pad Set (Front)', hsnSac: '87083010', quantity: '2', unit: 'Nos', rate: '1500.00', discount: '0.00', taxableAmount: '3000.00', gstPercent: '18%', taxAmount: '540.00', totalAmount: '3540.00' },
      { slNo: '2', partNumber: 'CA-4410', description: 'Clutch Assembly', hsnSac: '87089300', quantity: '1', unit: 'Nos', rate: '2500.00', discount: '0.00', taxableAmount: '2500.00', gstPercent: '18%', taxAmount: '450.00', totalAmount: '2950.00' },
      { slNo: '3', partNumber: 'AF-3302', description: 'Air Filter', hsnSac: '84213100', quantity: '3', unit: 'Nos', rate: '1200.00', discount: '0.00', taxableAmount: '3600.00', gstPercent: '18%', taxAmount: '648.00', totalAmount: '4248.00' },
    ],
    totals: { grossSubtotal: '9100.00', totalDiscount: '0.00', totalTaxableAmount: '9100.00', cgst: '0.00', sgst: '0.00', igst: '1638.00', otherCharges: '0.00', grandTotal: '10738.00', amountInWords: 'Ten Thousand Seven Hundred Thirty-Eight Rupees Only' },
    bank: { name: 'HDFC Bank', accountNumber: '50200012345678', ifsc: 'HDFC0001234', branch: 'Andheri East, Mumbai' },
    terms: { footer: 'Payment due within 14 days. Goods once sold will not be taken back. Warranty as per manufacturer terms.' },
    declaration: { text: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.' },
    signatory: { name: 'R. Iyer', designation: 'Authorised Signatory', signatureLine: '_______________________________' },
  },
};
