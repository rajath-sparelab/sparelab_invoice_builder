import {
  type Block,
  type Section,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, itemTableColumns, labelValuePair, section, styles, tableBlock, textBlock } from './template-helpers';

/**
 * Template 2 — Quotation (automotive).
 *
 * Layout:
 *   - config.header: company branding — renders on every page.
 *   - Section 1: document title, quotation details, customer details, vehicle details, item table.
 *   - config.footer: validity, delivery timeline, payment terms, warranty, terms, authorised signature.
 *
 * Includes a clear quotation validity section.
 */

export const QUOTATION = {
  name: 'Quotation',
  description:
    'Professional automotive quotation with validity period, vehicle details, itemised pricing, tax, delivery timeline and warranty information.',
  documentType: 'QUOTATION' as const,
  configuration: {
    schemaVersion: '1.0.0',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 22, right: 20, bottom: 22, left: 20 },
    },
    header: headerFooter([
      textBlock('qot-company', {
        binding: '{{seller.name}}',
        style: { fontSize: 16, fontWeight: '700', textAlign: 'center' as const, marginBottom: 1 },
      }),
      textBlock('qot-address', {
        binding: '{{seller.address}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('qot-gstin', {
        binding: '{{seller.gstin}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('qot-contact', {
        binding: '{{seller.contact}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('qot-email', {
        binding: '{{seller.email}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
    ]),
    sections: [
      section('sec-quotation-body', 'Quotation body', [
        textBlock('qot-title', {
          content: 'QUOTATION',
          style: { ...styles.title, marginBottom: 4 },
        }),
        textBlock('qot-divider', {
          content: '',
          style: { borderBottom: '1px solid #94a3b8', paddingBottom: 2, marginBottom: 6 },
        }),
        textBlock('qot-section-label', {
          content: 'QUOTATION DETAILS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'qot-number-label',
          'qot-number-value',
          'Quotation Number',
          '{{document.number}}',
        ),
        ...labelValuePair(
          'qot-date-label',
          'qot-date-value',
          'Quotation Date',
          '{{document.date}}',
        ),
        ...labelValuePair(
          'qot-valid-until-label',
          'qot-valid-until-value',
          'Valid Until',
          '{{document.validUntil}}',
        ),
        textBlock('qot-validity-note', {
          content: 'This quotation is valid until the date shown above. Prices are subject to change after the validity period.',
          style: { fontSize: 9, fontStyle: 'italic' as const, color: '#64748b', marginBottom: 4 },
        }),
        textBlock('customer-section-label', {
          content: 'CUSTOMER DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'qot-customer-name-label',
          'qot-customer-name-value',
          'Customer Name',
          '{{customer.name}}',
        ),
        ...labelValuePair(
          'qot-customer-address-label',
          'qot-customer-address-value',
          'Address',
          '{{customer.address}}',
        ),
        ...labelValuePair(
          'qot-customer-contact-label',
          'qot-customer-contact-value',
          'Contact',
          '{{customer.contact}}',
        ),
        ...labelValuePair(
          'qot-customer-gstin-label',
          'qot-customer-gstin-value',
          'GSTIN',
          '{{customer.gstin}}',
        ),
        textBlock('vehicle-section-label', {
          content: 'VEHICLE DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'qot-vehicle-make-label',
          'qot-vehicle-make-value',
          'Make',
          '{{vehicle.make}}',
        ),
        ...labelValuePair(
          'qot-vehicle-model-label',
          'qot-vehicle-model-value',
          'Model',
          '{{vehicle.model}}',
        ),
        ...labelValuePair(
          'qot-vehicle-reg-label',
          'qot-vehicle-reg-value',
          'Reg. Number',
          '{{vehicle.registrationNumber}}',
        ),
        ...labelValuePair(
          'qot-vehicle-vin-label',
          'qot-vehicle-vin-value',
          'VIN / Chassis',
          '{{vehicle.vin}}',
        ),
        textBlock('items-section-label', {
          content: 'ITEMS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        tableBlock('qot-items-table', {
          columns: itemTableColumns(),
          repeat: '{{items}}',
        }),
      ]),
    ],
    footer: headerFooter([
      textBlock('qot-ftr-validity-label', {
        content: 'QUOTATION VALIDITY',
        style: styles.sectionHeading,
      }),
      textBlock('qot-ftr-validity', {
        content: 'Prices quoted are valid until the validity date shown above. After this date, please confirm with us before placing an order.',
        style: styles.footerSmall,
      }),
      textBlock('qot-ftr-delivery-label', {
        content: 'DELIVERY TIMELINE',
        style: { ...styles.sectionHeading, marginTop: 8 },
      }),
      textBlock('qot-ftr-delivery', {
        content: 'Estimated delivery within {{delivery.timeline}} from confirmation of order.',
        style: styles.totalsValue,
      }),
      textBlock('qot-ftr-payment-label', {
        content: 'PAYMENT TERMS',
        style: { ...styles.sectionHeading, marginTop: 8 },
      }),
      textBlock('qot-ftr-payment', {
        content: '{{payment.terms}}',
        style: styles.totalsValue,
      }),
      textBlock('qot-ftr-warranty-label', {
        content: 'WARRANTY',
        style: { ...styles.sectionHeading, marginTop: 8 },
      }),
      textBlock('qot-ftr-warranty', {
        content: '{{warranty.text}}',
        style: styles.totalsValue,
      }),
      textBlock('qot-ftr-totals-label', {
        content: 'TOTALS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      ...labelValuePair(
        'qot-ftr-estimated-total-label',
        'qot-ftr-estimated-total-value',
        'Estimated Total',
        '{{totals.grandTotal}}',
        { valueStyle: styles.grandTotal },
      ),
      textBlock('qot-ftr-terms-label', {
        content: 'TERMS & CONDITIONS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('qot-ftr-terms', {
        binding: '{{terms.footer}}',
        style: styles.footerSmall,
      }),
      textBlock('qot-ftr-signatory-label', {
        content: 'AUTHORISED SIGNATURE',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('qot-ftr-signatory-name', {
        binding: '{{signatory.name}}',
        style: styles.signatory,
      }),
      textBlock('qot-ftr-signatory-desig', {
        binding: '{{signatory.designation}}',
        style: styles.footerSmall,
      }),
      textBlock('qot-ftr-signature', {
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
      contact: '+91-80-4567-8901',
      gstin: '29ABCDE1234F1Z5',
    },
    vehicle: {
      make: 'Tata',
      model: 'Tata Ace HT',
      registrationNumber: 'MH 04 AB 1234',
      vin: 'MAT12345678901234',
    },
    document: {
      title: 'QUOTATION',
      number: 'QTN-2026-0089',
      date: '26 Nov 2026',
      validUntil: '10 Dec 2026',
    },
    items: [
      {
        slNo: '1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        hsnSac: '842123',
        quantity: '4',
        unit: 'Nos',
        rate: '450.00',
        discount: '0.00',
        taxableAmount: '1800.00',
        gstPercent: '18%',
        taxAmount: '324.00',
        totalAmount: '2124.00',
      },
      {
        slNo: '2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        hsnSac: '870830',
        quantity: '2',
        unit: 'Set',
        rate: '1850.00',
        discount: '50.00',
        taxableAmount: '3650.00',
        gstPercent: '28%',
        taxAmount: '1022.00',
        totalAmount: '4672.00',
      },
    ],
    totals: {
      grandTotal: '6,796.00',
    },
    delivery: {
      timeline: '5-7 working days',
    },
    payment: {
      terms: '50% advance, balance before delivery',
    },
    warranty: {
      text: '12 months manufacturer warranty on parts against manufacturing defects.',
    },
    terms: {
      footer: 'Quotation is subject to availability of stock. E. & O.E.',
    },
    signatory: {
      name: 'R. Iyer',
      designation: 'Sales Manager',
    },
  },
};
