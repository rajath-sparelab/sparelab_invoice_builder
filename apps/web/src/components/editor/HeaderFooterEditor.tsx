'use client';
import { Button } from '@/components/ui/button';
import type { TemplateField } from '@sparelab/contracts';
import { BindingDropdown } from './BindingDropdown';

type Block = any;

function makeBlock(type:string){ const id = (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)); if(type==='text') return {id,type,content:'Text',style:{}}; if(type==='image') return {id,type,src:'',alt:'',style:{}}; if(type==='divider') return {id,type,style:{}}; return {id,type,style:{}}; }

export function HeaderFooterEditor({ title, value, onChange, bindingOptions }: { title:string; value:any; onChange:(v:any)=>void; bindingOptions?: Array<{label:string;value:string;category:string}> }) {
  const hf = value ?? { blocks: [], style: {} };
  const blocks: Block[] = hf.blocks ?? [];
  const updateBlocks = (blocks:any[]) => onChange({ ...hf, blocks });
  const add = (type:string) => updateBlocks([...blocks, makeBlock(type)]);
  const update = (id:string, patch:any) => updateBlocks(blocks.map(b=>b.id===id?{...b,...patch}:b));
  const del = (id:string) => updateBlocks(blocks.filter(b=>b.id!==id));
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</div>
        <div className="flex gap-1 flex-wrap">
          {['text','image','divider'].map(t=><Button key={t} size="sm" variant="outline" onClick={()=>add(t)}>+ {t}</Button>)}
        </div>
      </div>
      {blocks.length===0 && <p className="text-xs text-muted-foreground">No blocks.</p>}
      {blocks.map((b:any)=>(
        <div key={b.id} className="space-y-2 rounded border p-2">
          <div className="flex items-center justify-between"><span className="text-xs font-medium">{b.type}</span><Button size="sm" variant="ghost" className="text-destructive" onClick={()=>del(b.id)}>Delete</Button></div>
          {b.type==='text' && (<>
            <input className="w-full rounded border px-2 py-1 text-xs" value={b.content??''} onChange={e=>update(b.id,{content:e.target.value})} placeholder="Text (use {{binding}})" />
            <BindingDropdown value={b.binding} onChange={v=>update(b.id,{binding:v||undefined})} options={bindingOptions} />
          </>)}
          {b.type==='image' && (<>
            <input className="w-full rounded border px-2 py-1 text-xs" value={b.src??''} onChange={e=>update(b.id,{src:e.target.value})} placeholder="Image URL or {{binding}}" />
            <input className="w-full rounded border px-2 py-1 text-xs" value={b.alt??''} onChange={e=>update(b.id,{alt:e.target.value})} placeholder="Alt text" />
          </>)}
        </div>
      ))}
    </div>
  );
}
