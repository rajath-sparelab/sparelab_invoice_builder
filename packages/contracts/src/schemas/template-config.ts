import { z } from 'zod';
import { jsonValueSchema } from './document-data';

export const TemplateDocumentTypeSchema = z.enum([
  'INVOICE',
  'PROFORMA_INVOICE',
  'QUOTATION',
  'PURCHASE_ORDER',
  'DELIVERY_CHALLAN',
  'OTHER',
]);

export type TemplateDocumentType = z.infer<typeof TemplateDocumentTypeSchema>;

export const TemplateStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export type TemplateStatus = z.infer<typeof TemplateStatusSchema>;

// A dynamic field binding references document data, e.g. "{{invoiceNumber}}".
export const BindingSchema = z
  .string()
  .regex(/^{{\s*[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*\s*}}$/, {
    message: 'Binding must be in the format {{fieldName}}',
  });
export type Binding = z.infer<typeof BindingSchema>;

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/, 'Invalid id');
const dataPathSchema = z
  .string()
  .regex(/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/, 'Invalid data path');
const unsafeTextPattern = /<\s*\/?\s*[a-z][^>]*>|javascript:|expression\s*\(|on[a-z]+\s*=/i;
const safeTextSchema = z
  .string()
  .max(5000)
  .refine((value) => !unsafeTextPattern.test(value), {
    message: 'HTML, JavaScript and executable expressions are not allowed',
  });

const stylePropertySchema = z.enum([
  'backgroundColor',
  'color',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'textAlign',
  'textDecoration',
  'lineHeight',
  'letterSpacing',
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'border',
  'borderTop',
  'borderRight',
  'borderBottom',
  'borderLeft',
  'borderColor',
  'borderWidth',
  'borderStyle',
  'borderRadius',
  'width',
  'height',
  'maxWidth',
  'minWidth',
  'minHeight',
  'display',
  'flexDirection',
  'justifyContent',
  'alignItems',
  'gap',
  'opacity',
  'pageBreakBefore',
  'pageBreakAfter',
  'position',
  'x',
  'y',
  'top',
  'left',
  'right',
  'bottom',
  'zIndex',
  'verticalAlign',
  'whiteSpace',
  'overflow',
  'wordBreak',
]);

const safeStyleValueSchema = z.union([
  z.number().finite(),
  z.boolean(),
  z.string().max(200).refine(
    (value) => !/[<>]|javascript:|expression\s*\(|url\s*\(/i.test(value),
    { message: 'Unsafe style value' },
  ),
]);

export const BlockStyleSchema = z
  .record(z.string(), safeStyleValueSchema)
  .refine(
    (style) =>
      Object.keys(style).every((key) => stylePropertySchema.safeParse(key).success),
    { message: 'Unsupported style property' },
  )
  .optional();
export type BlockStyle = z.infer<typeof BlockStyleSchema>;

export const VisibilityConditionSchema = z
  .object({
    field: dataPathSchema,
    operator: z.enum([
      'eq',
      'ne',
      'gt',
      'gte',
      'lt',
      'lte',
      'in',
      'notIn',
      'exists',
      'notExists',
    ]),
    value: jsonValueSchema.optional(),
  })
  .superRefine((condition, ctx) => {
    const valueRequired = !['exists', 'notExists'].includes(condition.operator);
    if (valueRequired && condition.value === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'A comparison value is required for this operator',
      });
    }
    if (
      ['in', 'notIn'].includes(condition.operator) &&
      !Array.isArray(condition.value)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'This operator requires an array value',
      });
    }
  });
export type VisibilityCondition = z.infer<typeof VisibilityConditionSchema>;

export const BaseBlockSchema = z.object({
  id: idSchema,
  type: z.string().min(1, 'Block type is required'),
  visible: z.boolean().optional(),
  visibleWhen: VisibilityConditionSchema.optional(),
  style: BlockStyleSchema,
});
export type BaseBlock = z.infer<typeof BaseBlockSchema>;

export const TextBlockSchema = BaseBlockSchema.extend({
  type: z.literal('text'),
  content: safeTextSchema,
  binding: BindingSchema.optional(),
});
export type TextBlock = z.infer<typeof TextBlockSchema>;

export const ImageBlockSchema = BaseBlockSchema.extend({
  type: z.literal('image'),
  // Image source must be a URL or a data binding. Arbitrary HTML is not allowed.
  src: z
    .string()
    .refine(
      (value) => /^https?:\/\/[^\s<>]+$/.test(value) || BindingSchema.safeParse(value).success,
      { message: 'Image src must be a URL or a {{binding}}' },
    ),
  alt: safeTextSchema.optional(),
  width: z.number().positive().finite().optional(),
  height: z.number().positive().finite().optional(),
});
export type ImageBlock = z.infer<typeof ImageBlockSchema>;

export const TableColumnSchema = z.object({
  id: idSchema,
  header: safeTextSchema,
  key: dataPathSchema,
  width: z.union([z.number().positive().finite(), z.string().max(20)]).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  headerAlign: z.enum(['left', 'center', 'right']).optional(),
  format: z.enum(['text', 'number', 'money', 'percent']).optional(),
});
export type TableColumn = z.infer<typeof TableColumnSchema>;

export const TableHeaderCellSchema = z.object({
  id: idSchema.optional(),
  label: safeTextSchema.optional(),
  colSpan: z.number().int().min(1).max(20).optional(),
  rowSpan: z.number().int().min(1).max(10).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  style: BlockStyleSchema,
});
export type TableHeaderCell = z.infer<typeof TableHeaderCellSchema>;

export const TableHeaderRowSchema = z.object({
  id: idSchema.optional(),
  height: z.number().positive().finite().optional(),
  cells: z.array(TableHeaderCellSchema).min(1),
});
export type TableHeaderRow = z.infer<typeof TableHeaderRowSchema>;

export const TableSummaryCellSchema = z.object({
  id: idSchema.optional(),
  value: safeTextSchema.optional(),
  binding: BindingSchema.optional(),
  colSpan: z.number().int().min(1).max(20).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  style: BlockStyleSchema,
});
export type TableSummaryCell = z.infer<typeof TableSummaryCellSchema>;

export const TableSummaryRowSchema = z.object({
  id: idSchema.optional(),
  height: z.number().positive().finite().optional(),
  cells: z.array(TableSummaryCellSchema).min(1),
});
export type TableSummaryRow = z.infer<typeof TableSummaryRowSchema>;

export const TableBlockSchema = BaseBlockSchema.extend({
  type: z.literal('table'),
  columns: z.array(TableColumnSchema).min(1, 'A table must have at least one column'),
  rows: z.array(z.array(safeTextSchema)).default([]),
  repeat: BindingSchema.optional(),
  headerRows: z.array(TableHeaderRowSchema).optional(),
  summaryRows: z.array(TableSummaryRowSchema).optional(),
  emptyStateText: safeTextSchema.optional(),
  showHeader: z.boolean().optional(),
  rowHeight: z.number().positive().finite().optional(),
});
export type TableBlock = z.infer<typeof TableBlockSchema>;

export const DividerBlockSchema = BaseBlockSchema.extend({
  type: z.literal('divider'),
});
export type DividerBlock = z.infer<typeof DividerBlockSchema>;

export const SpacerBlockSchema = BaseBlockSchema.extend({
  type: z.literal('spacer'),
  height: z.number().positive().finite().optional(),
});
export type SpacerBlock = z.infer<typeof SpacerBlockSchema>;

export const ContainerBlockSchema: z.ZodType<any> = BaseBlockSchema.extend({
  type: z.literal('container'),
  layout: z.enum(['stack', 'row', 'columns']).default('stack'),
  columns: z.number().int().min(1).max(4).optional(),
  columnWidths: z.array(z.number().positive().finite()).max(4).optional(),
  gap: z.number().nonnegative().finite().optional(),
  children: z.lazy(() => z.array(BlockSchema).min(1)),
});

export const BlockSchema: z.ZodType<any> = z.lazy(() =>
  z.union([
    TextBlockSchema,
    ImageBlockSchema,
    TableBlockSchema,
    DividerBlockSchema,
    SpacerBlockSchema,
    ContainerBlockSchema,
  ]),
);
export type Block =
  | TextBlock
  | ImageBlock
  | TableBlock
  | DividerBlock
  | SpacerBlock
  | { id:string; type:'container'; visible?:boolean; visibleWhen?:VisibilityCondition; style?:BlockStyle; layout?:'stack'|'row'|'columns'; columns?:number; columnWidths?:number[]; gap?:number; children: Block[] };

export const SectionSchema = z.object({
  id: idSchema,
  name: safeTextSchema.optional(),
  visible: z.boolean().optional(),
  visibleWhen: VisibilityConditionSchema.optional(),
  blocks: z.array(BlockSchema),
  style: BlockStyleSchema,
});
export type Section = z.infer<typeof SectionSchema>;

export const PageSettingsSchema = z.object({
  size: z.enum(['A4', 'A3', 'A5', 'Letter', 'Legal', 'Custom']).default('A4'),
  orientation: z.enum(['portrait', 'landscape']).default('portrait'),
  width: z.number().positive().finite().optional(),
  height: z.number().positive().finite().optional(),
  unit: z.enum(['pt', 'mm', 'in', 'px']).optional(),
  margins: z
    .object({
      top: z.number().nonnegative().finite().default(20),
      right: z.number().nonnegative().finite().default(20),
      bottom: z.number().nonnegative().finite().default(20),
      left: z.number().nonnegative().finite().default(20),
    })
    .default({ top: 20, right: 20, bottom: 20, left: 20 }),
});
export type PageSettings = z.infer<typeof PageSettingsSchema>;

export const HeaderFooterSchema = z.object({
  blocks: z.array(BlockSchema),
  style: BlockStyleSchema,
});
export type HeaderFooter = z.infer<typeof HeaderFooterSchema>;

const fieldKeySchema = z
  .string()
  .regex(/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/, 'Invalid field key')
  .refine((value) => !['__proto__', 'constructor', 'prototype'].includes(value), {
    message: 'Unsafe field key',
  });

export const TemplateFieldSchema = z.object({
  id: idSchema,
  label: z.string().min(1).max(200),
  key: fieldKeySchema,
  type: z.enum(['text', 'multiline', 'number', 'currency', 'date', 'boolean', 'dropdown', 'image']),
  required: z.boolean().optional(),
  placeholder: safeTextSchema.optional(),
  description: safeTextSchema.optional(),
  defaultValue: jsonValueSchema.optional(),
  options: z.array(z.object({ label: z.string().min(1).max(200), value: z.string().min(1).max(200) })).optional(),
});
export type TemplateField = z.infer<typeof TemplateFieldSchema>;

/**
 * Template configuration JSON schema (version 1).
 *
 * Represents the layout of a document template. Kept separate from generated
 * document data. No executable JavaScript or arbitrary HTML is permitted.
 */
export const TemplateConfigurationSchema = z.object({
  schemaVersion: z.string().default('1.0.0'),
  page: PageSettingsSchema.optional(),
  sections: z.array(SectionSchema).min(1, 'A template must have at least one section'),
  header: HeaderFooterSchema.optional(),
  footer: HeaderFooterSchema.optional(),
  // Optional user-defined field metadata used to render a data-entry form.
  // Field values are stored in GeneratedDocument.data, not in the template.
  fields: z.array(TemplateFieldSchema).optional(),
  sampleData: z.record(z.string(), jsonValueSchema).optional(),
});
export type TemplateConfiguration = z.infer<typeof TemplateConfigurationSchema>;

/**
 * Validates a template configuration object and returns the parsed result.
 * Throws a ZodError when the configuration is invalid.
 */
export function validateTemplateConfiguration(
  value: unknown,
): TemplateConfiguration {
  return TemplateConfigurationSchema.parse(value);
}

export const templateConfigurationSchema = TemplateConfigurationSchema;
