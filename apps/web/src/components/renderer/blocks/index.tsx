'use client';

import React from 'react';
import type { Block, DocumentData } from '@sparelab/contracts';
import { TextBlock } from './TextBlock';
import { ImageBlock } from './ImageBlock';
import { TableBlock } from './TableBlock';
import { DividerBlock } from './DividerBlock';
import { SpacerBlock } from './SpacerBlock';
import { RenderBlock } from './RenderBlock';
import { toStyle } from '../utils';

interface RenderBlockElementProps {
  block: Block;
  data: DocumentData;
  unit?: 'px'|'pt'|'mm'|'in';
}

function ContainerBlock({ block, data, unit = 'px' }: { block: any; data: DocumentData; unit?: 'px'|'pt'|'mm'|'in' }) {
  const children = Array.isArray(block.children) ? block.children : [];
  const layout = block.layout ?? 'stack';
  const gap = typeof block.gap === 'number' ? block.gap : 8;
  const cols = layout === 'stack' ? 1 : Math.max(1, Math.min(4, Number(block.columns) || 2));
  const widths = Array.isArray(block.columnWidths) && block.columnWidths.length === cols ? block.columnWidths : Array(cols).fill(1);
  const total = widths.reduce((a: number, b: number) => a + (Number(b) || 1), 0) || 1;
  const isStack = layout === 'stack';
  return (
    <RenderBlock block={block}>
      <div style={{ display: 'flex', flexDirection: isStack ? 'column' : 'row', flexWrap: isStack ? 'nowrap' : 'wrap', gap: `${gap}px`, alignItems: 'flex-start', ...toStyle(block.style, unit) }}>
        {children.map((child: Block, idx: number) => {
          const w = isStack ? '100%' : `calc(${((Number(widths[idx]) || 1) / total) * 100}% - ${(gap * (cols - 1)) / cols}px)`;
          return (
            <div key={(child as any).id ?? idx} style={{ width: w, minWidth: 0 }}>
              <RenderBlockElement block={child} data={data} unit={unit} />
            </div>
          );
        })}
      </div>
    </RenderBlock>
  );
}

/**
 * Dispatches a validated block to the correct renderer. Unknown block types
 * render nothing (safe fallback). This keeps the renderer separate from
 * editor-specific UI components.
 */
export function RenderBlockElement({ block, data, unit = 'px' }: RenderBlockElementProps) {
  switch (block.type) {
    case 'text':
      return <TextBlock key={block.id} block={block as any} data={data} unit={unit} />;
    case 'image':
      return <ImageBlock key={block.id} block={block as any} data={data} unit={unit} />;
    case 'table':
      return <TableBlock key={block.id} block={block as any} data={data} unit={unit} />;
    case 'divider':
      return <DividerBlock key={block.id} block={block as any} unit={unit} />;
    case 'spacer':
      return <SpacerBlock key={block.id} block={block as any} unit={unit} />;
    case 'container':
      return <ContainerBlock key={(block as any).id} block={block as any} data={data} unit={unit} />;
    default:
      return null;
  }
}
