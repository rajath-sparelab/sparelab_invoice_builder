'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { apiService } from '@/services/api';
import { validateTemplateConfiguration, determineGstTreatment, type TemplateConfiguration } from '@sparelab/contracts';
import { BlockLibrary } from '@/components/editor/BlockLibrary';
import { DocumentCanvas } from '@/components/editor/DocumentCanvas';
import { PropertiesEditor, PageSettingsSection } from '@/components/editor/PropertiesEditor';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { LivePreview } from '@/components/renderer/LivePreview';
import { mapPrecisionLineItem, normalizePrecisionItemInput } from '@sparelab/contracts';
import { FieldManager } from '@/components/editor/FieldManager';
import { DocumentDataForm } from '@/components/editor/DocumentDataForm';
import { HeaderFooterEditor } from '@/components/editor/HeaderFooterEditor';
import { LogoUpload } from '@/components/editor/LogoUpload';
import { ItemsTableEditor, normalizeItemRow, createEmptyItemRow, DEFAULT_ITEM_COLUMNS } from '@/components/editor/ItemsTableEditor';
import type { TemplateField } from '@sparelab/contracts';

interface EditorBlock {
  id: string;
  type: 'text' | 'image' | 'table' | 'divider' | 'spacer' | 'container';
  content?: string;
  binding?: string;
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  columns?: Array<{ id: string; header: string; key: string }>;
  rows?: string[][];
  repeat?: string;
  style?: Record<string, string | number | boolean>;
  visible?: boolean;
  layout?: 'stack'|'row'|'columns';
  columnWidths?: number[];
  gap?: number;
  children?: EditorBlock[];
}

interface EditorSection {
  id: string;
  name: string;
  blocks: EditorBlock[];
  style?: Record<string, string | number | boolean>;
  visible?: boolean;
}

const NEW_BLOCK_ID_PREFIX = 'block-';
const NEW_SECTION_ID_PREFIX = 'section-';

const EMPTY_DOCUMENT_DATA: Record<string, unknown> = {
  seller: {}, customer: {}, document: {}, items: [], totals: {}, bank: {}, terms: {}, declaration: {}, signatory: {},
};

function generateId(prefix: string): string {
  return `${prefix}${crypto.randomUUID()}`;
}

function createBlock(type: EditorBlock['type']): EditorBlock {
  const base = {
    id: generateId(NEW_BLOCK_ID_PREFIX),
    type,
    visible: true,
    style: {} as Record<string, string | number | boolean>,
  };

  switch (type) {
    case 'text':
      return { ...base, content: '', binding: undefined };
    case 'image':
      return { ...base, src: undefined, alt: undefined, width: undefined, height: undefined };
    case 'table':
      return {
        ...base,
        columns: [{ id: 'col-1', header: 'Column 1', key: 'column1' }],
        rows: [['']],
        repeat: undefined,
      };
    case 'container':
      return { ...base, layout: 'columns', columns: 2, columnWidths: [1,1], gap: 8, children: [] } as any;
    case 'divider':
    case 'spacer':
      return base;
  }
}

function createSection(): EditorSection {
  return {
    id: generateId(NEW_SECTION_ID_PREFIX),
    name: 'Section',
    blocks: [],
    style: {},
    visible: true,
  };
}

function cloneConfiguration(config: TemplateConfiguration): TemplateConfiguration {
  return JSON.parse(JSON.stringify(config));
}

function findBlock(
  sections: EditorSection[],
  blockId: string,
): { section: EditorSection; block: EditorBlock; sectionIndex: number; blockIndex: number } | null {
  for (let s = 0; s < sections.length; s++) {
    const section = sections[s];
    const bi = section.blocks.findIndex((b) => b.id === blockId);
    if (bi >= 0) {
      return { section, block: section.blocks[bi], sectionIndex: s, blockIndex: bi };
    }
  }
  return null;
}

export default function TemplateEditorPage() {
  const params = useParams<{ id: string }>();
  const templateId = params.id;
  const router = useRouter();

  const [configuration, setConfiguration] = useState<TemplateConfiguration | null>(null);
  const [templateName, setTemplateName] = useState('document');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<TemplateConfiguration[]>([]);
  const [redoStack, setRedoStack] = useState<TemplateConfiguration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageSettingsOpen, setPageSettingsOpen] = useState(false);

  const [documentData, setDocumentData] = useState<any>(EMPTY_DOCUMENT_DATA);
  const [dataMode, setDataMode] = useState<'sample'|'custom'>('sample');
  const [rightTab, setRightTab] = useState<'props'|'fields'|'data'>('props');
  const [mode, setMode] = useState<'fill'|'design'|'preview'>('fill');
  const [calcState, setCalcState] = useState<'idle'|'calculating'|'error'>('idle');
  const [calcError, setCalcError] = useState<string | null>(null);
  const [templateVersionId, setTemplateVersionId] = useState<string | null>(null);
  const calcSeq = useRef(0);

  const sections = useMemo(
    () => (configuration?.sections ?? []).map((s) => ({
      id: s.id,
      name: s.name ?? 'Section',
      blocks: s.blocks as EditorBlock[],
      style: s.style,
      visible: s.visible,
    })) as EditorSection[],
    [configuration],
  );

  const blocksById = useMemo(() => {
    const map: Record<string, EditorBlock> = {};
    for (const section of sections) {
      for (const block of section.blocks) {
        map[block.id] = block;
      }
    }
    return map;
  }, [sections]);

  const sectionMap = useMemo(() => {
    const map: Record<string, EditorSection> = {};
    for (const section of sections) {
      map[section.id] = section;
    }
    return map;
  }, [sections]);

  const page = useMemo(
    () => ({
      size: configuration?.page?.size ?? 'A4',
      orientation: configuration?.page?.orientation ?? 'portrait',
      margins: configuration?.page?.margins ?? { top: 20, right: 20, bottom: 20, left: 20 },
    }),
    [configuration],
  );

  const customFields = useMemo(() => (((configuration as any)?.fields ?? []) as TemplateField[]), [configuration]);
  const itemColumns = useMemo(() => {
    const blocks: any[] = (configuration?.sections || []).flatMap((sec: any) => Array.isArray(sec?.blocks) ? sec.blocks : []);
    const table = blocks.find((b: any) => b?.type === 'table' && (b?.dataSource === 'items' || /items/i.test(String(b?.dataSource||''))));
    const cols = Array.isArray(table?.columns) ? table.columns : [];
    if (!cols.length) return DEFAULT_ITEM_COLUMNS;
    return cols.map((c: any) => {
      const key = String(c.key || '');
      const type = ['quantity','rate','discount','gstPercent','unitPrice','gstRate','discountAmount','taxableAmount','taxAmount','totalAmount','amount'].includes(key) ? 'number' : 'text';
      return { key, label: String(c.label || key || 'Column'), type: (type as 'number'|'text') };
    }).filter((c: any) => c.key && !['slNo'].includes(c.key));
  }, [configuration]);
  const bindingOptions = useMemo(() => {
    const base = [
      { label: 'Document number', value: '{{documentNumber}}', category: 'Document' },
      { label: 'Document date', value: '{{documentDate}}', category: 'Document' },
      { label: 'Title', value: '{{title}}', category: 'Document' },
      { label: 'Seller name', value: '{{seller.name}}', category: 'Company' },
      { label: 'Seller address', value: '{{seller.address}}', category: 'Company' },
      { label: 'Seller GSTIN', value: '{{seller.gstin}}', category: 'Company' },
      { label: 'Customer name', value: '{{customer.name}}', category: 'Customer' },
      { label: 'Customer address', value: '{{customer.address}}', category: 'Customer' },
      { label: 'Customer GSTIN', value: '{{customer.gstin}}', category: 'Customer' },
      { label: 'Items (repeat)', value: '{{items}}', category: 'Line items' },
      { label: 'Item name', value: '{{item}}', category: 'Line items' },
      { label: 'Quantity', value: '{{quantity}}', category: 'Line items' },
      { label: 'Unit price', value: '{{unitPrice}}', category: 'Line items' },
      { label: 'Taxable amount', value: '{{taxableAmount}}', category: 'Line items' },
      { label: 'Total amount', value: '{{totalAmount}}', category: 'Line items' },
      { label: 'Subtotal', value: '{{subtotal}}', category: 'Financial' },
      { label: 'Tax', value: '{{tax}}', category: 'Financial' },
      { label: 'Grand total', value: '{{total}}', category: 'Financial' },
      { label: 'Amount in words', value: '{{amountInWords}}', category: 'Financial' },
    ];
    const custom = customFields.map((f) => ({ label: f.label, value: `{{${f.key}}}`, category: 'Custom fields' }));
    return [...base, ...custom];
  }, [customFields]);



  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;

  const pushSnapshot = useCallback((config: TemplateConfiguration) => {
    setUndoStack((prev) => [...prev.slice(-49), config]);
    setRedoStack([]);
  }, []);

  const selectItem = useCallback((blockId: string | null, sectionId: string | null) => {
    setSelectedBlockId(blockId);
    setSelectedSectionId(sectionId);
    setPageSettingsOpen(false);
  }, []);

  const loadTemplate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiService.getTemplate(templateId);
      const template = response.data;
      setTemplateName(template.name);
      setTemplateVersionId((template as any).currentVersionId ?? null);
      const latest = template.currentVersion;
      let config: TemplateConfiguration;

      if (latest?.configuration) {
        config = validateTemplateConfiguration(latest.configuration as unknown);
      } else {
        config = validateTemplateConfiguration({
          schemaVersion: '1.0.0',
          page: { size: 'A4', orientation: 'portrait', margins: { top: 20, right: 20, bottom: 20, left: 20 } },
          sections: [{ id: generateId(NEW_SECTION_ID_PREFIX), name: 'Section', blocks: [], style: {}, visible: true }],
        });
      }

      setConfiguration(config);
      pushSnapshot(config);
      const cfgAny = config as any;
      const base = (cfgAny.sampleData && typeof cfgAny.sampleData === 'object')
        ? JSON.parse(JSON.stringify(cfgAny.sampleData))
        : JSON.parse(JSON.stringify(EMPTY_DOCUMENT_DATA));
      // Backfill required GST fields for older saved drafts/sample payloads.
      const merged: any = { ...(base as any) };
      merged.seller = { ...(merged.seller || {}) };
      merged.customer = { ...(merged.customer || {}) };
      merged.document = { ...(merged.document || {}) };
      if (!merged.document.placeOfSupplyStateCode && merged.customer?.stateCode) merged.document.placeOfSupplyStateCode = merged.customer.stateCode;
      // Map precision/reference sample fields (company.*, customer.billTo) to the
      // financial engine's required seller.address / buyer.address / billing /
      // shipping addresses. Never overwrite values already present.
      if (!merged.seller.address && merged.company?.address) merged.seller.address = merged.company.address;
      if (!merged.customer.address && merged.customer?.billTo) merged.customer.address = merged.customer.billTo;
      if (!merged.customer.billingAddress && merged.customer?.billTo) merged.customer.billingAddress = merged.customer.billTo;
      if (!merged.customer.shippingAddress && merged.customer?.billTo) merged.customer.shippingAddress = merged.customer.billTo;
      if (!merged.seller.state && merged.company?.address) {
        const m = String(merged.company.address).match(/([A-Za-z ]+)\s+(\d{6})/);
        if (m) merged.seller.state = merged.seller.state || 'Karnataka';
      }
      if (!merged.seller.stateCode && merged.company?.gstin) merged.seller.stateCode = String(merged.company.gstin).slice(0,2) || merged.seller.stateCode;
      if (!merged.customer.stateCode && merged.customer?.gstin) merged.customer.stateCode = String(merged.customer.gstin).slice(0,2) || merged.customer.stateCode;
      setDocumentData(merged);
      setDataMode('sample');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load template.');
    } finally {
      setLoading(false);
    }
  }, [templateId, generateId, pushSnapshot]);

  useEffect(() => {
    if (templateId) {
      loadTemplate();
    }
  }, [templateId, loadTemplate]);

  // ---- Authoritative financial recalculation for table rows ----
  useEffect(() => {
    if (!templateVersionId) return;
    const items = Array.isArray((documentData as any)?.items) ? (documentData as any).items : [];
    // only attempt when items look like financial rows
    if (items.length === 0) return;
    const seq = ++calcSeq.current;
    setCalcState('calculating');
    setCalcError(null);
    const t = setTimeout(async () => {
      try {
        const allowedGst = new Set([0,5,12,18,28]);
        const invalidGstRows: number[] = [];
        const payloadItems = items.map((r: any, i: number) => {
          const normalized = normalizePrecisionItemInput(r);
          // normalized.gstRate already combines CGST+SGST+IGST (e.g. 9+9=18 for intra-state)
          const gstRaw = Number.isFinite(normalized.gstRate) ? normalized.gstRate : 0;
          if (!allowedGst.has(gstRaw)) invalidGstRows.push(i+1);
          return {
            itemId: String(r._id || r.itemId || `item-${i+1}`),
            partNumber: String(r.partNumber ?? r.sku ?? r.code ?? '').trim() || `ITEM-${i+1}`,
            description: String(r.description ?? r.name ?? '').trim() || `Item ${i+1}`,
            hsnSac: String(r.hsnSac ?? r.hsn ?? '').trim() || '0000',
            quantity: normalized.quantity,
            unit: String(r.unit ?? 'Nos').trim() || 'Nos',
            unitPrice: normalized.unitPrice,
            discountType: normalized.discountType,
            discountValue: normalized.discountValue,
            gstRate: normalized.gstRate,
            pricingBasis: (r.pricingBasis === 'TAX_INCLUSIVE' ? 'TAX_INCLUSIVE' : 'TAX_EXCLUSIVE'),
            taxTreatment: r.taxTreatment || 'STANDARD',
            reverseCharge: Boolean(r.reverseCharge),
          };
        });
        if (invalidGstRows.length > 0) {
          if (seq !== calcSeq.current) return;
          setCalcState('error');
          setCalcError(`Unsupported GST rate in row(s) ${invalidGstRows.join(', ')}. Allowed: 0, 5, 12, 18, 28.`);
          return;
        }
        const issueDate = String(documentData?.document?.date || documentData?.issueDate || new Date().toISOString().slice(0,10));
        const supplierState = String(documentData?.seller?.state || '').trim();
        const supplierStateCode = String(documentData?.seller?.stateCode || '').trim();
        const buyerState = String(documentData?.customer?.state || '').trim();
        const buyerStateCode = String(documentData?.customer?.stateCode || '').trim();
        const pos = (() => {
          const raw = String(documentData?.document?.placeOfSupply || '');
          const m = raw.match(/^(.*?)(?:\s*[\(-]?\s*(\d{2})\s*\)?)?$/);
          return {
            state: String((m?.[1] || raw || buyerState || '')).trim(),
            stateCode: String(documentData?.document?.placeOfSupplyStateCode || m?.[2] || buyerStateCode || '').trim(),
          };
        })();
        if (!supplierState || !supplierStateCode || !pos.state || !pos.stateCode) {
          if (seq !== calcSeq.current) return;
          setCalcState('error');
          setCalcError('Supplier state/code and place-of-supply state/code are required for GST calculation.');
          return;
        }
        const req = {
          templateVersionId,
          documentType: 'TAX_INVOICE',
          data: {
            documentType: 'TAX_INVOICE',
            currency: 'INR',
            issueDate,
            dueDate: String(documentData?.document?.dueDate || '') || undefined,
            financialYear: String(documentData?.document?.financialYear || '26-27'),
            supplier: {
              name: String(documentData?.seller?.name || ''),
              address: String(documentData?.seller?.address || ''),
              gstin: String(documentData?.seller?.gstin || '') || undefined,
              state: supplierState,
              stateCode: supplierStateCode,
            },
            buyer: {
              name: String(documentData?.customer?.name || documentData?.buyer?.name || ''),
              address: String(documentData?.customer?.billingAddress || documentData?.customer?.address || ''),
              gstin: String(documentData?.customer?.gstin || documentData?.buyer?.gstin || '') || undefined,
              state: buyerState || pos.state,
              stateCode: buyerStateCode || pos.stateCode,
            },
            billingAddress: String(documentData?.customer?.billingAddress || documentData?.customer?.address || ''),
            shippingAddress: String(documentData?.customer?.shippingAddress || documentData?.customer?.billingAddress || ''),
            placeOfSupply: pos,
            items: payloadItems,
            additionalCharges: [],
            roundingAdjustment: 0,
          },
        };
        const res: any = await apiService.calculateDocument(req as any);
        if (seq !== calcSeq.current) return;
        const out = res?.data;
        if (!out?.items) { setCalcState('idle'); return; }
        const determination = determineGstTreatment({
          supplierState: String(documentData?.seller?.state || ''),
          supplierStateCode: String(documentData?.seller?.stateCode || ''),
          placeOfSupply: pos.state,
          placeOfSupplyStateCode: pos.stateCode,
        });
        setDocumentData((prev: any) => {
          const prevItems = Array.isArray(prev?.items) ? prev.items : [];
          let changed = false;
          const merged = prevItems.map((r: any, i: number) => {
            const c = out.items[i];
            if (!c) return r;
            const mapped = mapPrecisionLineItem({
              quantity: c.quantity,
              unitPrice: c.unitPrice,
              discountAmount: c.discountAmount,
              discountType: c.discountType,
              discountValue: c.discountValue,
              gstRate: c.gstRate,
              taxableAmount: c.taxableAmount,
              cgst: c.cgst,
              sgst: c.sgst,
              igst: c.igst,
              lineTotal: c.lineTotal,
              gstTreatment: determination.treatment,
            });
            const next = { ...r,
              quantity: c.quantity ?? r.quantity,
              rate: c.unitPrice ?? r.rate,
              unitPrice: c.unitPrice ?? r.unitPrice,
              discount: c.discountValue ?? r.discount,
              discountType: c.discountType ?? r.discountType,
              discountPerQty: mapped.discountPerQty,
              unitPriceAfterDiscount: mapped.unitPriceAfterDiscount,
              gstPercent: (c.gstRate ?? r.gstPercent) !== undefined && (c.gstRate ?? r.gstPercent) !== '' ? `${c.gstRate ?? String(r.gstPercent).replace('%','')}`.replace(/%?$/,'%') : r.gstPercent,
              gstRate: c.gstRate ?? r.gstRate,
              taxableAmount: c.taxableAmount?.toFixed ? c.taxableAmount.toFixed(2) : String(c.taxableAmount ?? ''),
              netTaxableAmount: mapped.netTaxableAmount,
              cgstPercent: mapped.cgstPercent,
              cgstAmount: mapped.cgstAmount,
              sgstPercent: mapped.sgstPercent,
              sgstAmount: mapped.sgstAmount,
              igstPercent: mapped.igstPercent,
              igstAmount: mapped.igstAmount,
              totalAmount: mapped.totalAmount,
              taxAmount: c.taxAmount?.toFixed ? c.taxAmount.toFixed(2) : String(c.taxAmount ?? ''),
            };
            if (JSON.stringify(next) !== JSON.stringify(r)) changed = true;
            return next;
          });
          const mergedItems = merged as Array<{ cgstAmount?: any; sgstAmount?: any; igstAmount?: any; netTaxableAmount?: any; taxableAmount?: any }>;
          const mergedTotals: { cgst: number; sgst: number; igst: number; taxable: number; totalTax: number; total: number } = {
            cgst: mergedItems.reduce((acc, it) => acc + Number(String(it.cgstAmount ?? 0).replace(/,/g, '')), 0),
            sgst: mergedItems.reduce((acc, it) => acc + Number(String(it.sgstAmount ?? 0).replace(/,/g, '')), 0),
            igst: mergedItems.reduce((acc, it) => acc + Number(String(it.igstAmount ?? 0).replace(/,/g, '')), 0),
            taxable: mergedItems.reduce((acc, it) => acc + Number(String(it.netTaxableAmount ?? it.taxableAmount ?? 0).replace(/,/g, '')), 0),
            totalTax: 0,
            total: 0,
          };
          mergedTotals.totalTax = mergedTotals.cgst + mergedTotals.sgst + mergedTotals.igst;
          mergedTotals.total = mergedTotals.taxable + mergedTotals.totalTax;
          const totals = {
            ...(prev?.totals || {}),
            subtotal: out.grossSubtotal,
            grossSubtotal: out.grossSubtotal,
            discount: out.totalDiscount,
            totalDiscount: out.totalDiscount,
            totalDiscountGiven: out.totalDiscount,
            taxableValue: mergedTotals.taxable,
            totalTaxableAmount: mergedTotals.taxable,
            netTaxableAmount: mergedTotals.taxable,
            cgst: mergedTotals.cgst,
            sgst: mergedTotals.sgst,
            igst: mergedTotals.igst,
            cgstAmount: mergedTotals.cgst,
            sgstAmount: mergedTotals.sgst,
            igstAmount: mergedTotals.igst,
            totalTax: mergedTotals.totalTax,
            taxTotal: mergedTotals.totalTax,
            total: mergedTotals.total,
            grandTotal: mergedTotals.total,
            roundedOffTotal: Math.round(mergedTotals.total),
            amountInWords: out.amountInWords,
          };
          const rootAliases = {
            subtotal: out.grossSubtotal,
            grossSubtotal: out.grossSubtotal,
            discount: out.totalDiscount,
            totalDiscount: out.totalDiscount,
            totalDiscountGiven: out.totalDiscount,
            taxableValue: mergedTotals.taxable,
            totalTaxableAmount: mergedTotals.taxable,
            netTaxableAmount: mergedTotals.taxable,
            cgst: mergedTotals.cgst,
            sgst: mergedTotals.sgst,
            igst: mergedTotals.igst,
            cgstAmount: mergedTotals.cgst,
            sgstAmount: mergedTotals.sgst,
            igstAmount: mergedTotals.igst,
            totalTax: mergedTotals.totalTax,
            taxTotal: mergedTotals.totalTax,
            total: mergedTotals.total,
            grandTotal: mergedTotals.total,
            roundedOffTotal: Math.round(mergedTotals.total),
            amountInWords: out.amountInWords,
          };
          const totalsChanged = JSON.stringify(totals) !== JSON.stringify(prev?.totals || {});
          const rootChanged = Object.entries(rootAliases).some(([k,v]) => (prev as any)?.[k] !== v);
          if (!changed && !totalsChanged && !rootChanged) return prev;
          return { ...prev, ...rootAliases, items: merged, totals };
        });
        setCalcState('idle');
      } catch (e: any) {
        if (seq !== calcSeq.current) return;
        setCalcState('error');
        setCalcError(e?.message || 'Calculation failed');
      }
    }, 450);
    return () => clearTimeout(t);
  }, [documentData, templateId, templateVersionId]);

  // ---- Configuration mutations ----

  const setConfigurationWithSnapshot = useCallback(
    (next: TemplateConfiguration | ((_prev: TemplateConfiguration) => TemplateConfiguration)) => {
      setConfiguration((_prev) => {
        const current = _prev as TemplateConfiguration;
        const resolved =
          typeof next === 'function'
            ? (next as (_prev: TemplateConfiguration) => TemplateConfiguration)(current)
            : next;
        pushSnapshot(resolved);
        return resolved;
      });
    },
    [pushSnapshot],
  );

  const addBlockToSection = useCallback(
    (sectionId: string, blockType: EditorBlock['type']) => {
      const block = createBlock(blockType);
      setConfigurationWithSnapshot((prev) => {
        const next = cloneConfiguration(prev);
        const section = next.sections.find((s) => s.id === sectionId);
        if (section) {
          section.blocks.push(block as any);
        }
        return next;
      });
      selectItem(block.id, sectionId);
    },
    [setConfigurationWithSnapshot, selectItem],
  );

  const deleteBlockFromSection = useCallback(
    (sectionId: string, blockId: string) => {
      setConfigurationWithSnapshot((prev) => {
        const next = cloneConfiguration(prev);
        const section = next.sections.find((s) => s.id === sectionId);
        if (section) {
          section.blocks = section.blocks.filter((b) => b.id !== blockId);
        }
        return next;
      });
      selectItem(null, null);
    },
    [setConfigurationWithSnapshot, selectItem],
  );

  const duplicateBlockInSection = useCallback(
    (sectionId: string, blockId: string) => {
      const found = findBlock(sections, blockId);
      if (!found) return;
      const copy = { ...found.block, id: generateId(NEW_BLOCK_ID_PREFIX) };
      setConfigurationWithSnapshot((prev) => {
        const next = cloneConfiguration(prev);
        const section = next.sections.find((s) => s.id === sectionId);
        if (section) {
          const idx = section.blocks.findIndex((b) => b.id === blockId);
          if (idx >= 0) {
            section.blocks.splice(idx + 1, 0, copy as any);
          }
        }
        return next;
      });
      selectItem(copy.id, sectionId);
    },
    [sections, findBlock, setConfigurationWithSnapshot, generateId, selectItem],
  );

  const updateBlockProperties = useCallback(
    (blockId: string, updates: Partial<EditorBlock>) => {
      setConfigurationWithSnapshot((prev) => {
        const next = cloneConfiguration(prev);
        const found = findBlock(
          next.sections as unknown as EditorSection[],
          blockId,
        );
        if (found) {
          Object.assign(found.block, updates);
        }
        return next;
      });
    },
    [setConfigurationWithSnapshot],
  );

  const addSection = useCallback(() => {
    const section = createSection();
    setConfigurationWithSnapshot((prev) => {
      const next = cloneConfiguration(prev);
      next.sections.push(section as any);
      return next;
    });
    selectItem(null, section.id);
  }, [setConfigurationWithSnapshot, selectItem]);

  const updateSectionName = useCallback((sectionId: string, name: string) => {
    setConfigurationWithSnapshot((prev)=>{ const next=cloneConfiguration(prev); const sec=next.sections.find(s=>s.id===sectionId); if(sec) (sec as any).name=name; return next; });
  }, [setConfigurationWithSnapshot]);

  const duplicateSection = useCallback((sectionId: string) => {
    setConfigurationWithSnapshot((prev)=>{ const next:any=cloneConfiguration(prev); const idx=next.sections.findIndex((s:any)=>s.id===sectionId); if(idx<0) return next; const copy=JSON.parse(JSON.stringify(next.sections[idx])); copy.id=generateId(NEW_SECTION_ID_PREFIX); copy.name=`${copy.name||'Section'} copy`; copy.blocks=(copy.blocks||[]).map((b:any)=>({...b,id:generateId(NEW_BLOCK_ID_PREFIX)})); next.sections.splice(idx+1,0,copy); return next; });
  }, [setConfigurationWithSnapshot]);

  const moveBlockToSection = useCallback((blockId:string, fromSectionId:string, toSectionId:string) => {
    if(fromSectionId===toSectionId) return;
    setConfigurationWithSnapshot((prev)=>{ const next:any=cloneConfiguration(prev); const from=next.sections.find((s:any)=>s.id===fromSectionId); const to=next.sections.find((s:any)=>s.id===toSectionId); if(!from||!to) return next; const idx=from.blocks.findIndex((b:any)=>b.id===blockId); if(idx<0) return next; const [b]=from.blocks.splice(idx,1); to.blocks.push(b); return next; });
    selectItem(blockId, toSectionId);
  }, [setConfigurationWithSnapshot, selectItem]);

  const updateHeaderFooter = useCallback((part:'header'|'footer', updater:(hf:any)=>any) => {
    setConfigurationWithSnapshot((prev)=>{ const next:any=cloneConfiguration(prev); const cur=next[part] ?? {blocks:[], style:{}}; next[part]=updater(cur); return next; });
  }, [setConfigurationWithSnapshot]);

  const setCustomFields = useCallback((fields: TemplateField[]) => {
    setConfigurationWithSnapshot((prev) => {
      const next: any = cloneConfiguration(prev);
      next.fields = fields;
      return next;
    });
  }, [setConfigurationWithSnapshot]);

  const deleteSectionFromConfig = useCallback((sectionId: string) => {
    setConfigurationWithSnapshot((prev) => {
      const next = cloneConfiguration(prev);
      next.sections = next.sections.filter((s) => s.id !== sectionId);
      if (next.sections.length === 0) {
        next.sections.push({
          id: generateId(NEW_SECTION_ID_PREFIX),
          name: 'Section',
          blocks: [],
          style: {},
          visible: true,
        } as any);
      }
      return next;
    });
    selectItem(null, null);
  }, [setConfigurationWithSnapshot, generateId, selectItem]);

  const updateSectionProperties = useCallback(
    (sectionId: string, updates: Partial<EditorSection>) => {
      setConfigurationWithSnapshot((prev) => {
        const next = cloneConfiguration(prev);
        const section = next.sections.find((s) => s.id === sectionId);
        if (section) {
          Object.assign(section, updates);
        }
        return next;
      });
    },
    [setConfigurationWithSnapshot],
  );

  const updatePageSettings = useCallback((updates: Partial<{ size: string; orientation: string; margins: Record<string, number>; width?: number; height?: number; unit?: string }>) => {
    setConfigurationWithSnapshot((prev) => {
      const next = cloneConfiguration(prev);
      const page = {
        size: 'A4',
        orientation: 'portrait',
        margins: { top: 20, right: 20, bottom: 20, left: 20 },
        ...next.page,
        ...updates,
      } as any;
      if (updates.margins) {
        page.margins = { ...next.page?.margins, ...updates.margins };
      }
      next.page = page;
      return next;
    });
  }, [setConfigurationWithSnapshot]);

  const reorderSections = useCallback((activeId: string, overId: string | null) => {
    setConfigurationWithSnapshot((prev) => {
      const next = cloneConfiguration(prev);
      const activeIndex = next.sections.findIndex((s) => s.id === activeId);
      const overIndex = overId ? next.sections.findIndex((s) => s.id === overId) : next.sections.length - 1;
      if (activeIndex < 0 || overIndex < 0) return next;
      const [moved] = next.sections.splice(activeIndex, 1);
      next.sections.splice(overIndex, 0, moved);
      return next;
    });
  }, [setConfigurationWithSnapshot]);

  const reorderBlocks = useCallback((sectionId: string, activeId: string, overId: string | null) => {
    setConfigurationWithSnapshot((prev) => {
      const next = cloneConfiguration(prev);
      const section = next.sections.find((s) => s.id === sectionId);
      if (!section) return next;
      const activeIndex = section.blocks.findIndex((b) => b.id === activeId);
      const overIndex = overId ? section.blocks.findIndex((b) => b.id === overId) : section.blocks.length - 1;
      if (activeIndex < 0 || overIndex < 0) return next;
      const [moved] = section.blocks.splice(activeIndex, 1);
      section.blocks.splice(overIndex, 0, moved);
      return next;
    });
  }, [setConfigurationWithSnapshot]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const current = cloneConfiguration(configuration!);
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, current]);
    setUndoStack((prev) => prev.slice(0, -1));
    setConfiguration(previous);
  }, [configuration, undoStack]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const current = cloneConfiguration(configuration!);
    const nextState = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev.slice(-49), current]);
    setRedoStack((prev) => prev.slice(0, -1));
    setConfiguration(nextState);
  }, [configuration, redoStack]);

  // ---- Save / publish ----

  const handleSave = useCallback(async () => {
    if (!configuration) return;
    try {
      const configToSave = { ...(configuration as any), sampleData: documentData } as TemplateConfiguration;
      validateTemplateConfiguration(configToSave);
      setSaving(true);
      setSaveError(null);
      setSaveStatus('saving');

      await apiService.createVersion(templateId, {
        configuration: configToSave,
      });

      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (err) {
      setSaveStatus('error');
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save template configuration.',
      );
    } finally {
      setSaving(false);
    }
  }, [configuration, documentData, templateId]);

  const handleDownloadPdf = useCallback(async () => {
    if (!configuration) return;
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      const blob = await apiService.downloadPdf(templateId, {
        data: documentData,
        configuration,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${templateName.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'document'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Failed to generate PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  }, [configuration, templateId, templateName, documentData]);

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start justify-between">
          <div className="flex-1 space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">Template Editor</h1>
            <p className="text-muted-foreground">Loading template configuration…</p>
          </div>
        </div>
        <div className="animate-pulse rounded-lg border bg-card p-6">
          <p className="text-muted-foreground">Loading editor…</p>
        </div>
      </main>
    );
  }

  if (error || !configuration) {
    return (
      <main className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start justify-between">
          <div className="flex-1 space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">Template Editor</h1>
          </div>
          <Button onClick={() => router.back()}>
            Back
          </Button>
        </div>
        <Card>
          <CardContent className="pt-6">
            <p className="text-destructive">{error ?? 'Template configuration not available.'}</p>
            <Button variant="outline" onClick={loadTemplate} className="mt-4">
              Try again
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex h-[calc(100vh-5rem)] min-h-[600px] flex-col">
      {pdfError && (
        <div className="flex flex-wrap items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive">
          <span>{pdfError}</span>
          <Button size="sm" variant="ghost" onClick={() => setPdfError(null)}>
            Dismiss
          </Button>
        </div>
      )}
      <div className="border-b bg-card/85 px-3 py-2 backdrop-blur-xl sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border bg-muted/40 p-1">
              {([['fill','Fill Document'],['design','Design'],['preview','Preview']] as const).map(([k,label])=> (
                <button key={k} type="button" onClick={()=>{setMode(k); setPreviewEnabled(k!=='design');}} className={`px-3 py-1.5 text-xs rounded-md ${mode===k?'bg-primary text-primary-foreground':'text-muted-foreground hover:text-foreground'}`}>{label}</button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">{mode==='fill' ? 'Enter document details. Preview updates live.' : mode==='design' ? 'Customize template structure and appearance.' : 'Inspect final printable document.'}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-transparent bg-muted/60 px-3 py-1.5">
              <span className="text-xs font-medium text-foreground">{saveStatus === 'saving' || saving ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : saveStatus === 'error' ? 'Save failed' : 'Unsaved changes'}</span>
            </div>
            <Button size="sm" variant="outline" onClick={handleDownloadPdf} disabled={downloadingPdf}>{downloadingPdf ? 'Generating…' : 'Download PDF'}</Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save template'}</Button>
          </div>
        </div>
        {saveError && <div className="mt-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{saveError} <button type="button" className="underline ml-2" onClick={handleSave}>Retry</button></div>}
        {pdfError && <div className="mt-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{pdfError}</div>}
      </div>

      <div className="flex-1 overflow-y-auto lg:overflow-hidden">
        <div className="flex h-full flex-col lg:flex-row">
          {mode === 'fill' && (
            <div className="flex-1 overflow-auto p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={()=>{setDataMode('sample'); setDocumentData(((configuration as any).sampleData as any) ?? EMPTY_DOCUMENT_DATA);}}>Load sample data</Button>
                <span className="text-xs text-muted-foreground">Fill real document values below. Changes update the preview instantly.</span>
              </div>
              <div className="grid gap-4 xl:grid-cols-[460px_1fr]">
                <div className="space-y-4">
                  <Card><CardContent className="pt-4 space-y-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Document details</div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        ['Company name','seller.name'],['Company GSTIN','seller.gstin'],['Company state','seller.state'],['Company state code','seller.stateCode'],['Company address','seller.address'],['Company contact','seller.contact'],['Company email','seller.email'],
                        ['Customer name','customer.name'],['Customer GSTIN','customer.gstin'],['Customer state','customer.state'],['Customer state code','customer.stateCode'],['Billing address','customer.billingAddress'],['Shipping address','customer.shippingAddress'],
                        ['Invoice number','document.number'],['Invoice date','document.date'],['Due date','document.dueDate'],['Place of supply (state name)','document.placeOfSupply'],['Place of supply state code','document.placeOfSupplyStateCode'],
                        ['Bank name','bank.name'],['Account number','bank.accountNumber'],['IFSC','bank.ifsc'],['Branch','bank.branch'],
                      ].map(([label,key])=> (
                        <label key={key} className="space-y-1 text-xs font-medium"><span>{label}</span>
                          <input className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal" value={String((key.split('.').reduce((a:any,k)=> (a&&typeof a==='object')?a[k]:undefined, documentData) ?? ''))}
                            onChange={e=>{ const parts=key.split('.'); const next:any={...(documentData||{})}; let cur:any=next; for(let i=0;i<parts.length-1;i++){ const p=parts[i]; cur[p]=(cur[p]&&typeof cur[p]==='object'&&!Array.isArray(cur[p]))?{...cur[p]}:{}; cur=cur[p]; } cur[parts[parts.length-1]]=e.target.value; setDocumentData(next); setDataMode('custom'); }} />
                        </label>
                      ))}
                      <label key="companyLogo" className="space-y-1 text-xs font-medium"><span>Company logo</span>
                        <LogoUpload
                          value={String(documentData?.company?.logoUrl ?? '')}
                          onChange={(v)=>setDocumentData((p:any)=>({...(p||{}), company:{...((p||{}).company||{}), logoUrl:v}}))}
                        />
                      </label>
                    </div>
                    <label className="space-y-1 text-xs font-medium block"><span>Terms / notes</span><textarea className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal" rows={3} value={String(documentData?.terms?.footer ?? '')} onChange={e=>setDocumentData((p:any)=>({...(p||{}), terms:{...((p||{}).terms||{}), footer:e.target.value}}))} /></label>
                    <label className="space-y-1 text-xs font-medium block"><span>Declaration</span><textarea className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal" rows={2} value={String(documentData?.declaration?.text ?? '')} onChange={e=>setDocumentData((p:any)=>({...(p||{}), declaration:{...((p||{}).declaration||{}), text:e.target.value}}))} /></label>
                  </CardContent></Card>
                  <Card><CardContent className="pt-4 space-y-2">
                    <ItemsTableEditor
                      items={(documentData?.items as any[]) ?? []}
                      onChange={(items)=>{setDocumentData((p:any)=>({...(p||{}), items})); setDataMode('custom');}}
                      columns={itemColumns.filter((c:any)=>!['taxableAmount','taxAmount','totalAmount','amount','lineTotal','taxableValue'].includes(c.key))}
                      customFieldDefs={customFields.filter((f:any)=> (f as any).scope === 'item' || (f as any).appliesTo === 'item').map((f:any)=>({key:String(f.key||'').replace(/^custom\.items\./,''), label:f.label || f.key, type: f.type==='number'?'number':'text'})).filter((f:any)=>f.key)}
                      calculating={calcState==='calculating'}
                    />
                    {calcState==='error' && <div className="text-xs text-destructive">Financial recalculation failed: {calcError}. Values shown may be provisional.</div>}
                  </CardContent></Card>
                  {customFields.length>0 && <Card><CardContent className="pt-4 space-y-3"><div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Additional custom fields</div><DocumentDataForm fields={customFields} data={documentData} onChange={(d)=>{setDocumentData(d); setDataMode('custom');}} /></CardContent></Card>}
                  <details className="rounded border p-2"><summary className="text-xs cursor-pointer">Advanced JSON (optional)</summary><textarea className="mt-2 min-h-[180px] w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs" value={JSON.stringify(documentData, null, 2)} onChange={(e)=>{try{setDocumentData(JSON.parse(e.target.value)); setDataMode('custom');}catch{}}} /></details>
                </div>
                <LivePreview config={configuration} data={documentData} dataLabel={dataMode==='sample'?'Sample data':'Your data'} />
              </div>
            </div>
          )}
          {mode === 'preview' && (
            <div className="flex-1 overflow-auto p-4"><LivePreview config={configuration} data={documentData} dataLabel={dataMode==='sample'?'Sample data':'Your data'} /></div>
          )}
          {mode === 'design' && (
            <>
              {/* Left panel: Block library */}
              <BlockLibrary
                onAddBlock={(blockType) => {
                  const targetSectionId = selectedSectionId ?? sections.find(sec => sec.blocks.some((b:any)=>b.id===selectedBlockId))?.id ?? configuration.sections[0]?.id;
                  if (targetSectionId) {
                    addBlockToSection(targetSectionId, blockType);
                  }
                }}
                onAddSection={addSection}
              />

              {/* Center panel: Document canvas */}
              <div className="flex-1 overflow-y-auto min-h-[600px]">
                <DocumentCanvas
                  sections={sections}
                  selectedBlockId={selectedBlockId}
                  selectedSectionId={selectedSectionId}
                  onBlockSelect={selectItem}
                  onAddBlock={addBlockToSection}
                  onDeleteBlock={deleteBlockFromSection}
                  onDuplicateBlock={duplicateBlockInSection}
                  onAddSection={addSection}
                  onDeleteSection={deleteSectionFromConfig}
                  onSectionReorder={reorderSections}
                  onBlockReorder={reorderBlocks}
                />
              </div>

              {/* Right panel */}
              <aside className="flex h-full w-full shrink-0 flex-col border-l bg-card/80 backdrop-blur-xl lg:w-80 xl:w-96">
                <div className="border-b p-2 flex gap-1">
                  {(['props','fields','data'] as const).map(tab => (
                    <button key={tab} type="button" onClick={()=>setRightTab(tab)} className={`px-2 py-1 text-xs rounded ${rightTab===tab?'bg-primary text-primary-foreground':'hover:bg-muted'}`}>
                      {tab==='props'?'Properties':tab==='fields'?'Fields':'Data'}
                    </button>
                  ))}
                </div>
                <div className="flex-1 overflow-y-auto p-4">
                  {rightTab==='fields' && <FieldManager fields={customFields} onChange={setCustomFields} />}
                  {rightTab==='data' && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Document data</div>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline" onClick={()=>{setDocumentData(((configuration as any).sampleData as any) ?? EMPTY_DOCUMENT_DATA); setDataMode('sample');}}>Load sample</Button>
                        <Button size="sm" variant="outline" onClick={()=>{setDocumentData({}); setDataMode('custom');}}>Clear</Button>
                      </div>
                      <DocumentDataForm fields={customFields} data={documentData} onChange={(d)=>{setDocumentData(d); setDataMode('custom');}} />
                      <details className="rounded border p-2"><summary className="text-xs cursor-pointer">Advanced JSON</summary>
                        <textarea className="mt-2 min-h-[220px] w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-xs" value={JSON.stringify(documentData, null, 2)} onChange={(e)=>{try{setDocumentData(JSON.parse(e.target.value)); setDataMode('custom');}catch{}}} />
                      </details>
                      <p className="text-xs text-muted-foreground">Visual form is primary; JSON is optional advanced mode.</p>
                    </div>
                  )}
                  {rightTab==='props' && (
                    <div className="space-y-4">
                      <details className="rounded border p-2" open>
                        <summary className="text-xs font-semibold cursor-pointer">Page settings</summary>
                        <div className="mt-3">
                          <PageSettingsSection page={{...(page as any), unit:(configuration as any)?.page?.unit, width:(configuration as any)?.page?.width, height:(configuration as any)?.page?.height}} onPageChange={updatePageSettings as any} />
                        </div>
                      </details>
                      <HeaderFooterEditor title="Header" value={(configuration as any).header} onChange={(v)=>updateHeaderFooter('header', ()=>v)} bindingOptions={bindingOptions} />
                      <HeaderFooterEditor title="Footer" value={(configuration as any).footer} onChange={(v)=>updateHeaderFooter('footer', ()=>v)} bindingOptions={bindingOptions} />
                      <PropertiesEditor
                        selectedBlockId={selectedBlockId}
                        selectedSectionId={selectedSectionId}
                        blocks={blocksById}
                        sections={sectionMap}
                        page={page}
                        bindingOptions={bindingOptions}
                        onBlockUpdate={updateBlockProperties}
                        onSectionUpdate={updateSectionProperties}
                        onPageUpdate={updatePageSettings}
                        pageSettingsOpen={pageSettingsOpen}
                        embedded
                      />
                    </div>
                  )}
                </div>
              </aside>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
