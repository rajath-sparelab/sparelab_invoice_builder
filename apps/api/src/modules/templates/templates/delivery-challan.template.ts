import {
  type Block,
  type Section,
  type TemplateConfiguration,
} from '@sparelab/contracts';
import { headerFooter, labelValuePair, section, styles, tableBlock, textBlock } from './template-helpers';

/**
 * Template 5 — Delivery Challan (automotive parts movement).
 *
 * Layout:
 *   - config.header: company branding — renders on every page.
 *   - Section 1: challan details, dispatching/receiving party, delivery address,
 *     transporter details, vehicle registration, reason for transportation, item table.
 *   - config.footer: delivery instructions, terms & conditions, received by / receiver
 *     name / signatures / date-time of receipt.
 *
 * A delivery challan remains distinct from an invoice — it is not treated as a sales invoice.
 */

export const DELIVERY_CHALLAN = {
  name: 'Delivery Challan',
  description:
    'Professional automotive delivery challan for parts movement, with dispatching/receiving party, transporter and vehicle details, item table and receiver acknowledgement.',
  documentType: 'DELIVERY_CHALLAN' as const,
  configuration: {
    schemaVersion: '1.0.0',
    page: {
      size: 'A4',
      orientation: 'portrait',
      margins: { top: 22, right: 20, bottom: 22, left: 20 },
    },
    header: headerFooter([
      textBlock('dc-company', {
        binding: '{{seller.name}}',
        style: { fontSize: 16, fontWeight: '700', textAlign: 'center' as const, marginBottom: 1 },
      }),
      textBlock('dc-address', {
        binding: '{{seller.address}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('dc-meta', {
        binding: '{{seller.gstin}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
      textBlock('dc-contact', {
        binding: '{{seller.contact}}',
        style: { ...styles.companyMeta, textAlign: 'center' as const },
      }),
    ]),
    sections: [
      section('sec-dc-body', 'Delivery challan body', [
        textBlock('dc-title', {
          content: 'DELIVERY CHALLAN',
          style: { ...styles.title, marginBottom: 4 },
        }),
        textBlock('dc-divider', {
          content: '',
          style: { borderBottom: '1px solid #94a3b8', paddingBottom: 2, marginBottom: 6 },
        }),
        textBlock('dc-notice', {
          content: 'This delivery challan is a delivery acknowledgement document only — it is not a tax invoice and does not evidence a sale.',
          style: { fontSize: 9, fontStyle: 'italic' as const, color: '#64748b', marginBottom: 6 },
        }),
        textBlock('dc-section-label', {
          content: 'CHALLAN DETAILS',
          style: styles.sectionHeading,
        }),
        ...labelValuePair(
          'dc-number-label',
          'dc-number-value',
          'Challan Number',
          '{{document.number}}',
        ),
        ...labelValuePair(
          'dc-date-label',
          'dc-date-value',
          'Challan Date',
          '{{document.date}}',
        ),
        ...labelValuePair(
          'dc-reference-label',
          'dc-reference-value',
          'Reference (Invoice / PO)',
          '{{document.referenceNumber}}',
        ),
        ...labelValuePair(
          'dc-reason-label',
          'dc-reason-value',
          'Reason for Transportation',
          '{{document.reasonForTransportation}}',
        ),
        textBlock('dispatching-party-label', {
          content: 'DISPATCHING PARTY',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'dc-dispatching-name-label',
          'dc-dispatching-name-value',
          'Name',
          '{{dispatchingParty.name}}',
        ),
        ...labelValuePair(
          'dc-dispatching-address-label',
          'dc-dispatching-address-value',
          'Address',
          '{{dispatchingParty.address}}',
        ),
        ...labelValuePair(
          'dc-dispatching-gstin-label',
          'dc-dispatching-gstin-value',
          'GSTIN',
          '{{dispatchingParty.gstin}}',
        ),
        textBlock('receiving-party-label', {
          content: 'RECEIVING PARTY',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'dc-receiving-name-label',
          'dc-receiving-name-value',
          'Name',
          '{{receivingParty.name}}',
        ),
        ...labelValuePair(
          'dc-receiving-address-label',
          'dc-receiving-address-value',
          'Address',
          '{{receivingParty.address}}',
        ),
        ...labelValuePair(
          'dc-receiving-gstin-label',
          'dc-receiving-gstin-value',
          'GSTIN',
          '{{receivingParty.gstin}}',
        ),
        textBlock('dc-delivery-address-label', {
          content: 'DELIVERY ADDRESS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        textBlock('dc-delivery-address', {
          content: '{{deliveryAddress}}',
          style: styles.value,
        }),
        textBlock('transporter-section-label', {
          content: 'TRANSPORTER DETAILS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        ...labelValuePair(
          'dc-transporter-name-label',
          'dc-transporter-name-value',
          'Transporter',
          '{{transporter.name}}',
        ),
        ...labelValuePair(
          'dc-transporter-vehicle-label',
          'dc-transporter-vehicle-value',
          'Vehicle Registration',
          '{{transporter.vehicleRegistrationNumber}}',
        ),
        textBlock('items-section-label', {
          content: 'ITEMS',
          style: { ...styles.sectionHeading, marginTop: 10 },
        }),
        tableBlock('dc-items-table', {
          columns: [
            { id: 'dc-col-sl', header: 'Sl. No.', key: 'slNo' },
            { id: 'dc-col-part', header: 'Part No. / SKU', key: 'partNumber' },
            { id: 'dc-col-desc', header: 'Description', key: 'description' },
            { id: 'dc-col-hsn', header: 'HSN/SAC', key: 'hsnSac' },
            { id: 'dc-col-qty', header: 'Qty', key: 'quantity' },
            { id: 'dc-col-unit', header: 'Unit', key: 'unit' },
            { id: 'dc-col-remarks', header: 'Remarks', key: 'remarks' },
          ],
          repeat: '{{items}}',
        }),
      ]),
    ],
    footer: headerFooter([
      textBlock('dc-ftr-instructions-label', {
        content: 'DELIVERY INSTRUCTIONS',
        style: styles.sectionHeading,
      }),
      textBlock('dc-ftr-instructions', {
        content: '{{delivery.instructions}}',
        style: styles.totalsValue,
      }),
      textBlock('dc-ftr-terms-label', {
        content: 'TERMS & CONDITIONS',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('dc-ftr-terms', {
        binding: '{{terms.footer}}',
        style: styles.footerSmall,
      }),
      textBlock('dc-ftr-received-by-label', {
        content: 'RECEIVED BY',
        style: { ...styles.sectionHeading, marginTop: 10 },
      }),
      textBlock('dc-ftr-received-by', {
        binding: '{{receiver.name}}',
        style: styles.signatory,
      }),
      textBlock('dc-ftr-receiver-signature', {
        content: 'Receiver Signature :  ______________________',
        style: styles.footerSmall,
      }),
      textBlock('dc-ftr-dispatcher-signature', {
        content: 'Dispatcher Signature :  ______________________',
        style: styles.footerSmall,
      }),
      textBlock('dc-ftr-date-time-label', {
        content: 'Date & Time of Receipt',
        style: styles.totalsLabel,
      }),
      textBlock('dc-ftr-date-time', {
        binding: '{{receiver.dateTimeOfReceipt}}',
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
    },
    dispatchingParty: {
      name: 'SpareLab Auto Parts Pvt. Ltd. - Warehouse',
      address: '123 Industrial Area, MIDC, Andheri East, Mumbai, Maharashtra 400093',
      gstin: '27AABCU9603R1ZM',
    },
    receivingParty: {
      name: 'City Garage & Workshop',
      address: 'Plot 12, Garage Lane, Andheri West, Mumbai, Maharashtra 400058',
      gstin: '27FGHIJ3456K1ZP',
    },
    deliveryAddress: 'Plot 12, Garage Lane, Andheri West, Mumbai, Maharashtra 400058',
    document: {
      number: 'DC-2026-0781',
      date: '26 Nov 2026',
      referenceNumber: 'INV-2026-0147 / PO-2026-0543',
      reasonForTransportation: 'Delivery of spare parts against sales invoice',
    },
    transporter: {
      name: 'QuickMove Logistics',
      vehicleRegistrationNumber: 'MH 04 CD 5678',
    },
    items: [
      {
        slNo: '1',
        partNumber: 'SLB-FIL-001',
        description: 'Oil Filter - Cartridge Type',
        hsnSac: '842123',
        quantity: '2',
        unit: 'Nos',
        remarks: 'Good condition',
      },
      {
        slNo: '2',
        partNumber: 'SLB-BRK-012',
        description: 'Brake Pad Set (Front)',
        hsnSac: '870830',
        quantity: '1',
        unit: 'Set',
        remarks: 'Good condition',
      },
      {
        slNo: '3',
        partNumber: 'SLB-BAT-007',
        description: 'Battery 35Ah - Maintenance Free',
        hsnSac: '850710',
        quantity: '1',
        unit: 'Nos',
        remarks: 'Handle with care',
      },
    ],
    delivery: {
      instructions: 'Deliver during working hours. Obtain receiver signature on delivery.',
    },
    terms: {
      footer: 'Goods received in apparent good condition. Shortages or damages must be reported within 24 hours. E. & O.E.',
    },
    receiver: {
      name: 'A. Sharma',
      dateTimeOfReceipt: '26 Nov 2026, 14:30',
    },
  },
};
