'use client';

import React from 'react';
import type { DocumentData } from '@sparelab/contracts';
import { resolveBindingText, resolveText } from '@sparelab/contracts';
import { RenderBlock } from './RenderBlock';

interface TextBlockProps {
  block: {
    id: string;
    content: string;
    binding?: string;
    style?: Record<string, string | number | boolean>;
    visible?: boolean;
  };
  data: DocumentData;
  unit?: 'px'|'pt'|'mm'|'in';
}

/**
 * Renders a text block. Content is text-only (never HTML) and bindings are
 * resolved against the supplied document data. Escaped for safe display.
 */
export function TextBlock({ block, data, unit = 'px' }: TextBlockProps) {
  const text = block.binding
    ? resolveBindingText(data, block.binding)
    : resolveText(data, block.content);

  return (
    <RenderBlock block={block} unit={unit}>
      <div style={{ whiteSpace: 'pre-wrap' }}>{text}</div>
    </RenderBlock>
  );
}
