'use client';

import {
  closestCorners,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, useSortable } from '@dnd-kit/sortable';
import React from 'react';
import { Copy as CopyIcon, Layout, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { BlockRenderer } from './BlockRenderer';

interface BlockItem {
  id: string;
  type: 'text' | 'image' | 'table' | 'divider' | 'spacer' | 'container';
  children?: BlockItem[]; layout?: string; layoutColumns?: number; columnWidths?: number[]; gap?: number;
  content?: string;
  binding?: string;
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  columns?: Array<{ id: string; header: string; key: string }>;
  rows?: string[][];
  repeat?: string;
  style?: Record<string, string | number | boolean>;
  visible?: boolean;
}

interface SectionItem {
  id: string;
  name: string;
  blocks: BlockItem[];
  style?: Record<string, string | number | boolean>;
}

interface DocumentCanvasProps {
  sections: SectionItem[];
  selectedBlockId: string | null;
  selectedSectionId: string | null;
  onBlockSelect: (blockId: string | null, sectionId: string | null) => void;
  onAddBlock: (sectionId: string, blockType: BlockItem['type']) => void;
  onDeleteBlock: (sectionId: string, blockId: string) => void;
  onDuplicateBlock: (sectionId: string, blockId: string) => void;
  onAddSection: () => void;
  onDeleteSection: (sectionId: string) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onRenameSection?: (sectionId: string, name: string) => void;
  onSectionReorder: (activeId: string, overId: string | null) => void;
  onBlockReorder: (sectionId: string, activeId: string, overId: string | null) => void;
}

interface SortableBlockProps {
  block: BlockItem;
  sectionId: string;
  selected: boolean;
  onSelect: () => void;
  onDelete: (sectionId: string, blockId: string) => void;
  onDuplicate: (sectionId: string, blockId: string) => void;
}

interface SortableSectionProps {
  section: SectionItem;
  selected: boolean;
  selectedBlockId: string | null;
  onSelect: () => void;
  onSelectBlock: (blockId: string) => void;
  onDelete: (sectionId: string) => void;
  onDuplicate?: (sectionId: string) => void;
  onRename?: (sectionId: string, name: string) => void;
  onDeleteBlock: (sectionId: string, blockId: string) => void;
  onDuplicateBlock: (sectionId: string, blockId: string) => void;
}

function SortableBlock({
  block,
  sectionId,
  selected,
  onSelect,
  onDelete,
  onDuplicate,
}: SortableBlockProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: block.id,
    data: { type: 'block', sectionId, blockType: block.type },
  });

  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group flex items-center gap-2 rounded-lg border p-2 transition-all duration-200',
        selected
          ? 'border-primary bg-primary/10 shadow-sm'
          : 'border-transparent hover:border-border',
      )}
    >
      <span
        {...attributes}
        {...listeners}
        role="button"
        aria-label={`Drag ${block.type} block`}
        className="cursor-grab text-muted-foreground active:cursor-grabbing"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="9" cy="5" r="1.6" />
          <circle cx="15" cy="5" r="1.6" />
          <circle cx="9" cy="12" r="1.6" />
          <circle cx="15" cy="12" r="1.6" />
          <circle cx="9" cy="19" r="1.6" />
          <circle cx="15" cy="19" r="1.6" />
        </svg>
      </span>
      <div className="min-w-0 flex-1" onClick={onSelect}>
        <BlockRenderer block={block} selected={selected} onSelect={onSelect} />
      </div>
      <div className="flex items-center gap-1">
        <Button
          size="icon"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            onDuplicate(sectionId, block.id);
          }}
          aria-label="Duplicate block"
          className="size-7"
        >
          <CopyIcon className="size-3" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            onDelete(sectionId, block.id);
          }}
          aria-label="Delete block"
          className="size-7 text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="size-3" />
        </Button>
      </div>
    </div>
  );
}

function SortableSection({
  section,
  selected,
  selectedBlockId,
  onSelect,
  onSelectBlock,
  onDelete,
  onDuplicate,
  onRename,
  onDeleteBlock,
  onDuplicateBlock,
}: SortableSectionProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: section.id,
    data: { type: 'section' },
  });

  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        'mb-4 overflow-hidden rounded-xl transition-all duration-200',
        selected ? 'border-primary ring-1 ring-primary/30' : 'border-border',
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b bg-muted/40 p-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            {...attributes}
            {...listeners}
            role="button"
            aria-label={`Drag ${section.name}`}
            className="cursor-grab text-muted-foreground active:cursor-grabbing"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="9" cy="5" r="1.6" />
              <circle cx="15" cy="5" r="1.6" />
              <circle cx="9" cy="12" r="1.6" />
              <circle cx="15" cy="12" r="1.6" />
              <circle cx="9" cy="19" r="1.6" />
              <circle cx="15" cy="19" r="1.6" />
            </svg>
          </span>
          <Layout className="size-4 shrink-0 text-muted-foreground" />
          <input
            value={section.name}
            onChange={(e)=>onRename?.(section.id, e.target.value)}
            onClick={onSelect}
            className={cn('h-7 min-w-0 flex-1 rounded border bg-background px-2 text-xs font-medium', selected ? 'text-primary border-primary/40' : 'text-foreground')}
          />
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" onClick={(e)=>{e.stopPropagation(); onDuplicate?.(section.id);}} aria-label="Duplicate section" className="size-7"><CopyIcon className="size-3" /></Button>
          <Button size="icon" variant="ghost" onClick={(e)=>{e.stopPropagation(); onDelete(section.id);}} aria-label="Delete section" className="size-7 text-destructive hover:bg-destructive/10"><Trash2 className="size-3" /></Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 p-3">
        <button
          type="button"
          onClick={onSelect}
          className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        >
          <Plus className="size-3" /> Add a block from the library to this section
        </button>
        <SortableContext items={section.blocks.map((block) => block.id)}>
          {section.blocks.map((block) => (
            <SortableBlock
              key={block.id}
              block={block}
              sectionId={section.id}
              selected={selectedBlockId === block.id}
              onSelect={() => onSelectBlock(block.id)}
              onDelete={onDeleteBlock}
              onDuplicate={onDuplicateBlock}
            />
          ))}
        </SortableContext>
        <div className="flex h-8 items-center justify-center rounded-lg border-2 border-dashed text-xs text-muted-foreground">
          Choose a block in the library to add it here
        </div>
      </CardContent>
    </Card>
  );
}

export function DocumentCanvas({
  sections,
  selectedBlockId,
  selectedSectionId,
  onBlockSelect,
  onAddBlock: _onAddBlock,
  onDeleteBlock,
  onDuplicateBlock,
  onAddSection,
  onDeleteSection,
  onSectionReorder,
  onBlockReorder,
}: DocumentCanvasProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const [draggedItem, setDraggedItem] = React.useState<{
    id: string;
    type: 'block' | 'section';
    sectionId?: string;
    blockType?: BlockItem['type'];
  } | null>(null);

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { type?: string; sectionId?: string; blockType?: BlockItem['type'] }
      | undefined;
    const id = String(event.active.id);

    if (data?.type === 'section') {
      setDraggedItem({ id, type: 'section' });
      return;
    }
    if (data?.sectionId) {
      setDraggedItem({
        id,
        type: 'block',
        sectionId: data.sectionId,
        blockType: data.blockType,
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const item = draggedItem;
    setDraggedItem(null);

    if (!active || !over || !item) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    if (item.type === 'section') {
      onSectionReorder(activeId, overId);
    } else if (item.sectionId) {
      onBlockReorder(item.sectionId, activeId, overId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggedItem(null)}
    >
      <div className="relative flex-1 overflow-auto bg-muted/30 p-4 sm:p-8">
        <div className="relative mx-auto w-full max-w-[210mm] overflow-hidden border border-border bg-white shadow-[0_20px_60px_rgba(55,75,40,0.14)]">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-x-0 top-0 h-4 border-b bg-muted/70" />
            <div className="absolute inset-x-0 bottom-0 h-4 border-t bg-muted/70" />
            <div className="absolute inset-y-0 left-0 w-4 border-r bg-muted/70" />
            <div className="absolute inset-y-0 right-0 w-4 border-l bg-muted/70" />
          </div>

          <div className="min-h-full p-5">
            <SortableContext items={sections.map((section) => section.id)}>
              {sections.map((section) => (
                <SortableSection
                  key={section.id}
                  section={section}
                  selected={selectedSectionId === section.id}
                  selectedBlockId={selectedBlockId}
                  onSelect={() => onBlockSelect(null, section.id)}
                  onSelectBlock={(blockId) => onBlockSelect(blockId, section.id)}
                  onDelete={onDeleteSection}
                  onDeleteBlock={onDeleteBlock}
                  onDuplicateBlock={onDuplicateBlock}
                />
              ))}
            </SortableContext>

            <div className="mt-8 flex items-center justify-center">
              <Button size="sm" variant="outline" onClick={onAddSection} className="text-xs">
                <Plus className="mr-1 size-3" /> Add section
              </Button>
            </div>
          </div>
        </div>

        {draggedItem && (
          <DragOverlay>
            <div className="flex items-center gap-2 rounded-md border border-dashed bg-card p-2 shadow-lg">
              <span className="text-sm font-medium">
                {draggedItem.type === 'section' ? 'Section' : draggedItem.blockType ?? 'Block'}
              </span>
            </div>
          </DragOverlay>
        )}
      </div>
    </DndContext>
  );
}
