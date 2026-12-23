'use client';
import type { TemplateField } from '@sparelab/contracts';
import { Button } from '@/components/ui/button';

function get(obj:any, path:string){ return path.split('.').reduce((a,k)=> (a && typeof a==='object')?a[k]:undefined, obj); }
function set(obj:any, path:string, value:any){ const parts=path.split('.'); const next={...(obj||{})}; let cur:any=next; for(let i=0;i<parts.length-1;i++){ const k=parts[i]; cur[k] = (cur[k] && typeof cur[k]==='object' && !Array.isArray(cur[k])) ? {...cur[k]} : {}; cur=cur[k]; } cur[parts[parts.length-1]] = value; return next; }

export function DocumentDataForm({ fields, data, onChange }: { fields: TemplateField[]; data: any; onChange:(d:any)=>void }) {
  const update=(key:string, value:any)=> onChange(set(data||{}, key, value));
  return (
    <div className="space-y-3">
      {fields.length===0 && <p className="text-xs text-muted-foreground">No custom fields defined. Add fields in the Fields tab, or use JSON mode.</p>}
      {fields.map((f)=>{
        const v = get(data, f.key) ?? f.defaultValue ?? '';
        const id = `df-${f.id}`;
        const common = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
        return (
          <div key={f.id} className="space-y-1">
            <label htmlFor={id} className="text-xs font-medium text-foreground">{f.label}{f.required?' *':''}</label>
            {f.type==='multiline' ? (
              <textarea id={id} className={common} rows={3} value={String(v ?? '')} placeholder={f.placeholder} onChange={e=>update(f.key, e.target.value)} />
            ) : f.type==='number' || f.type==='currency' ? (
              <input id={id} type="number" className={common} value={v === '' ? '' : Number(v)} placeholder={f.placeholder} onChange={e=>update(f.key, e.target.value===''?undefined:Number(e.target.value))} />
            ) : f.type==='date' ? (
              <input id={id} type="date" className={common} value={String(v ?? '')} onChange={e=>update(f.key, e.target.value||undefined)} />
            ) : f.type==='boolean' ? (
              <label className="flex items-center gap-2 text-sm"><input id={id} type="checkbox" checked={!!v} onChange={e=>update(f.key, e.target.checked)} />{f.placeholder || 'Enabled'}</label>
            ) : f.type==='dropdown' ? (
              <select id={id} className={common} value={String(v ?? '')} onChange={e=>update(f.key, e.target.value||undefined)}>
                <option value="">Select...</option>
                {(f.options??[]).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : f.type==='image' ? (
              <input id={id} className={common} value={String(v ?? '')} placeholder={f.placeholder || 'https://...'} onChange={e=>update(f.key, e.target.value||undefined)} />
            ) : (
              <input id={id} className={common} value={String(v ?? '')} placeholder={f.placeholder} onChange={e=>update(f.key, e.target.value)} />
            )}
            {f.description && <p className="text-[11px] text-muted-foreground">{f.description}</p>}
          </div>
        );
      })}
    </div>
  );
}
