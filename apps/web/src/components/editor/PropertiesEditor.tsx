'use client';

import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { BindingDropdown } from './BindingDropdown';

const BINDING_REGEX = /^{{/;

interface BlockStyleRowProps {
  label: string;
  styleKey: string;
  style: Record<string, string | number | boolean>;
  onStyleChange: (key: string, value: string | number | boolean | undefined) => void;
  type?: 'text' | 'select' | 'number' | 'color';
  options?: Array<{ label: string; value: string }>;
}

function BlockStyleRow({
  label,
  styleKey,
  style,
  onStyleChange,
  type = 'text',
  options,
}: BlockStyleRowProps) {
  const currentValue = style[styleKey];

  if (type === 'select' && options) {
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">{label}</label>
        <select
          value={String(currentValue ?? '')}
          onChange={(e) => onStyleChange(styleKey, e.target.value === '' ? undefined : e.target.value)}
          className="h-8 w-full rounded-lg border border-input bg-background px-2 py-1 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <option value="">Default</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (type === 'color') {
    return (
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">{label}</label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={typeof currentValue === 'string' ? currentValue : '#000000'}
            onChange={(e) => onStyleChange(styleKey, e.target.value)}
            className="h-8 w-8 rounded-md border-0 bg-transparent p-0 cursor-pointer"
          />
          <input
            type="text"
            value={typeof currentValue === 'string' ? currentValue : ''}
            onChange={(e) => onStyleChange(styleKey, e.target.value || undefined)}
            className="flex-1 h-8 rounded-lg border border-input bg-background px-2 py-1 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            placeholder="hex"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-foreground">{label}</label>
      <input
        type={type === 'number' ? 'number' : 'text'}
        value={typeof currentValue === 'number' ? String(currentValue) : String(currentValue ?? '')}
        onChange={(e) => {
          const val = e.target.value;
          if (type === 'number') {
            onStyleChange(styleKey, val === '' ? undefined : Number(val));
          } else {
            onStyleChange(styleKey, val === '' ? undefined : val);
          }
        }}
        className="h-8 w-full rounded-lg border border-input bg-background px-2 py-1 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
      />
    </div>
  );
}

interface BlockStyleSectionProps {
  style: Record<string, string | number | boolean>;
  onStyleChange: (key: string, value: string | number | boolean | undefined) => void;
}

export function BlockStyleSection({ style, onStyleChange }: BlockStyleSectionProps) {
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Style</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <BlockStyleRow label="Font family" styleKey="fontFamily" style={style} onStyleChange={onStyleChange} type="text" />
        <BlockStyleRow label="Font size" styleKey="fontSize" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Line height" styleKey="lineHeight" style={style} onStyleChange={onStyleChange} type="text" />
        <BlockStyleRow
          label="Text align"
          styleKey="textAlign"
          style={style}
          onStyleChange={onStyleChange}
          type="select"
          options={[
            { label: 'Left', value: 'left' },
            { label: 'Center', value: 'center' },
            { label: 'Right', value: 'right' },
          ]}
        />
        <BlockStyleRow label="Color" styleKey="color" style={style} onStyleChange={onStyleChange} type="color" />
        <BlockStyleRow label="Background" styleKey="backgroundColor" style={style} onStyleChange={onStyleChange} type="color" />
        <BlockStyleRow
          label="Font weight"
          styleKey="fontWeight"
          style={style}
          onStyleChange={onStyleChange}
          type="select"
          options={[
            { label: 'Normal', value: '400' },
            { label: 'Bold', value: '700' },
            { label: 'Light', value: '300' },
          ]}
        />
        <BlockStyleRow label="Padding" styleKey="padding" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Margin" styleKey="margin" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Margin top" styleKey="marginTop" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Border width" styleKey="borderWidth" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Border color" styleKey="borderColor" style={style} onStyleChange={onStyleChange} type="color" />
        <BlockStyleRow label="Border style" styleKey="borderStyle" style={style} onStyleChange={onStyleChange} type="select" options={[{label:'None',value:'none'},{label:'Solid',value:'solid'},{label:'Dashed',value:'dashed'}]} />
        <BlockStyleRow label="X (pos)" styleKey="x" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Y (pos)" styleKey="y" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Width" styleKey="width" style={style} onStyleChange={onStyleChange} type="number" />
        <BlockStyleRow label="Min height" styleKey="minHeight" style={style} onStyleChange={onStyleChange} type="number" />
      </div>
    </div>
  );
}

interface TextBlockPropsProps {
  block: { content?: string; binding?: string; visible?: boolean };
  onUpdate: (updates: Partial<{ content: string; binding: string | undefined; visible: boolean }>) => void;
  bindingOptions?: Array<{label:string; value:string; category:string}>;
}

export function TextBlockProps({
  block,
  onUpdate,
  bindingOptions,
}: TextBlockPropsProps) {
  const [content, setContent] = useState(block.content ?? '');

  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Text</h4>
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground" htmlFor="block-content">
          Content
        </label>
        <textarea
          id="block-content"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            onUpdate({ content: e.target.value });
          }}
          rows={4}
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>
      <BindingDropdown
        value={block.binding}
        onChange={(v) => onUpdate({ binding: v })}
        options={bindingOptions}
      />
      <div className="flex items-center gap-2">
        <input
          id="block-visible"
          type="checkbox"
          checked={block.visible ?? true}
          onChange={(e) => onUpdate({ visible: e.target.checked })}
          className="h-4 w-4 rounded border-border text-primary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <label htmlFor="block-visible" className="text-sm text-foreground">
          Visible
        </label>
      </div>
    </div>
  );
}

interface ImageBlockPropsProps {
  block: { src?: string; alt?: string; width?: number; height?: number; visible?: boolean };
  onUpdate: (updates: Partial<{ src: string; alt: string | undefined; width: number | undefined; height: number | undefined; visible: boolean }>) => void;
  bindingOptions?: Array<{label:string; value:string; category:string}>;
}

export function ImageBlockProps({
  block,
  onUpdate,
  bindingOptions,
}: ImageBlockPropsProps) {
  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Image</h4>
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">
          Image source (URL or {'{{binding}}'})
        </label>
        <input
          value={block.src ?? ''}
          onChange={(e) => onUpdate({ src: e.target.value || undefined })}
          className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>
      <BindingDropdown
        value={block.src && BINDING_REGEX.test(block.src) ? block.src : undefined}
        onChange={(v) => onUpdate({ src: v })}
        options={bindingOptions}
      />
      <div className="space-y-1">
        <label className="text-xs font-medium text-foreground">Alt text</label>
        <input
          value={block.alt ?? ''}
          onChange={(e) => onUpdate({ alt: e.target.value || undefined })}
          className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <BlockStyleRow
          label="Width"
          styleKey="width"
          style={{ width: block.width as any }}
          onStyleChange={(k, v) => onUpdate({ width: typeof v === 'number' ? v : undefined })}
          type="number"
        />
        <BlockStyleRow
          label="Height"
          styleKey="height"
          style={{ height: block.height as any }}
          onStyleChange={(k, v) => onUpdate({ height: typeof v === 'number' ? v : undefined })}
          type="number"
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          id="image-visible"
          type="checkbox"
          checked={block.visible ?? true}
          onChange={(e) => onUpdate({ visible: e.target.checked })}
          className="h-4 w-4 rounded border-border text-primary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <label htmlFor="image-visible" className="text-sm text-foreground">
          Visible
        </label>
      </div>
    </div>
  );
}

interface TableBlockPropsProps {
  block: { repeat?: string; columns?: Array<{ id: string; header: string; key: string }>; visible?: boolean };
  onUpdate: (updates: Partial<{ repeat: string | undefined; visible: boolean; columns?: Array<{ id: string; header: string; key: string }>; rows?: string[][] }>) => void;
  bindingOptions?: Array<{label:string; value:string; category:string}>;
}

export function TableBlockProps({
  block,
  onUpdate,
  bindingOptions,
}: TableBlockPropsProps) {
  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Table</h4>
      <BindingDropdown
        value={block.repeat}
        onChange={(v) => onUpdate({ repeat: v })}
        options={bindingOptions}
      />
      <div className="space-y-2">
        <div className="flex items-center justify-between"><label className="text-xs font-medium text-foreground">Columns</label><button type="button" className="text-xs text-primary underline" onClick={()=>{const cols=[...(block.columns??[])]; cols.push({id:`col-${crypto.randomUUID()}`, header:`Column ${cols.length+1}`, key:`column${cols.length+1}`}); onUpdate({columns: cols});}}>+ Add</button></div>
        {(block.columns??[]).map((col, idx) => (
          <div key={col.id} className="rounded border p-2 space-y-1">
            <div className="flex gap-1"><input className="h-7 flex-1 rounded border px-2 text-[11px]" value={col.header} onChange={e=>{const cols=[...(block.columns??[])]; cols[idx]={...col, header:e.target.value}; onUpdate({columns: cols});}} placeholder="Header" />
            <button type="button" className="text-[11px] px-1 border rounded" onClick={()=>{const cols=[...(block.columns??[])]; if(idx>0){[cols[idx-1],cols[idx]]=[cols[idx],cols[idx-1]]; onUpdate({columns:cols});}}}>↑</button>
            <button type="button" className="text-[11px] px-1 border rounded" onClick={()=>{const cols=[...(block.columns??[])]; if(idx<cols.length-1){[cols[idx+1],cols[idx]]=[cols[idx],cols[idx+1]]; onUpdate({columns:cols});}}}>↓</button>
            <button type="button" className="text-[11px] px-1 border rounded text-destructive" onClick={()=>{const cols=(block.columns??[]).filter((_,i)=>i!==idx); onUpdate({columns: cols.length?cols:[{id:'col-1',header:'Column 1',key:'column1'}]});}}>✕</button></div>
            <input className="h-7 w-full rounded border px-2 text-[11px] font-mono" value={col.key} onChange={e=>{const cols=[...(block.columns??[])]; cols[idx]={...col, key:e.target.value}; onUpdate({columns: cols});}} placeholder="field key (e.g. description)" />
          </div>
        ))}
      </div>
      {!(block as any).repeat && (
        <div className="space-y-2">
          <div className="flex items-center justify-between"><label className="text-xs font-medium text-foreground">Rows</label><button type="button" className="text-xs text-primary underline" onClick={()=>{const cols=(block.columns??[]); const rows=[...(((block as any).rows)??[])]; rows.push(cols.map(()=>'')); onUpdate({rows} as any);}}>+ Add row</button></div>
          {(((block as any).rows)??[]).map((row:string[], rIdx:number)=>(
            <div key={rIdx} className="rounded border p-2 space-y-1">
              <div className="flex items-center justify-between"><span className="text-[11px] text-muted-foreground">Row {rIdx+1}</span><button type="button" className="text-[11px] text-destructive" onClick={()=>{const rows=[...(((block as any).rows)??[])].filter((_:any,i:number)=>i!==rIdx); onUpdate({rows} as any);}}>Delete</button></div>
              {(block.columns??[]).map((col, cIdx)=>(
                <input key={col.id} className="h-7 w-full rounded border px-2 text-[11px]" value={row?.[cIdx] ?? ''} placeholder={col.header || col.key} onChange={e=>{const rows=[...(((block as any).rows)??[])].map((r:any)=>Array.isArray(r)?[...r]:[]); if(!rows[rIdx]) rows[rIdx]=[]; rows[rIdx][cIdx]=e.target.value; onUpdate({rows} as any);}} />
              ))}
            </div>
          ))}
          <p className="text-[11px] text-muted-foreground">Static rows are used when no repeat binding is set.</p>
        </div>
      )}
      <div className="flex items-center gap-2">
        <input
          id="table-visible"
          type="checkbox"
          checked={block.visible ?? true}
          onChange={(e) => onUpdate({ visible: e.target.checked })}
          className="h-4 w-4 rounded border-border text-primary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <label htmlFor="table-visible" className="text-sm text-foreground">
          Visible
        </label>
      </div>
    </div>
  );
}

interface SectionBlockPropsProps {
  style: Record<string, string | number | boolean>;
  onStyleChange: (key: string, value: string | number | boolean | undefined) => void;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
}

export function SectionBlockProps({
  style,
  onStyleChange,
  visible,
  onVisibleChange,
}: SectionBlockPropsProps) {
  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Section</h4>
      <BlockStyleSection style={style} onStyleChange={onStyleChange} />
      <div className="flex items-center gap-2">
        <input
          id="section-visible"
          type="checkbox"
          checked={visible ?? true}
          onChange={(e) => onVisibleChange(e.target.checked)}
          className="h-4 w-4 rounded border-border text-primary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <label htmlFor="section-visible" className="text-sm text-foreground">
          Visible
        </label>
      </div>
    </div>
  );
}

interface PageSettingsPropsProps {
  page: { size: string; orientation: string; margins: Record<string, number> };
  onPageChange: (updates: Partial<{ size: string; orientation: string; margins: Record<string, number> }>) => void;
}

export function PageSettingsSection({
  page,
  onPageChange,
}: PageSettingsPropsProps) {
  const p: any = page as any;
  return (
    <div className="space-y-4">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Page settings</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Page size</label>
          <select
            value={page.size}
            onChange={(e) => onPageChange({ size: e.target.value } as any)}
            className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <option value="A4">A4</option>
            <option value="A3">A3</option>
            <option value="A5">A5</option>
            <option value="Letter">Letter</option>
            <option value="Legal">Legal</option>
            <option value="Custom">Custom</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Orientation</label>
          <select
            value={page.orientation}
            onChange={(e) => onPageChange({ orientation: e.target.value } as any)}
            className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-foreground">Unit</label>
          <select value={p.unit ?? 'px'} onChange={(e)=>onPageChange({ ...( {unit: e.target.value} as any) })} className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option value="px">px</option><option value="pt">pt</option><option value="mm">mm</option><option value="in">in</option>
          </select>
        </div>
        <div className="space-y-1"><label className="text-xs font-medium text-foreground">Custom width</label><input type="number" value={p.width ?? ''} onChange={(e)=>onPageChange({ ...( {width: e.target.value===''?undefined:Number(e.target.value)} as any) })} className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" /></div>
        <div className="space-y-1"><label className="text-xs font-medium text-foreground">Custom height</label><input type="number" value={p.height ?? ''} onChange={(e)=>onPageChange({ ...( {height: e.target.value===''?undefined:Number(e.target.value)} as any) })} className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        {['top', 'right', 'bottom', 'left'].map((side) => (
          <div key={side} className="space-y-1">
            <label className="text-xs font-medium text-foreground">{side} margin</label>
            <input
              type="number"
              value={page.margins[side] ?? 20}
              onChange={(e) => {
                const val = e.target.value === '' ? undefined : Number(e.target.value);
                onPageChange({ margins: { ...page.margins, [side]: val ?? 20 } } as any);
              }}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface PropertiesEditorProps {
  selectedBlockId: string | null;
  selectedSectionId: string | null;
  blocks: Record<string, { type: string; content?: string; binding?: string; src?: string; alt?: string; width?: number; height?: number; columns?: any[]; repeat?: string; style?: Record<string, string | number | boolean>; visible?: boolean }>;
  sections: Record<string, { style?: Record<string, string | number | boolean>; visible?: boolean }>;
  page: { size: string; orientation: string; margins: Record<string, number> };
  onBlockUpdate: (blockId: string, updates: any) => void;
  onSectionUpdate: (sectionId: string, updates: any) => void;
  onPageUpdate: (updates: any) => void;
  pageSettingsOpen?: boolean;
  bindingOptions?: Array<{label:string; value:string; category:string}>;
  embedded?: boolean;
}

/**
 * Right panel properties editor. Shows editable properties for the selected
 * block or section, plus page-level settings.
 */
export function PropertiesEditor({
  selectedBlockId,
  selectedSectionId,
  blocks,
  sections,
  page,
  onBlockUpdate,
  onSectionUpdate,
  onPageUpdate,
  pageSettingsOpen = false,
  bindingOptions,
  embedded = false,
}: PropertiesEditorProps) {
  const Wrap:any = ({children, title}:{children:any; title:string}) => embedded ? (
      <div className="space-y-4"><h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>{children}</div>
    ) : (
      <aside className="flex h-full w-full shrink-0 flex-col border-l bg-card/80 backdrop-blur-xl lg:w-64 xl:w-72">
        <div className="border-b p-4"><h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2></div>
        <div className="flex-1 space-y-6 overflow-y-auto p-4">{children}</div>
      </aside>
    );

  if (selectedBlockId && blocks[selectedBlockId]) {
    const block = blocks[selectedBlockId];
    return (
      <Wrap title="Block properties">
          <span className="rounded-lg bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground">
            {block.type.charAt(0).toUpperCase() + block.type.slice(1)} block
          </span>
          {block.type === 'text' && (
            <TextBlockProps
              block={{ content: block.content, binding: block.binding, visible: block.visible }}
              onUpdate={(updates) => onBlockUpdate(selectedBlockId, updates)}
              bindingOptions={bindingOptions}
            />
          )}
          {block.type === 'image' && (
            <ImageBlockProps
              block={{ src: block.src, alt: block.alt, width: block.width, height: block.height, visible: block.visible }}
              onUpdate={(updates) => onBlockUpdate(selectedBlockId, updates)}
              bindingOptions={bindingOptions}
            />
          )}
          {block.type === 'table' && (
            <TableBlockProps
              block={{ repeat: block.repeat, columns: block.columns, visible: block.visible }}
              onUpdate={(updates) => onBlockUpdate(selectedBlockId, updates)}
              bindingOptions={bindingOptions}
            />
          )}
          {block.type === 'container' && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Layout container</h4>
              <label className="space-y-1 block"><span className="text-xs font-medium">Layout</span>
                <select className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs" value={(block as any).layout ?? 'columns'} onChange={e=>onBlockUpdate(selectedBlockId,{layout:e.target.value as any})}>
                  <option value="stack">Stack</option><option value="row">Row</option><option value="columns">Columns</option>
                </select></label>
              <label className="space-y-1 block"><span className="text-xs font-medium">Columns</span><input type="number" min={1} max={4} className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs" value={(block as any).columns ?? 2} onChange={e=>onBlockUpdate(selectedBlockId,{columns: Number(e.target.value)||2})} /></label>
              <label className="space-y-1 block"><span className="text-xs font-medium">Gap (px)</span><input type="number" min={0} className="h-8 w-full rounded-lg border border-input bg-background px-2 text-xs" value={(block as any).gap ?? 8} onChange={e=>onBlockUpdate(selectedBlockId,{gap: Number(e.target.value)||0})} /></label>
              <p className="text-[11px] text-muted-foreground">Column width ratios and nested children are supported in config; advanced editing can be done via JSON for now.</p>
            </div>
          )}
          <BlockStyleSection
            style={block.style ?? {}}
            onStyleChange={(key, value) =>
              onBlockUpdate(selectedBlockId, { style: { ...block.style, [key]: value } })
            }
          />
      </Wrap>
    );
  }

  if (selectedSectionId && sections[selectedSectionId]) {
    const section = sections[selectedSectionId];
    return (
      <Wrap title="Section properties">
          <SectionBlockProps
            style={section.style ?? {}}
            visible={section.visible ?? true}
            onStyleChange={(key, value) =>
              onSectionUpdate(selectedSectionId, { style: { ...section.style, [key]: value } })
            }
            onVisibleChange={(visible) =>
              onSectionUpdate(selectedSectionId, { visible })
            }
          />
          <PageSettingsSection
            page={page}
            onPageChange={onPageUpdate}
          />
      </Wrap>
    );
  }

  return (
    <Wrap title={pageSettingsOpen ? 'Page settings' : 'Properties'}>
      {pageSettingsOpen ? (
        <PageSettingsSection page={page} onPageChange={onPageUpdate} />
      ) : (
        <div className="flex flex-col items-center justify-center p-4 text-center text-muted-foreground">
          <SlidersHorizontal className="size-8 opacity-40" />
          <p className="mt-2 text-sm">Select a block or section to edit properties</p>
          <p className="mt-1 text-xs">Use the toolbar to open page settings.</p>
        </div>
      )}
    </Wrap>
  );
}
