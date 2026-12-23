'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { TemplateField } from '@sparelab/contracts';

const TYPES: Array<{value: TemplateField['type']; label:string}> = [
  {value:'text',label:'Text'},
  {value:'multiline',label:'Multiline text'},
  {value:'number',label:'Number'},
  {value:'currency',label:'Currency'},
  {value:'date',label:'Date'},
  {value:'boolean',label:'Boolean'},
  {value:'dropdown',label:'Dropdown'},
  {value:'image',label:'Image (URL)'},
];

function slugify(label:string){
  return label.trim().replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'').replace(/^([0-9])/,'_$1') || 'field';
}

export function FieldManager({ fields, onChange }: { fields: TemplateField[]; onChange: (fields: TemplateField[]) => void }) {
  const [draft, setDraft] = useState<TemplateField>({ id: '', label:'', key:'', type:'text', required:false });
  const keys = useMemo(()=>new Set(fields.map(f=>f.key)),[fields]);

  const add = () => {
    const label = draft.label.trim();
    const key = (draft.key || slugify(label)).trim();
    if(!label || !key) return;
    if(!/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(key)) { alert('Invalid field key. Use letters/numbers/underscore, dot for nesting.'); return; }
    if(keys.has(key)) { alert('Field key already exists.'); return; }
    onChange([...fields, { ...draft, id: `field-${crypto.randomUUID()}`, label, key }]);
    setDraft({ id:'', label:'', key:'', type:'text', required:false });
  };

  const update = (id:string, patch: Partial<TemplateField>) => {
    onChange(fields.map(f=>f.id===id?{...f,...patch}:f));
  };
  const remove = (id:string) => {
    const f = fields.find(x=>x.id===id);
    if(!f) return;
    if(!confirm(`Delete field "${f.label}" (${f.key})? Bindings using {{${f.key}}} will need updating.`)) return;
    onChange(fields.filter(x=>x.id!==id));
  };
  const move = (id:string, dir:-1|1) => {
    const idx = fields.findIndex(f=>f.id===id); if(idx<0) return;
    const j = idx+dir; if(j<0||j>=fields.length) return;
    const next=[...fields]; const [m]=next.splice(idx,1); next.splice(j,0,m); onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Custom fields</h3>
        <span className="text-[11px] text-muted-foreground">{fields.length}</span>
      </div>
      <div className="space-y-2 rounded-lg border p-3">
        <div className="grid gap-2">
          <input className="h-8 rounded-lg border px-2 text-xs" placeholder="Field label (e.g. Vehicle VIN)" value={draft.label} onChange={e=>{const label=e.target.value; setDraft(d=>({...d,label, key: d.key || slugify(label)}));}} />
          <input className="h-8 rounded-lg border px-2 text-xs font-mono" placeholder="field_key" value={draft.key} onChange={e=>setDraft(d=>({...d,key:e.target.value}))} />
          <div className="grid grid-cols-2 gap-2">
            <select className="h-8 rounded-lg border px-2 text-xs" value={draft.type} onChange={e=>setDraft(d=>({...d,type:e.target.value as any}))}>
              {TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!draft.required} onChange={e=>setDraft(d=>({...d,required:e.target.checked}))}/>Required</label>
          </div>
          <input className="h-8 rounded-lg border px-2 text-xs" placeholder="Placeholder (optional)" value={draft.placeholder??''} onChange={e=>setDraft(d=>({...d,placeholder:e.target.value||undefined}))} />
          <input className="h-8 rounded-lg border px-2 text-xs" placeholder="Default value (optional)" value={draft.defaultValue as any ??''} onChange={e=>setDraft(d=>({...d,defaultValue:e.target.value||undefined}))} />
          <Button size="sm" type="button" onClick={add}>Add field</Button>
        </div>
      </div>
      <div className="space-y-2 max-h-64 overflow-auto">
        {fields.map((f, i)=>(
          <div key={f.id} className="rounded-lg border p-2 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><div className="text-xs font-medium truncate">{f.label}{f.required?' *':''}</div><div className="text-[11px] text-muted-foreground font-mono truncate">{`{{${f.key}}}`} · {f.type}</div></div>
              <div className="flex items-center gap-1">
                <button type="button" className="text-[11px] px-1 border rounded" onClick={()=>move(f.id,-1)} disabled={i===0}>↑</button>
                <button type="button" className="text-[11px] px-1 border rounded" onClick={()=>move(f.id,1)} disabled={i===fields.length-1}>↓</button>
                <button type="button" className="text-[11px] px-1 border rounded text-destructive" onClick={()=>remove(f.id)}>✕</button>
              </div>
            </div>
            <input className="h-7 w-full rounded border px-2 text-[11px]" value={f.label} onChange={e=>update(f.id,{label:e.target.value})} />
          </div>
        ))}
        {fields.length===0 && <p className="text-xs text-muted-foreground">No custom fields yet. Add fields to bind content and generate a data form.</p>}
      </div>
    </div>
  );
}
