'use client';

import React from 'react';
import type { DocumentData } from '@sparelab/contracts';
import { getBindingPath, resolveBinding, resolveBindingText, resolveText } from '@sparelab/contracts';
import { RenderBlock } from './RenderBlock';

interface TableBlockProps {
  block: any;
  data: DocumentData;
  unit?: 'px'|'pt'|'mm'|'in';
}

export function TableBlock({ block, data, unit = 'px' }: TableBlockProps) {
  const isRepeating = typeof block.repeat === 'string' && block.repeat.length > 0;
  const rows: string[][] = [];
  if (isRepeating) {
    const collectionPath = getBindingPath(block.repeat as string);
    if (collectionPath !== null) {
      const collection = resolveBinding(data, `{{${collectionPath}}}`);
      const items = Array.isArray(collection) ? (collection as Array<Record<string, unknown>>) : [];
      for (const item of items) {
        rows.push(block.columns.map((col: any) => resolveBindingText(item as DocumentData, `{{${col.key}}}`)));
      }
    }
  } else {
    for (const row of (block.rows || [])) rows.push(row);
  }

  const numericKeys = new Set(['quantity','rate','discount','taxableAmount','gstPercent','taxAmount','totalAmount','amount','unitPrice','discountAmount','cgst','sgst','igst','grossAmount','lineTotal','taxableValue','netTaxableAmount','discountPerQty','unitPriceAfterDiscount','cgstPercent','cgstAmount','sgstPercent','sgstAmount','igstPercent','igstAmount','totalDiscountGiven','roundedOffTotal']);
  const moneyKeys = new Set(['rate','discount','taxableAmount','taxAmount','totalAmount','amount','unitPrice','discountAmount','cgst','sgst','igst','grossAmount','lineTotal','taxableValue','netTaxableAmount','discountPerQty','unitPriceAfterDiscount','cgstAmount','sgstAmount','igstAmount','totalDiscountGiven','roundedOffTotal']);
  const alignFor = (col: any) => col?.align || (col?.format === 'money' || col?.format === 'number' || col?.format === 'percent' || numericKeys.has(col?.key) ? 'right' : (col?.key === 'slNo' ? 'center' : 'left'));
  const formatCell = (col: any, raw: string) => {
    const key = col?.key || '';
    const text = String(raw ?? '');
    if (!text) return '';
    if (col?.format === 'percent' || key.toLowerCase().includes('percent')) {
      const n = Number(text.replace('%','').replace(/,/g,'').trim());
      if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) return Number.isInteger(n) ? n.toFixed(1) : String(n);
    }
    if (col?.format === 'money' || moneyKeys.has(key)) {
      const n = Number(text.replace(/,/g,'').trim());
      if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (col?.format === 'number' || key === 'quantity' || key === 'slNo') {
      const n = Number(text.replace(/,/g,'').trim());
      if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }
    return text;
  };

  const headerRows = Array.isArray(block.headerRows) && block.headerRows.length > 0
    ? block.headerRows
    : [{ cells: (block.columns || []).map((c:any)=>({ label: c.header, align: c.headerAlign || alignFor(c) })) }];

  const f = unit==='pt'?(96/72):unit==='mm'?(96/25.4):unit==='in'?96:1;
  return (
    <RenderBlock block={block} unit={unit}>
      <table className="w-full border-collapse" style={{ tableLayout: 'fixed', fontSize: '8.5px', border: '0.5px solid #000' }}>
        <colgroup>
          {block.columns.map((col: any) => (
            <col key={col.id} style={col.width ? { width: typeof col.width === 'number' ? `${col.width * f}px` : col.width } : undefined} />
          ))}
        </colgroup>
        {block.showHeader !== false && (
          <thead style={{ display: 'table-header-group' as any }}>
            {headerRows.map((hr: any, rIdx: number) => (
              <tr key={hr.id || rIdx} style={hr.height ? { height: `${hr.height * f}px` } : undefined}>
                {(hr.cells || []).map((cell: any, cIdx: number) => (
                  <th key={cell.id || cIdx} colSpan={cell.colSpan || 1} rowSpan={cell.rowSpan || 1}
                    className="border px-1 py-1 font-semibold align-middle"
                    style={{ border: '0.5px solid #000', background: '#D9D9D9', textAlign: (cell.align || 'center') as any, fontSize: '7px', lineHeight: 1.2, ...(cell.style || {}) }}>
                    {resolveText(data, cell.label || '')}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
        )}
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} style={block.rowHeight ? { height: `${block.rowHeight * f}px` } : undefined}>
              {row.map((cell, cellIndex) => {
                const col: any = block.columns[cellIndex] || {};
                return (
                  <td key={cellIndex} className="border px-1 py-0.5 align-top"
                    style={{ border: '0.5px solid #000', textAlign: alignFor(col) as any, fontSize: '7px', lineHeight: 1.25, wordBreak: 'break-word' }}>
                    {formatCell(col, cell)}
                  </td>
                );
              })}
            </tr>
          ))}
          {rows.length === 0 && isRepeating && (
            <tr>
              <td className="border px-2 py-2 text-xs text-muted-foreground text-center" colSpan={block.columns.length} style={{ border: '0.5px solid #000' }}>
                {block.emptyStateText || 'No items'}
              </td>
            </tr>
          )}
          {Array.isArray(block.summaryRows) && block.summaryRows.map((sr: any, rIdx: number) => (
            <tr key={sr.id || `sum-${rIdx}`} style={sr.height ? { height: `${sr.height * f}px` } : undefined}>
              {(sr.cells || []).map((cell: any, cIdx: number) => {
                const value = cell.binding ? resolveBindingText(data, cell.binding) : resolveText(data, cell.value || '');
                return (
                  <td key={cell.id || cIdx} colSpan={cell.colSpan || 1} rowSpan={cell.rowSpan || 1}
                    className="border px-1 py-0.5 align-middle"
                    style={{ border: '0.5px solid #000', textAlign: (cell.align || 'left') as any, fontSize: '7px', lineHeight: 1.2, ...(cell.style || {}) }}>
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </RenderBlock>
  );
}
