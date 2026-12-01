'use client';

import {
  AlignLeft,
  Copy,
  FileText,
  Image as ImageIcon,
  Layout,
  Minus,
  Plus,
  Table,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface BlockLibraryItem {
  id: string;
  type: 'text' | 'image' | 'table' | 'divider' | 'spacer' | 'section';
  label: string;
  category: string;
  icon: React.ReactNode;
  description: string;
}

interface BlockLibraryProps {
  onAddBlock: (blockType: Exclude<BlockLibraryItem['type'], 'section'>) => void;
  onAddSection?: () => void;
}

const BLOCKS: BlockLibraryItem[] = [
  {
    id: 'block-text',
    type: 'text',
    label: 'Text',
    category: 'Content',
    icon: <FileText className="size-4" />,
    description: 'Rich text with optional dynamic binding',
  },
  {
    id: 'block-image',
    type: 'image',
    label: 'Image',
    category: 'Content',
    icon: <ImageIcon className="size-4" />,
    description: 'Image from URL or dynamic binding',
  },
  {
    id: 'block-table',
    type: 'table',
    label: 'Table',
    category: 'Content',
    icon: <Table className="size-4" />,
    description: 'Data table with column definitions',
  },
  {
    id: 'block-repeating-table',
    type: 'table',
    label: 'Repeating Table',
    category: 'Content',
    icon: <Table className="size-4" />,
    description: 'Table bound to a collection (e.g. items)',
  },
  {
    id: 'block-divider',
    type: 'divider',
    label: 'Divider',
    category: 'Content',
    icon: <Minus className="size-4" />,
    description: 'Horizontal rule between sections',
  },
  {
    id: 'block-spacer',
    type: 'spacer',
    label: 'Spacer',
    category: 'Content',
    icon: <AlignLeft className="size-4" />,
    description: 'Adjustable vertical spacing',
  },
  {
    id: 'block-section',
    type: 'section',
    label: 'Section',
    category: 'Structure',
    icon: <Layout className="size-4" />,
    description: 'Container block group',
  },
  {
    id: 'block-header',
    type: 'section',
    label: 'Header',
    category: 'Structure',
    icon: <Copy className="size-4" />,
    description: 'Page header section',
  },
  {
    id: 'block-footer',
    type: 'section',
    label: 'Footer',
    category: 'Structure',
    icon: <FileText className="size-4" />,
    description: 'Page footer section',
  },
];

const CATEGORY_COLORS: Record<string, string> = {
  Content: 'border-secondary bg-secondary/60 text-secondary-foreground',
  Structure: 'border-accent bg-accent/60 text-accent-foreground',
};

export function BlockLibrary({ onAddBlock, onAddSection }: BlockLibraryProps) {
  const categories = [...new Set(BLOCKS.map((block) => block.category))];

  return (
    <aside className="hidden h-full w-56 shrink-0 flex-col border-r bg-card/80 backdrop-blur-xl lg:flex xl:w-64">
      <div className="border-b p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Block library
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Click a block to add it to the first section.
        </p>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {categories.map((category) => (
          <div key={category} className="space-y-2">
            <h3 className="px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {category}
            </h3>
            {BLOCKS.filter((block) => block.category === category).map((block) => (
              <Button
                key={block.id}
                type="button"
                onClick={() =>
                  block.type === 'section' ? onAddSection?.() : onAddBlock(block.type)
                }
                variant="ghost"
                className={cn(
                  'h-auto w-full justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm hover:bg-accent/70',
                  CATEGORY_COLORS[block.category],
                )}
                title={block.description}
              >
                <span className="flex items-center gap-2">
                  {block.icon}
                  {block.label}
                </span>
                <Plus className="size-3 opacity-60" />
              </Button>
            ))}
          </div>
        ))}
      </div>
    </aside>
  );
}
