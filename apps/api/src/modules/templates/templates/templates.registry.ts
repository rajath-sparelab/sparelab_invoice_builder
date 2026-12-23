import {
  type TemplateConfiguration,
  type DocumentData,
} from '@sparelab/contracts';
import { DELIVERY_CHALLAN } from './delivery-challan.template';
import { PROFORMA_INVOICE } from './proforma-invoice.template';
import { PURCHASE_ORDER } from './purchase-order.template';
import { QUOTATION } from './quotation.template';
import { TAX_INVOICE } from './tax-invoice.template';
import { PRECISION_QUOTATION } from './precision-quotation.template';

/**
 * Registry of the five built-in automotive document templates seeded into the
 * database on application startup. Each entry carries the template metadata,
 * its full configuration and a realistic sample dataset.
 *
 * All configurations conform to TemplateConfigurationSchema and render through
 * the shared engine (renderDocumentHtml server-side / DocumentRenderer client-side).
 */

export interface AutomotiveTemplate {
  id: string;
  name: string;
  description: string;
  documentType:
    | 'INVOICE'
    | 'PROFORMA_INVOICE'
    | 'QUOTATION'
    | 'PURCHASE_ORDER'
    | 'DELIVERY_CHALLAN';
  configuration: TemplateConfiguration;
  sampleData: DocumentData;
}

export const AUTOMOTIVE_TEMPLATES: AutomotiveTemplate[] = [
  {
    id: '11111111-1111-1111-1111-111111111001',
    ...TAX_INVOICE,
  },
  {
    id: '11111111-1111-1111-1111-111111111002',
    ...QUOTATION,
  },
  {
    id: '11111111-1111-1111-1111-111111111003',
    ...PROFORMA_INVOICE,
  },
  {
    id: '11111111-1111-1111-1111-111111111004',
    ...PURCHASE_ORDER,
  },
  {
    id: '11111111-1111-1111-1111-111111111005',
    ...DELIVERY_CHALLAN,
  },
  {
    id: '11111111-1111-1111-1111-111111111006',
    ...PRECISION_QUOTATION,
  },
];

export function findAutomotiveTemplate(
  documentType: AutomotiveTemplate['documentType'],
): AutomotiveTemplate | undefined {
  return AUTOMOTIVE_TEMPLATES.find((t) => t.documentType === documentType);
}

export function automotiveTemplateIds(): string[] {
  return AUTOMOTIVE_TEMPLATES.map((t) => t.id);
}
