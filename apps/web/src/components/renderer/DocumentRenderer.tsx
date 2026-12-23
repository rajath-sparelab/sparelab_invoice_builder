'use client';

import React from 'react';
import type { DocumentData, TemplateConfiguration } from '@sparelab/contracts';
import {
  DEFAULT_MARGINS,
  evaluateVisibility,
  resolvePageLayout,
} from '@sparelab/contracts';
import { toStyle } from './utils';
import { RenderBlockElement } from './blocks';

interface DocumentRendererProps {
  config: TemplateConfiguration;
  data: DocumentData;
}

/**
 * Presentational paginated renderer. Each visible section becomes one page;
 * configured headers and footers share the page's margins without consuming
 * the full page height, so nothing is clipped.
 */
export function DocumentRenderer({
  config,
  data,
}: DocumentRendererProps): React.ReactNode {
  const page = (config.page ?? {
    size: 'A4',
    orientation: 'portrait',
    margins: DEFAULT_MARGINS,
  }) as any;
  const layout = resolvePageLayout(page);
  const pageWidth = layout.pageWidth;
  const pageHeight = layout.pageHeight;
  const m = layout.marginsPx;
  const unit = ((page as any).unit ?? 'px') as 'px'|'pt'|'mm'|'in';

  const pageStyle: React.CSSProperties = {
    width: `${pageWidth}px`,
    minHeight: `${pageHeight}px`,
    flexShrink: 0,
    margin: '0 auto 24px',
    padding: `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`,
    boxSizing: 'border-box',
    background: '#fff',
    color: '#111827',
    position: 'relative',
    overflow: 'visible',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 12px 40px rgba(15, 23, 42, 0.12)',
  };

  const headerBlocks = (config.header?.blocks ?? []).filter(
    (block) =>
      block.visible !== false &&
      (!block.visibleWhen || evaluateVisibility(data, block.visibleWhen)),
  );
  const footerBlocks = (config.footer?.blocks ?? []).filter(
    (block) =>
      block.visible !== false &&
      (!block.visibleWhen || evaluateVisibility(data, block.visibleWhen)),
  );

  const renderBlocks = (blocks: TemplateConfiguration['sections'][number]['blocks']) =>
    blocks.map((block) => (
      <React.Fragment key={block.id}>
        <RenderBlockElement block={block} data={data} unit={unit} />
      </React.Fragment>
    ));

  const visibleSections = config.sections.filter(
    (section) =>
      section.visible !== false &&
      (!section.visibleWhen || evaluateVisibility(data, section.visibleWhen)),
  );

  if (visibleSections.length === 0) {
    return (
      <div className="mx-auto w-full max-w-md rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
        This template has no visible sections.
      </div>
    );
  }

  return (
    <div className="flex min-w-max flex-col items-center gap-4 pb-4">
      <div style={{...pageStyle, height: undefined, minHeight: `${pageHeight}px`, overflow: 'visible'}}>
        {headerBlocks.length > 0 && (
          <div className="shrink-0 border-b border-slate-200 pb-2 mb-2">
            {renderBlocks(headerBlocks)}
          </div>
        )}
        <div className="min-h-0 flex-1" style={{ paddingTop: headerBlocks.length ? 4 : 0, position: 'relative' }}>
          {visibleSections.map((section, idx) => (
            <div key={`section-${idx}`} style={toStyle(section.style as any, unit)} className={idx>0 ? 'mt-3' : ''}>
              {renderBlocks(section.blocks)}
            </div>
          ))}
        </div>
        {footerBlocks.length > 0 && (
          <div className="shrink-0 border-t border-slate-200 pt-2 mt-2">
            {renderBlocks(footerBlocks)}
          </div>
        )}
      </div>
    </div>
  );
}
