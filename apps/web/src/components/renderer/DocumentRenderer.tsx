'use client';

import React from 'react';
import type { DocumentData, TemplateConfiguration } from '@sparelab/contracts';
import {
  contentBox,
  DEFAULT_MARGINS,
  evaluateVisibility,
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
  const page = config.page ?? {
    size: 'A4',
    orientation: 'portrait',
    margins: DEFAULT_MARGINS,
  };
  const { pageWidth, pageHeight } = contentBox(
    page.size as Parameters<typeof contentBox>[0],
    page.orientation as 'portrait' | 'landscape',
    page.margins,
  );

  const pageStyle: React.CSSProperties = {
    width: `${pageWidth}px`,
    height: `${pageHeight}px`,
    flexShrink: 0,
    margin: '0 auto 24px',
    padding: `${page.margins.top}px ${page.margins.right}px ${page.margins.bottom}px ${page.margins.left}px`,
    boxSizing: 'border-box',
    background: '#fff',
    color: '#171717',
    position: 'relative',
    overflow: 'hidden',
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
        <RenderBlockElement block={block} data={data} />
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
      {visibleSections.map((section, pageIndex) => (
        <div key={`page-${pageIndex}`} style={pageStyle}>
          {headerBlocks.length > 0 && (
            <div className="shrink-0 border-b border-slate-200 pb-3">
              {renderBlocks(headerBlocks)}
            </div>
          )}
          <div
            className="min-h-0 flex-1 overflow-hidden pt-3"
            style={toStyle(section.style)}
          >
            {renderBlocks(section.blocks)}
          </div>
          {footerBlocks.length > 0 && (
            <div className="shrink-0 border-t border-slate-200 pt-3">
              {renderBlocks(footerBlocks)}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
