import type { DocumentData, JsonValue } from '../schemas/document-data';
import type { Block, TemplateConfiguration } from '../schemas/template-config';
import { contentBox, DEFAULT_MARGINS, resolvePageLayout, PT_TO_PX } from './layout';
import { evaluateVisibility } from './visibility';
import {
  getBindingPath,
  resolveBinding,
  resolveBindingText,
  resolveText,
} from './binding';
import { blockToStyle } from './block-styles';

type StyleMap = Record<string, JsonValue>;

/**
 * CSS class names shared between the React DocumentRenderer and the Puppeteer
 * HTML renderer so both produce visually identical output.
 *
 * Keep these in sync with the Tailwind classes used in
 * apps/web/src/components/renderer/DocumentRenderer.tsx and blocks/*.tsx.
 */
const CSS = {
  page: 'document-page',
  content: 'document-content',
  header: 'document-header',
  footer: 'document-footer',
  text: 'document-text',
  image: 'document-image',
  imagePlaceholder: 'document-image-placeholder',
  divider: 'document-divider',
  spacer: 'document-spacer',
  table: 'document-table',
  tableCell: 'document-table-cell',
  tableHeaderCell: 'document-table-header-cell',
  emptyTable: 'document-empty-table',
};

/**
 * Render a single validated block into HTML. Mirrors the React block
 * renderers in apps/web/src/components/renderer/blocks/. All values are
 * text-only; no HTML or JavaScript is ever emitted from block data.
 */
function renderBlock(block: Block, data: DocumentData, unit: 'px'|'pt'|'mm'|'in' = 'px'): string {
  if (block.visible === false) return '';

  const styleAttr = blockToStyle(block.style as StyleMap | undefined, unit);

  switch (block.type) {
    case 'text': {
      const text = block.binding
        ? resolveBindingText(data, block.binding as string)
        : resolveText(data, block.content);
      return `
        <div class="${CSS.text}" style="${styleAttr}">${escapeHtml(text)}</div>
      `;
    }
    case 'image': {
      const isBinding = /^{{\s*[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*\s*}}$/.test(
        block.src,
      );
      const src = isBinding ? resolveBindingText(data, block.src) : block.src;
      const isValidUrl =
        typeof src === 'string' && (/^https?:\/\/[^\s<>]+$/.test(src) || /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(src));
      const pxScale = unit==='pt'?(96/72):unit==='mm'?(96/25.4):unit==='in'?96:1;
      const widthPx = typeof block.width === 'number' ? block.width * pxScale : undefined;
      const heightPx = typeof block.height === 'number' ? block.height * pxScale : undefined;
      const width = widthPx !== undefined ? `width:${widthPx}px;` : '';
      const height = heightPx !== undefined ? `height:${heightPx}px;` : '';
      const textAlign = (block.style as any)?.textAlign ?? 'center';
      if (!isValidUrl) {
        const phW = widthPx !== undefined ? `${widthPx}px` : '96px';
        const phH = heightPx !== undefined ? `${heightPx}px` : '96px';
        return `
          <div class="${CSS.imagePlaceholder}" style="${styleAttr};text-align:${textAlign};overflow:hidden">
            <div style="display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:${phW};height:${phH};max-width:100%;border:1px dashed #cbd5e1;border-radius:4px;color:#64748b;font-size:8px;box-sizing:border-box;overflow:hidden">
              ${escapeHtml(block.alt ?? 'Image')}
            </div>
          </div>
        `;
      }
      return `
        <div class="${CSS.image}" style="${styleAttr};text-align:${textAlign};overflow:hidden">
          <img
            src="${escapeHtml(src)}"
            alt="${escapeHtml(block.alt ?? '')}"
            style="max-width:100%;height:auto;${width}${height}"
          />
        </div>
      `;
    }
    case 'divider':
      return `<div class="${CSS.divider}" style="${styleAttr}"></div>`;
    case 'spacer': {
      const height = typeof block.height === 'number' ? block.height : 16;
      return `<div class="${CSS.spacer}" style="${styleAttr};height:${height}px"></div>`;
    }
    case 'container': {
      const children = Array.isArray((block as any).children) ? (block as any).children : [];
      const layout = (block as any).layout ?? 'stack';
      const gap = typeof (block as any).gap === 'number' ? (block as any).gap : 8;
      const cols = layout === 'stack' ? 1 : (Math.max(1, Math.min(4, Number((block as any).columns) || (layout==='row'?2:2))));
      const widths: number[] = Array.isArray((block as any).columnWidths) && (block as any).columnWidths.length === cols
        ? (block as any).columnWidths
        : Array(cols).fill(1);
      const total = widths.reduce((a,b)=>a + (Number(b)||1),0) || 1;
      const childHtml = children.map((child: any, idx: number) => {
        const w = layout === 'stack' ? '100%' : `calc(${((Number(widths[idx])||1)/total)*100}% - ${(gap*(cols-1))/cols}px)`;
        return `<div class="document-container-child" style="width:${w};min-width:0;">${renderBlock(child as Block, data, unit)}</div>`;
      }).join('');
      const display = layout === 'stack' ? 'display:flex;flex-direction:column;' : 'display:flex;flex-direction:row;flex-wrap:wrap;align-items:flex-start;';
      return `<div class="document-container" style="${styleAttr};${display}gap:${gap}px;">${childHtml}</div>`;
    }
    case 'table': {
      const isRepeating = typeof (block as any).repeat === 'string' && (block as any).repeat.length > 0;
      const rows: string[][] = [];
      if (isRepeating) {
        const collectionPath = getBindingPath((block as any).repeat as string);
        if (collectionPath !== null) {
          const collection = resolveBinding(data, `{{${collectionPath}}}`);
          const items = Array.isArray(collection) ? collection : [];
          for (const item of items) {
            rows.push(
              (block as any).columns.map((col: any) => resolveBindingText(item as Record<string, JsonValue>, `{{${col.key}}}`))
            );
          }
        }
      } else {
        for (const row of (((block as any).rows || []) as string[][])) rows.push(row);
      }

      const factor = unit === 'pt' ? (96/72) : unit === 'mm' ? (96/25.4) : unit === 'in' ? 96 : 1;
      const colGroup = (block as any).columns
        .map((col: any) => {
          const w = col.width;
          if (w === undefined || w === null || w === '') return '<col />';
          if (typeof w === 'number') return `<col style="width:${w * factor}px" />`;
          return `<col style="width:${escapeHtml(String(w))}" />`;
        })
        .join('');

      const defaultAlignFor = (col: any) => {
        if (col.align) return col.align;
        const key = col.key || '';
        const numeric = ['quantity','rate','discount','taxableAmount','gstPercent','taxAmount','totalAmount','amount','unitPrice','discountAmount','cgst','sgst','igst','grossAmount','lineTotal','taxableValue','netTaxableAmount','discountPerQty','unitPriceAfterDiscount','cgstPercent','cgstAmount','sgstPercent','sgstAmount','igstPercent','igstAmount','totalDiscountGiven','roundedOffTotal'];
        if (col.format === 'money' || col.format === 'number' || col.format === 'percent') return 'right';
        return numeric.includes(key) ? 'right' : (key === 'slNo' ? 'center' : 'left');
      };
      const formatCell = (col: any, raw: string) => {
        const key = col.key || '';
        const text = String(raw ?? '');
        if (!text) return '';
        if (col.format === 'text') return text;
        if (col.format === 'percent' || key.toLowerCase().includes('percent') || key === 'gstPercent') {
          const n = Number(text.replace('%','').replace(/,/g,'').trim());
          if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) {
            return Number.isInteger(n) ? `${n.toFixed(1)}` : `${n}`.replace(/0+$/,'').replace(/\.$/,'');
          }
        }
        const moneyLike = col.format === 'money' || ['rate','discount','taxableAmount','taxAmount','totalAmount','amount','unitPrice','discountAmount','cgst','sgst','igst','grossAmount','lineTotal','taxableValue','netTaxableAmount','discountPerQty','unitPriceAfterDiscount','cgstAmount','sgstAmount','igstAmount','totalDiscountGiven','roundedOffTotal'].includes(key);
        if (moneyLike) {
          const n = Number(text.replace(/,/g,'').trim());
          if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) {
            return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          }
        }
        if (col.format === 'number' || key === 'quantity' || key === 'slNo') {
          const n = Number(text.replace(/,/g,'').trim());
          if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) {
            return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
          }
        }
        return text;
      };
      const formatPercent = (col:any, raw:string) => {
        const text = String(raw ?? '');
        if (!text) return '';
        const n = Number(text.replace('%','').replace(/,/g,'').trim());
        if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g,'').trim())) return `${n.toFixed(2)}`;
        return text;
      };

      const headerRows = Array.isArray((block as any).headerRows) && (block as any).headerRows.length > 0
        ? (block as any).headerRows
        : [{ cells: (block as any).columns.map((c:any)=>({ label: c.header, align: c.headerAlign || defaultAlignFor(c) })) }];

      const renderHeaderRows = () => {
        if ((block as any).showHeader === false) return '';
        return headerRows.map((hr: any) => {
          const hStyle = hr.height ? `height:${hr.height * factor}px;` : '';
          const cells = (hr.cells || []).map((cell: any) => {
            const align = cell.align || 'center';
            const colSpan = cell.colSpan ? ` colspan="${cell.colSpan}"` : '';
            const rowSpan = cell.rowSpan ? ` rowspan="${cell.rowSpan}"` : '';
            const cellStyle = blockToStyle(cell.style as any, unit);
            return `<th class="${CSS.tableHeaderCell}"${colSpan}${rowSpan} style="padding:3px 4px;text-align:${align};font-size:7px;font-weight:700;border:0.5px solid #000;background:#D9D9D9;color:#000;vertical-align:middle;line-height:1.2;${hStyle}${cellStyle}">${escapeHtml(resolveText(data, cell.label || ''))}</th>`;
          }).join('');
          return `<tr style="${hStyle}">${cells}</tr>`;
        }).join('');
      };

      const rowHeightStyle = (block as any).rowHeight ? 'height:' + ((block as any).rowHeight * factor).toFixed(2) + 'px;' : '';
      const bodyHtml = rows
        .map((row) => `<tr style="${rowHeightStyle}">${row
              .map((cell, i) => {
                const col: any = (block as any).columns[i] || {};
                const align = defaultAlignFor(col);
                let formatted = formatCell(col, cell);
                if (col.format === 'percent' || (col.key||'').toLowerCase().includes('percent')) formatted = formatPercent(col, cell);
                return `<td class="${CSS.tableCell}" style="padding:2px 3px;text-align:${align};font-size:7px;border:0.5px solid #000;vertical-align:top;line-height:1.25;word-break:break-word;overflow-wrap:anywhere;">${escapeHtml(formatted)}</td>`;
              })
              .join('')}</tr>`)
        .join('');

      const summaryHtml = Array.isArray((block as any).summaryRows) ? (block as any).summaryRows.map((sr:any) => {
        const hStyle = sr.height ? `height:${sr.height * factor}px;` : '';
        const cells = (sr.cells||[]).map((cell:any) => {
          const value = cell.binding ? resolveBindingText(data, cell.binding) : resolveText(data, cell.value || '');
          const align = cell.align || 'left';
          const colSpan = cell.colSpan ? ` colspan="${cell.colSpan}"` : '';
          const rowSpan = cell.rowSpan ? ` rowspan="${cell.rowSpan}"` : '';
          const cellStyle = blockToStyle(cell.style as any, unit);
          return `<td${colSpan}${rowSpan} style="padding:2px 4px;text-align:${align};font-size:7px;border:0.5px solid #000;vertical-align:middle;line-height:1.2;${hStyle}${cellStyle}">${escapeHtml(value)}</td>`;
        }).join('');
        return `<tr style="${hStyle}">${cells}</tr>`;
      }).join('') : '';

      const emptyHtml = rows.length === 0 && !isRepeating
        ? ''
        : (rows.length === 0 ? `<tr><td class="${CSS.emptyTable}" colspan="${(block as any).columns.length}" style="padding:8px 6px;text-align:center;font-size:8px;color:#555;border:0.5px solid #000;">${escapeHtml((block as any).emptyStateText || 'No items')}</td></tr>` : '');

      return `
        <table class="${CSS.table}" style="width:100%;border-collapse:collapse;table-layout:fixed;border:0.5px solid #000;${styleAttr}">
          <colgroup>${colGroup}</colgroup>
          <thead style="display:table-header-group;">${renderHeaderRows()}</thead>
          <tbody>${bodyHtml}${emptyHtml}${summaryHtml}</tbody>
        </table>
      `;
    }    default:
      return '';
  }
}

/**
 * Escape HTML so block text is rendered as text, never as HTML or script.
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Render a full template configuration into a printable HTML document.
 *
 * Layout mirrors the React DocumentRenderer:
 *   - One page per section (pages break between them), sized per config with
 *     margins.
 *   - Header and footer blocks render on every page.
 *   - Sections render in order; `visible`/`visibleWhen` are honoured.
 *   - Block ordering and configured styling are preserved.
 *
 * This is a server-side, presentational HTML renderer. It shares all layout
 * constants and binding/visibility logic with the frontend React renderer via
 * @sparelab/contracts, so the PDF visually matches the LivePreview.
 */
export function renderDocumentHtml(
  config: TemplateConfiguration,
  data: DocumentData,
): string {
  const page = (config.page ?? {
    size: 'A4' as const,
    orientation: 'portrait' as const,
    margins: DEFAULT_MARGINS,
  }) as any;
  const layout = resolvePageLayout(page);
  const pageWidth = layout.pageWidth;
  const pageHeight = layout.pageHeight;
  const m = layout.marginsPx;
  const unit = ((page as any).unit ?? 'px') as 'px'|'pt'|'mm'|'in';

  const pageStyle = [
    `width:${pageWidth}px`,
    `min-height:${pageHeight}px`,
    `padding:${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
    'box-sizing:border-box',
    'margin:0 auto',
    'background:#fff',
    'position:relative',
    'overflow:visible',
    'display:flex',
    'flex-direction:column',
  ].join(';');

  const headerBlocks = config.header?.blocks ?? [];
  const footerBlocks = config.footer?.blocks ?? [];
  const hasHeader = !!config.header && headerBlocks.length > 0;
  const hasFooter = !!config.footer && footerBlocks.length > 0;

  const renderHeader = () => {
    if (!hasHeader) return '';
    const blocksHtml = headerBlocks.map((b) => renderBlock(b, data, unit)).join('');
    return `<div class="${CSS.header}">${blocksHtml}</div>`;
  };

  const renderFooter = () => {
    if (!hasFooter) return '';
    const blocksHtml = footerBlocks.map((b) => renderBlock(b, data, unit)).join('');
    return `<div class="${CSS.footer}">${blocksHtml}</div>`;
  };

  const renderSection = (section: TemplateConfiguration['sections'][number]) => {
    const visible =
      section.visible !== false &&
      (!section.visibleWhen ||
        evaluateVisibility(data, section.visibleWhen));
    if (!visible) return '';
    const blocksHtml = section.blocks
      .map((b) => renderBlock(b, data, unit))
      .join('');
    return blocksHtml;
  };

  const sectionHtml = config.sections
    .map((section) => {
      const sectionStyle = blockToStyle(section.style as StyleMap | undefined, unit);
      const body = renderSection(section);
      if (!body) return '';
      return `<div class="document-section" style="${sectionStyle}">${body}</div>`;
    })
    .join('');

  const pagesHtml = `
      <div class="${CSS.page}" style="${pageStyle}">
        ${renderHeader()}
        <div class="${CSS.content}">${sectionHtml}</div>
        ${renderFooter()}
      </div>
    `;

  const styleBlock = `
    @page { margin: 0; size: ${page.size} ${page.orientation}; }
    .${CSS.page} { overflow: visible; }
    .${CSS.header} { flex: 0 0 auto; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
    .${CSS.content} { flex: 1 1 auto; min-height: 0; overflow: visible; ${hasHeader ? 'padding-top: 4px;' : ''} position: relative; }
    .${CSS.footer} { flex: 0 0 auto; margin-top: 8px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
    .document-section + .document-section { margin-top: 10px; }
    .${CSS.text} { white-space: pre-wrap; word-break: break-word; }
    .${CSS.table} { width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; table-layout: fixed; }
    .${CSS.table} thead { display: table-header-group; }
    .${CSS.table} tr { break-inside: avoid; page-break-inside: avoid; }
    .${CSS.tableHeaderCell} { border: 1px solid #cbd5e1; padding: 4px 6px; font-size: 10px; font-weight: 600; text-align: left; background-color: #f1f5f9; vertical-align: top; }
    .${CSS.tableCell} { border: 1px solid #cbd5e1; padding: 4px 6px; font-size: 10px; vertical-align: top; word-break: break-word; }
    .${CSS.emptyTable} { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 11px; color: #64748b; text-align: center; }
    .${CSS.divider} { height: 1px; width: 100%; background-color: #cbd5e1; border: 0; }
    .${CSS.spacer} { width: 100%; }
    .${CSS.image} img { max-width: 100%; height: auto; }
    .${CSS.imagePlaceholder} { display: inline-flex; flex-direction: column; align-items: center; gap: 8px; width: 96px; height: 96px; border: 1px dashed #cbd5e1; border-radius: 6px; color: #64748b; font-size: 12px; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; font-size: 12px; color: #334155; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  `;

    return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <style>
          @page {
            size: ${layout.cssPageSize};
            margin: 0;
          }
          html, body {
            margin: 0;
            padding: 0;
            background: #fff;
            color: #111827;
            font-family: Inter, Arial, Helvetica, sans-serif;
            font-size: 9.5px;
            line-height: 1.4;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .${CSS.page} {
            page-break-after: always;
            break-after: page;
          }
          .${CSS.page}:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          img { max-width: 100%; height: auto; }
          * { box-sizing: border-box; }
        </style>
      </head>
      <body>
        ${pagesHtml}
      </body>
    </html>
  `;
}
