'use client';

import React from 'react';
import { RenderBlock } from './RenderBlock';

interface SpacerBlockProps {
  block: {
    id: string;
    height?: number;
    style?: Record<string, string | number | boolean>;
    visible?: boolean;
  };
  unit?: 'px'|'pt'|'mm'|'in';
}

/**
 * Renders a vertical spacer of configurable height.
 */
export function SpacerBlock({ block, unit = 'px' }: SpacerBlockProps) {
  return (
    <RenderBlock block={block} unit={unit}>
      <div
        className="w-full"
        style={{
          height: typeof block.height === 'number' ? `${block.height * (unit==='pt'?(96/72):unit==='mm'?(96/25.4):unit==='in'?96:1)}px` : '16px',
        }}
      />
    </RenderBlock>
  );
}
