import {
  type Block,
  type BlockStyle,
  type Section,
} from '@sparelab/contracts';
import type { TableColumn } from '@sparelab/contracts/src/schemas/template-config';

/**
 * Shared helpers for building automotive document template configurations.
 * Every block produced here conforms to the TemplateConfigurationSchema so it
 * passes `validateTemplateConfiguration` and renders identically in the React
 * LivePreview and the Puppeteer PDF pipeline.
 */

/** Build a text block. `content` is required by the schema; use '' when binding. */
export function textBlock(id: string, opts: {
  content?: string;
  binding?: string;
  style?: BlockStyle;
  visible?: boolean;
}): Block {
  return {
    id,
    type: 'text',
    content: opts.content ?? '',
    binding: opts.binding,
    style: opts.style ?? {},
    visible: opts.visible ?? true,
  } as Block;
}

/** Build a table block. When `repeat` is set, `rows` is a schema-only placeholder. */
export function tableBlock(id: string, opts: {
  columns: TableColumn[];
  repeat?: string;
  rows?: string[][];
  style?: BlockStyle;
  visible?: boolean;
}): Block {
  return {
    id,
    type: 'table',
    columns: opts.columns,
    rows: opts.rows ?? [[]],
    repeat: opts.repeat,
    style: opts.style ?? {},
    visible: opts.visible ?? true,
  } as Block;
}

/** Build a section (one rendered page). */
export function section(id: string, name: string, blocks: Block[], opts?: {
  visible?: boolean;
  style?: BlockStyle;
}): Section {
  return {
    id,
    name,
    blocks,
    style: opts?.style ?? {},
    visible: opts?.visible ?? true,
  } as Section;
}

/** Build a header/footer block group. */
export function headerFooter(blocks: Block[], style?: BlockStyle) {
  return { blocks, style: style ?? {} };
}

/** Build a label + dynamic value pair of text blocks. The label is static text,
 * the value is a {{binding}} resolved against document data. Missing values
 * render as an empty string. */
export function labelValuePair(
  labelId: string,
  valueId: string,
  label: string,
  binding: string,
  opts?: {
    labelStyle?: BlockStyle;
    valueStyle?: BlockStyle;
    visible?: boolean;
  },
): Block[] {
  return [
    textBlock(labelId, {
      content: label,
      style: opts?.labelStyle ?? styles.label,
      visible: opts?.visible,
    }),
    textBlock(valueId, {
      binding,
      style: opts?.valueStyle ?? styles.value,
      visible: opts?.visible,
    }),
  ];
}

/** Common column set for automotive item tables. */
export function itemTableColumns(): TableColumn[] {
  return [
    { id: 'col-sl', header: 'Sl No.', key: 'slNo', width: 4 },
    { id: 'col-part', header: 'Part No. / SKU', key: 'partNumber', width: 10 },
    { id: 'col-desc', header: 'Description', key: 'description', width: 20 },
    { id: 'col-hsn', header: 'HSN/SAC', key: 'hsnSac', width: 9 },
    { id: 'col-qty', header: 'Qty', key: 'quantity', width: 5 },
    { id: 'col-unit', header: 'Unit', key: 'unit', width: 5 },
    { id: 'col-rate', header: 'Rate', key: 'rate', width: 9 },
    { id: 'col-disc', header: 'Discount', key: 'discount', width: 7 },
    { id: 'col-taxable', header: 'Taxable Amount', key: 'taxableAmount', width: 9 },
    { id: 'col-gst', header: 'GST %', key: 'gstPercent', width: 5 },
    { id: 'col-tax', header: 'Tax Amount', key: 'taxAmount', width: 8 },
    { id: 'col-total', header: 'Total Amount', key: 'totalAmount', width: 9 },
  ] as any;
}

/** Style presets used across templates. */
export const styles = {
  /** Document title */
  title: { fontSize: 21, fontWeight: '700', textAlign: 'center' as const, marginBottom: 2 },
  /** Section heading */
  sectionHeading: { fontSize: 12, fontWeight: '700', textAlign: 'left' as const, color: '#64748b', marginTop: 14, marginBottom: 8 },
  /** Company name */
  companyName: { fontSize: 15, fontWeight: '700', textAlign: 'left' as const, marginBottom: 1 },
  /** Company address / meta line */
  companyMeta: { fontSize: 8.5, color: '#64748b', marginBottom: 2 },
  /** Label text */
  label: { fontSize: 9, fontWeight: '600', color: '#64748b', marginBottom: 1 },
  /** Value text */
  value: { fontSize: 10, marginBottom: 3 },
  /** Table header */
  table: { fontSize: 9 },
  /** Totals label */
  totalsLabel: { fontSize: 10, fontWeight: '600', color: '#64748b', marginBottom: 1 },
  /** Totals value */
  totalsValue: { fontSize: 10, marginBottom: 2 },
  /** Grand total */
  grandTotal: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  /** Footer small text */
  footerSmall: { fontSize: 8, color: '#64748b', marginBottom: 2 },
  /** Signatory */
  signatory: { fontSize: 9.5, fontWeight: '600', marginBottom: 1 },
};
