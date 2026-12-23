/**
 * Page layout constants and helpers shared by the renderer and PDF renderer.
 * Canonical physical unit is points (pt). Rendering uses CSS px at 96 DPI.
 * 1in = 72pt = 96px, so 1pt = 96/72 px.
 */

export type PageSizeName = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'Custom';
export type PageUnit = 'pt' | 'mm' | 'in' | 'px';

export interface PageSize {
  width: number;
  height: number;
}

export const PT_TO_PX = 96 / 72;
export const MM_TO_PX = 96 / 25.4;
export const IN_TO_PX = 96;

export const PAGE_SIZES_PT: Record<Exclude<PageSizeName, 'Custom'>, PageSize> = {
  A4: { width: 595.276, height: 841.89 },
  A3: { width: 841.89, height: 1190.551 },
  A5: { width: 419.528, height: 595.276 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
};

export const PAGE_SIZES: Record<Exclude<PageSizeName, 'Custom'>, PageSize> = {
  A4: { width: 794, height: 1123 },
  A3: { width: 1123, height: 1591 },
  A5: { width: 559, height: 794 },
  Letter: { width: 816, height: 1056 },
  Legal: { width: 816, height: 1344 },
};

export const DEFAULT_MARGINS = { top: 20, right: 20, bottom: 20, left: 20 };

export function toPx(value: number, unit: PageUnit = 'px'): number {
  switch (unit) {
    case 'pt': return value * PT_TO_PX;
    case 'mm': return value * MM_TO_PX;
    case 'in': return value * IN_TO_PX;
    case 'px':
    default: return value;
  }
}

export function toPt(value: number, unit: PageUnit = 'px'): number {
  switch (unit) {
    case 'pt': return value;
    case 'mm': return value * 72 / 25.4;
    case 'in': return value * 72;
    case 'px':
    default: return value * 72 / 96;
  }
}

export interface PageLayoutInput {
  size?: PageSizeName;
  orientation?: 'portrait' | 'landscape';
  width?: number;
  height?: number;
  unit?: PageUnit;
  margins?: { top: number; right: number; bottom: number; left: number };
}

export function resolvePageLayout(page: PageLayoutInput = {}) {
  const orientation = page.orientation ?? 'portrait';
  const unit = page.unit ?? 'px';
  const marginsIn = page.margins ?? DEFAULT_MARGINS;

  let widthPt: number;
  let heightPt: number;
  if (page.size === 'Custom' && typeof page.width === 'number' && typeof page.height === 'number') {
    widthPt = toPt(page.width, unit);
    heightPt = toPt(page.height, unit);
  } else {
    const named = PAGE_SIZES_PT[(page.size as Exclude<PageSizeName, 'Custom'>) || 'A4'] || PAGE_SIZES_PT.A4;
    widthPt = orientation === 'landscape' ? named.height : named.width;
    heightPt = orientation === 'landscape' ? named.width : named.height;
  }

  // Legacy templates store margins as px numbers with no unit; keep them as px.
  // Precision templates should set unit:'pt' (or mm/in) and margins in that unit.
  const marginUnit: PageUnit = page.unit ?? 'px';
  const marginsPt = {
    top: toPt(marginsIn.top, marginUnit),
    right: toPt(marginsIn.right, marginUnit),
    bottom: toPt(marginsIn.bottom, marginUnit),
    left: toPt(marginsIn.left, marginUnit),
  };

  const pageWidth = widthPt * PT_TO_PX;
  const pageHeight = heightPt * PT_TO_PX;
  return {
    widthPt,
    heightPt,
    pageWidth,
    pageHeight,
    contentWidth: (widthPt - marginsPt.left - marginsPt.right) * PT_TO_PX,
    contentHeight: (heightPt - marginsPt.top - marginsPt.bottom) * PT_TO_PX,
    marginsPx: {
      top: marginsPt.top * PT_TO_PX,
      right: marginsPt.right * PT_TO_PX,
      bottom: marginsPt.bottom * PT_TO_PX,
      left: marginsPt.left * PT_TO_PX,
    },
    cssPageSize: `${widthPt}pt ${heightPt}pt`,
  };
}

/**
 * Content box dimensions (page minus margins) in pixels.
 * Backward-compatible wrapper.
 */
export function contentBox(
  pageSize: PageSizeName,
  orientation: 'portrait' | 'landscape',
  margins: { top: number; right: number; bottom: number; left: number },
): { width: number; height: number; pageWidth: number; pageHeight: number } {
  const layout = resolvePageLayout({ size: pageSize, orientation, margins, unit: 'px' });
  return { width: layout.contentWidth, height: layout.contentHeight, pageWidth: layout.pageWidth, pageHeight: layout.pageHeight };
}
