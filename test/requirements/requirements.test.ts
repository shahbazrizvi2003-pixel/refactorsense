import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseRequirements } from '../../src/requirements/parser';
const json=readFileSync('samples/requirements/hospital.json','utf8');
const md=readFileSync('samples/requirements/hospital.md','utf8');
describe('requirements ingestion',()=>{
 it('normalizes equivalent formats',()=>expect(parseRequirements(json,'json')).toEqual(parseRequirements(md,'md')));
 it('rejects malformed JSON',()=>expect(()=>parseRequirements('{','json')).toThrow());
 it('rejects duplicate IDs',()=>{const p=JSON.parse(json);p.requirements.push(p.requirements[0]);expect(()=>parseRequirements(JSON.stringify(p),'json')).toThrow();});
 it('rejects unknown modules',()=>{const p=JSON.parse(json);p.requirements[0].moduleId='missing';expect(()=>parseRequirements(JSON.stringify(p),'json')).toThrow();});
 it('accepts missing optional actors',()=>{const p=JSON.parse(json);delete p.actors;expect(parseRequirements(JSON.stringify(p),'json').actors).toEqual([]);});
});
