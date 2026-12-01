import {
  type Block,
  type Section,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, labelValuePair, section, styles, tableBlock, textBlock } from './template-helpers';

/**
 * Template 4 — Purchase Order (garage purchasing parts from vendors).
 *
 * Layout:
 *   - config.header: buyer (garage) branding — renders on every page.
 *   - Section 1: PO details, buyer info, supplier info, item table.
 *   - Section 2: totals summary.
 *   - config.footer: payment terms, delivery instructions, special instructions,
 *     terms & conditions, authorised buyer signature.
 *
 * Suitable for garages and automotive businesses purchasing parts from vendors.
 */

export const PURCHASE_ORDER = {
  name: 'Purchase Order',
  description:
    'Purchase order for garages and automotive businesses purchasing parts from vendors, with buyer/supplier details, item table, tax breakdown and authorised buyer signature.',
  documentType: 'PURCHASE_ORDER' as const,
  configuration: {
    schemaVersion: '1.0.0',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 22, right: 20, bottom: 22, left: 20 },
    },
    header: headerFooter([
      textBlock('po-buyer-name', {
        binding: '{{buyer.name}}',
        style: { fontSize: 16, fontWeight: '700', textAlign: 'center' as const, marginBottom: 1 },
      }),
      textBlock('po-buyer-address', {
        binding: '{{buyer.address}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('po-buyer-gstin', {
        binding: '{{buyer.gstin}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('po-buyer-contact', {
        binding: '{{buyer.contact}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('po-buyer-email', {
        binding: '{{buyer.email}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
    ]),
    sections: [
      section('sec-po-body', 'Purchase order body', [
        textBlock('po-title', {
          content: 'PURCHASE ORDER',
          style: { ...styles.title, marginBottom: 4 },
        }),
        textBlock('po-divider', {
          content: '',
          style: { borderBottom: '1px solid #94a3b8', paddingBottom: 2, marginBottom: 6 },
        }),
        textBlock('po-section-label', {
          content: 'PURCHASE ORDER DETAILS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'po-number-label',
          'po-number-value',
          'PO Number',
          '{{document.number}}',
        ),
        ...labelValuePair(
          'po-date-label',
          'po-date-value',
          'PO Date',
          '{{document.date}}',
        ),
        ...labelValuePair(
          'po-expected-delivery-label',
          'po-expected-delivery-value',
          'Expected Delivery',
          '{{document.expectedDeliveryDate}}',
        ),
        ...labelValuePair(
          'po-delivery-location-label',
          'po-delivery-location-value',
          'Delivery Location',
          '{{document.deliveryLocation}}',
        ),
        ...labelValuePair(
          'po-reference-label',
          'po-reference-value',
          'Reference Number',
          '{{document.referenceNumber}}',
        ),
        textBlock('buyer-section-label', {
          content: 'BUYER INFORMATION',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'po-buyer-info-name-label',
          'po-buyer-info-name-value',
          'Garage / Business',
          '{{buyer.name}}',
        ),
        ...labelValuePair(
          'po-buyer-info-address-label',
          'po-buyer-info-address-value',
          'Address',
          '{{buyer.address}}',
        ),
        ...labelValuePair(
          'po-buyer-info-gstin-label',
          'po-buyer-info-gstin-value',
          'GSTIN',
          '{{buyer.gstin}}',
        ),
        ...labelValuePair(
          'po-buyer-info-contact-label',
          'po-buyer-info-contact-value',
          'Contact',
          '{{buyer.contact}}',
        ),
        textBlock('supplier-section-label', {
          content: 'SUPPLIER INFORMATION',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'po-supplier-name-label',
          'po-supplier-name-value',
          'Vendor Name',
          '{{supplier.name}}',
        ),
        ...labelValuePair(
          'po-supplier-address-label',
          'po-supplier-address-value',
          'Address',
          '{{supplier.address}}',
        ),
        ...labelValuePair(
          'po-supplier-gstin-label',
          'po-supplier-gstin-value',
          'GSTIN',
          '{{supplier.gstin}}',
        ),
        ...labelValuePair(
          'po-supplier-contact-label',
          'po-supplier-contact-value',
          'Contact',
          '{{supplier.contact}}',
        ),
        textBlock('items-section-label', {
          content: 'ITEMS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        tableBlock('po-items-table', {
          columns: [
            { id: 'po-col-sl', header: 'Sl. No.', key: 'slNo' },
            { id: 'po-col-part', header: 'Part No. / SKU', key: 'partNumber' },
            { id: 'po-col-desc', header: 'Description', key: 'description' },
            { id: 'po-col-vehicle', header: 'Vehicle Compatibility', key: 'vehicleCompatibility' },
            { id: 'po-col-qty', header: 'Qty', key: 'quantity' },
            { id: 'po-col-unit', header: 'Unit', key: 'unit' },
            { id: 'po-col-rate', header: 'Unit Price', key: 'rate' },
            { id: 'po-col-disc', header: 'Discount', key: 'discount' },
            { id: 'po-col-tax', header: 'Tax', key: 'taxAmount' },
            { id: 'po-col-total', header: 'Total', key: 'totalAmount' },
          ],
          repeat: '{{items}}',
        }),
      ]),
      section('sec-po-summary', 'Purchase order summary', [
        textBlock('po-sum-section-label', {
          content: 'TOTALS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'po-sum-subtotal-label',
          'po-sum-subtotal-value',
          'Subtotal',
          '{{totals.subtotal}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'po-sum-tax-label',
          'po-sum-tax-value',
          'Tax',
          '{{totals.taxTotal}}',
          { valueStyle: styles.totalsValue },
        ),
        ...labelValuePair(
          'po-sum-grand-total-label',
          'po-sum-grand-total-value',
          'Grand Total',
          '{{totals.grandTotal}}',
          { valueStyle: styles.grandTotal },
        ),
        textBlock('po-sum-payment-terms-label', {
          content: 'Payment Terms',
          style: styles.totalsLabel,
        }),
        textBlock('po-sum-payment-terms-value', {
          content: '{{terms.paymentTerms}}',
          style: styles.totalsValue,
        }),
        textBlock('po-sum-delivery-instructions-label', {
          content: 'Delivery Instructions',
          style: styles.totalsLabel,
        }),
        textBlock('po-sum-delivery-instructions-value', {
          content: '{{terms.deliveryInstructions}}',
          style: styles.totalsValue,
        }),
        textBlock('po-sum-special-instructions-label', {
          content: 'Special Instructions',
          style: styles.totalsLabel,
        }),
        textBlock('po-sum-special-instructions-value', {
          content: '{{terms.specialInstructions}}',
          style: styles.totalsValue,
        }),
      ]),
    ],
    footer: headerFooter([
      textBlock('po-ftr-terms-label', {
        content: 'TERMS & CONDITIONS',
        style: styles.sectionHeading,
      }),
      textBlock('po-ftr-terms', {
        binding: '{{terms.footer}}',
        style: styles.footerSmall,
      }),
      textBlock('po-ftr-signatory-label', {
        content: 'AUTHORISED BUYER',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('po-ftr-signatory-name', {
        binding: '{{signatory.name}}',
        style: styles.signatory,
      }),
      textBlock('po-ftr-signatory-desig', {
        binding: '{{signatory.designation}}',
        style: styles.footerSmall,
      }),
      textBlock('po-ftr-signature', {
        content: 'Signature :  ______________________   Date :  {{document.date}}',
        style: styles.footerSmall,
      }),
    ]),
  } as unknown as TemplateConfiguration,
  sampleData: {
    buyer: {
      name: 'City Garage & Workshop',
      address: 'Plot 12, Garage Lane, Andheri West, Mumbai, Maharashtra 400058',
      gstin: '27FGHIJ3456K1ZP',
      contact: '+91-22-2345-6789',
      email: 'procurement@citygarage.co.in',
    },
    supplier: {
      name: 'SpareLab Auto Parts Pvt. Ltd.',
      address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
      gstin: '27AABCU9603R1ZM',
      contact: '+91-22-6789-1234',
    },
    document: {
      number: 'PO-2026-0543',
      date: '26 Nov 2026',
      expectedDeliveryDate: '05 Dec 2026',
      deliveryLocation: 'City Garage & Workshop, Andheri West, Mumbai',
      referenceNumber: 'RFQ-2026-0112',
    },
    items: [
      {
        slNo: '1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        vehicleCompatibility: 'Tata Ace / Tata Indica',
        quantity: '10',
        unit: 'Nos',
        rate: '420.00',
        discount: '0.00',
        taxAmount: '756.00',
        totalAmount: '4956.00',
      },
      {
        slNo: '2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        vehicleCompatibility: 'Tata Ace HT',
        quantity: '5',
        unit: 'Set',
        rate: '1700.00',
        discount: '250.00',
        taxAmount: '1071.00',
        totalAmount: '8221.00',
      },
      {
        slNo: '3',
        partNumber: 'SLB-BAT-007',
        description: 'Battery 35Ah - Maintenance Free',
        vehicleCompatibility: 'Universal',
        quantity: '3',
        unit: 'Nos',
        rate: '3900.00',
        discount: '0.00',
        taxAmount: '3276.00',
        totalAmount: '14,976.00',
      },
    ],
    totals: {
      subtotal: '22,150.00',
      taxTotal: '5,103.00',
      grandTotal: '28,153.00',
    },
    terms: {
      paymentTerms: 'Net 30 from date of receipt of invoice',
      deliveryInstructions: 'Deliver to City Garage & Workshop, Andheri West, Mumbai during working hours (10:00-18:00).',
      specialInstructions: 'Please include part-wise GST invoice and delivery challan with the consignment.',
      footer: 'Prices are inclusive of all taxes unless stated otherwise. Goods damaged in transit will not be accepted. E. & O.E.',
    },
    signatory: {
      name: 'A. Sharma',
      designation: 'Owner / Proprietor',
    },
  },
};
