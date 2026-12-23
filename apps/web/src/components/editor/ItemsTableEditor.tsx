'use client';

export type ItemRow = Record<string, any>;

function rid() { return (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)); }

export type ItemColumn = { key: string; label: string; type?: 'text'|'number'; placeholder?: string };

export const DEFAULT_ITEM_COLUMNS: ItemColumn[] = [
  { key:'partNumber', label:'SKU / Part No.', type:'text' },
  { key:'description', label:'Description', type:'text' },
  { key:'hsnSac', label:'HSN/SAC', type:'text' },
  { key:'quantity', label:'Qty', type:'number' },
  { key:'unit', label:'Unit', type:'text' },
  { key:'rate', label:'Rate', type:'number' },
  { key:'discount', label:'Discount', type:'number' },
  { key:'gstPercent', label:'GST %', type:'number' },
];

const CALC_KEYS = new Set(['taxableAmount','taxAmount','totalAmount','amount','lineTotal','taxableValue','gstAmount','discountPerQty','unitPriceAfterDiscount','netTaxableAmount','cgstPercent','cgstAmount','sgstPercent','sgstAmount','igstPercent','igstAmount']);

export function createEmptyItemRow(index: number, columns: ItemColumn[] = DEFAULT_ITEM_COLUMNS): ItemRow {
  const row: ItemRow = { _id: rid(), slNo: String(index + 1) };
  for (const c of columns) {
    if (row[c.key] !== undefined) continue;
    if (c.key === 'quantity') row[c.key] = 1;
    else if (c.key === 'unit') row[c.key] = 'NOS';
    else if (c.key === 'discount') row[c.key] = 0;
    else row[c.key] = '';
  }
  return row;
}

function toNum(v:any){ if(v===''||v===null||v===undefined) return 0; const n=Number(String(v).replace(/,/g,'')); return Number.isFinite(n)?n:0; }
function fmt(n:number){ return Number.isFinite(n)?n.toFixed(2):''; }

export function computeItemPreviewCalc(row: ItemRow): ItemRow {
  const qty = toNum(row.quantity);
  const rate = toNum(row.rate ?? row.unitPrice);
  // Discount per unit (per-qty), matching the precision template column semantics.
  // If discountPerQty is not explicitly provided but a total discount is, derive
  // per-unit from total / quantity.
  let discountPerQtyRaw: number;
  let discountType: 'PERCENTAGE' | 'FIXED';
  if (row.discountPerQty !== undefined && row.discountPerQty !== '' && row.discountPerQty !== null) {
    discountPerQtyRaw = toNum(row.discountPerQty);
    discountType = row.discountType === 'PERCENTAGE' ? 'PERCENTAGE' : 'FIXED';
  } else {
    const discTotalRaw = toNum(row.discount ?? row.discountAmount ?? row.discountValue);
    discountPerQtyRaw = qty > 0 ? discTotalRaw / qty : discTotalRaw;
    discountType = 'FIXED';
  }
  const gross = qty * rate;
  const discountTotal = discountType === 'PERCENTAGE'
    ? Math.min(gross, gross * discountPerQtyRaw / 100)
    : Math.min(gross, discountPerQtyRaw * qty);
  // Combine CGST + SGST + IGST into a total rate (intra-state: 9+9=18).
  const cgst = Number(String(row.cgstPercent ?? '').replace('%','').replace(/,/g,'').trim()) || 0;
  const sgst = Number(String(row.sgstPercent ?? '').replace('%','').replace(/,/g,'').trim()) || 0;
  const igst = Number(String(row.igstPercent ?? '').replace('%','').replace(/,/g,'').trim()) || 0;
  let gstRaw = cgst + sgst + igst;
  if (gstRaw === 0) {
    gstRaw = row.gstPercent !== undefined && row.gstPercent !== ''
      ? Number(String(row.gstPercent).replace('%','').replace(/,/g,'').trim()) || 0
      : row.gstRate !== undefined && row.gstRate !== ''
        ? Number(String(row.gstRate).replace('%','').replace(/,/g,'').trim()) || 0
        : 0;
  }
  const gst = gstRaw;
  const allowed = new Set([0,5,12,18,28]);
  const unitPriceAfterDiscount = rate - discountPerQtyRaw;
  const taxable = Math.max(0, gross - discountTotal);
  if (!Number.isFinite(gst) || !allowed.has(gst)) {
    return { ...row, discountPerQty: fmt(discountPerQtyRaw), unitPriceAfterDiscount: fmt(unitPriceAfterDiscount), taxableAmount: fmt(taxable), netTaxableAmount: fmt(taxable), taxAmount: '', totalAmount: '' };
  }
  const tax = taxable * gst / 100;
  const total = taxable + tax;
  return { ...row, discountPerQty: fmt(discountPerQtyRaw), unitPriceAfterDiscount: fmt(unitPriceAfterDiscount), taxableAmount: fmt(taxable), netTaxableAmount: fmt(taxable), taxAmount: fmt(tax), totalAmount: fmt(total) };
}

export function normalizeItemRow(row: ItemRow, index: number, columns: ItemColumn[] = DEFAULT_ITEM_COLUMNS): ItemRow {
  const base: ItemRow = { ...(row || {}) };
  if (!base._id) base._id = rid();
  base.slNo = String(base.slNo ?? index + 1);
  // alias normalization for common legacy keys (non-destructive)
  if (base.rate === undefined && base.unitPrice !== undefined) base.rate = base.unitPrice;
  if (base.gstPercent === undefined && base.gstRate !== undefined) base.gstPercent = base.gstRate;
  if (base.discount === undefined && base.discountAmount !== undefined) base.discount = base.discountAmount;
  // Precision template column aliases (non-destructive: never overwrite user values)
  // Note: do NOT alias total discount (discount/discountAmount/discountValue) to
  // discountPerQty — they have different semantics (total vs per-unit).
  if (base.cgstPercent === undefined && (base.gstPercent !== undefined || base.gstRate !== undefined)) {
    base.cgstPercent = base.gstPercent ?? base.gstRate;
  }
  if (base.sgstPercent === undefined && base.cgstPercent !== undefined) base.sgstPercent = base.cgstPercent;
  for (const c of columns) {
    if (base[c.key] === undefined) {
      if (c.key === 'quantity') base[c.key] = row?.quantity ?? 1;
      else if (c.key === 'unit') base[c.key] = row?.unit ?? 'NOS';
      else if (c.key === 'discount') base[c.key] = row?.discount ?? 0;
      else base[c.key] = '';
    }
  }
  return computeItemPreviewCalc(base);
}

export function ItemsTableEditor({
  items,
  onChange,
  columns,
  customFieldDefs,
  calculating,
}: {
  items: ItemRow[];
  onChange: (items: ItemRow[]) => void;
  columns?: ItemColumn[];
  customFieldDefs?: Array<{ key: string; label: string; type?: string }>;
  calculating?: boolean;
}) {
  const baseCols = (columns && columns.length ? columns : DEFAULT_ITEM_COLUMNS);
  const rowsInput = Array.isArray(items) ? items : [];
  const extraKeys = Array.from(new Set(rowsInput.flatMap(r => Object.keys(r||{})).filter(k => !baseCols.some(c=>c.key===k) && !customFieldDefs?.some(f=>f.key===k) && !['slNo','_id',...Array.from(CALC_KEYS),'itemId','unitPrice','gstRate','discountAmount','discountType','pricingBasis','taxTreatment','reverseCharge'].includes(k))));
  const cols: ItemColumn[] = [
    ...baseCols,
    ...(customFieldDefs||[]).filter(f=>!baseCols.some(c=>c.key===f.key)).map(f=>({ key:f.key, label:f.label, type: (f.type==='number'?'number':'text') as 'text'|'number' })),
    ...extraKeys.map(k=>({key:k,label:k,type:'text' as const})),
  ];
  const rows = rowsInput.map((r,i)=>normalizeItemRow(r,i,cols));

  const emit = (next: ItemRow[]) => onChange(next.map((r,i)=>normalizeItemRow(r,i,cols)));
  const updateRow = (idx:number, key:string, value:any) => emit(rows.map((r,i)=> i===idx ? ({...r, [key]: value}) : r));
  const addRow = () => emit([...rows, createEmptyItemRow(rows.length, cols)]);
  const delRow = (idx:number) => emit(rows.filter((_,i)=>i!==idx).map((r,i)=>({...r, slNo:String(i+1)})));
  const dupRow = (idx:number) => {
    const src = rows[idx] || {};
    const copy: ItemRow = { ...src, _id: rid() };
    // remove calculated values so authoritative recalculation fills them
    for (const k of CALC_KEYS) delete copy[k];
    const next=[...rows]; next.splice(idx+1,0,copy); emit(next.map((r,i)=>({...r, slNo:String(i+1)})));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-medium">Products / Items</div>
          <div className="text-xs text-muted-foreground">Edit line items. Taxable/tax/total are calculated by the system.</div>
        </div>
        <div className="flex items-center gap-2">
          {calculating && <span className="text-[11px] text-muted-foreground">Calculating…</span>}
          <button type="button" onClick={addRow} className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">+ Add item</button>
        </div>
      </div>
      <div className="overflow-auto rounded-lg border">
        <table className="min-w-[980px] w-full text-xs">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-2 py-2 text-left font-medium">#</th>
              {cols.map(c=><th key={c.key} className="px-2 py-2 text-left font-medium">{c.label}</th>)}
              <th className="px-2 py-2 text-left font-medium">Taxable (calc)</th>
              <th className="px-2 py-2 text-left font-medium">Tax (calc)</th>
              <th className="px-2 py-2 text-left font-medium">Total (calc)</th>
              <th className="px-2 py-2 text-left font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length===0 && (
              <tr><td colSpan={cols.length+5} className="px-3 py-6 text-center text-muted-foreground">No items added yet. Add your first item.</td></tr>
            )}
            {rows.map((row, idx)=> (
              <tr key={row._id || `row-${idx}`} className="border-t align-top">
                <td className="px-2 py-1.5 text-muted-foreground">{idx+1}</td>
                {cols.map(c=> {
                  const val = row[c.key];
                  return (
                    <td key={c.key} className="px-1 py-1">
                      <input
                        className="w-full min-w-[90px] rounded border border-input bg-background px-2 py-1"
                        type={c.type==='number' ? 'number' : 'text'}
                        step={c.type==='number' ? 'any' : undefined}
                        min={c.type==='number' ? 0 : undefined}
                        value={val === undefined || val === null ? '' : val}
                        onChange={e=>updateRow(idx, c.key, c.type==='number' ? (e.target.value===''?'':e.target.value) : e.target.value)}
                      />
                    </td>
                  );
                })}
                <td className="px-2 py-2 text-muted-foreground">{row?.taxableAmount ?? row?.taxableValue ?? ''}</td>
                <td className="px-2 py-2 text-muted-foreground">{row?.taxAmount ?? row?.gstAmount ?? ''}</td>
                <td className="px-2 py-2 text-muted-foreground">{row?.totalAmount ?? row?.lineTotal ?? row?.amount ?? ''}</td>
                <td className="px-2 py-1 whitespace-nowrap">
                  <button type="button" className="mr-2 text-primary underline" onClick={()=>dupRow(idx)}>Duplicate</button>
                  <button type="button" className="text-destructive underline" onClick={()=>delRow(idx)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
