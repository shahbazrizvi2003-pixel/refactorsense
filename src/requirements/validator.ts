import { kinds, ProjectRequirements } from './types';
function obj(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Expected object'); return v as Record<string, unknown>; }
function str(v: unknown): string { if (typeof v !== 'string' || !v.trim()) throw new Error('Expected nonempty string'); return v.trim(); }
function arr(v: unknown): unknown[] { if (v === undefined) return []; if (!Array.isArray(v)) throw new Error('Expected array'); return v; }
export function validate(v: unknown): ProjectRequirements {
 const p = obj(v); const ids = new Set<string>();
 const id = (v: unknown) => { const s = str(v); if (!/^[A-Za-z0-9_-]+$/.test(s) || ids.has(s)) throw new Error('Invalid or duplicate ID: '+s); ids.add(s); return s; };
 const named = (v: unknown) => arr(v).map(x => { const o=obj(x); return {id:id(o.id),name:str(o.name),description:o.description===undefined?'':str(o.description)}; });
 const actors=named(p.actors), modules=named(p.modules); if (!modules.length) throw new Error('At least one module required');
 const requirements=arr(p.requirements).map(x=>{const o=obj(x); const moduleId=str(o.moduleId); if (!modules.some(m=>m.id===moduleId)) throw new Error('Unknown module: '+moduleId); const kind=kinds.find(k=>k===o.kind); if(!kind) throw new Error('Unknown requirement kind'); return {id:id(o.id),moduleId,kind,text:str(o.text)};});
 if (!requirements.length) throw new Error('At least one requirement required');
 return {name:str(p.name),description:p.description===undefined?'':str(p.description),problemStatement:str(p.problemStatement),actors,modules,requirements};
}
