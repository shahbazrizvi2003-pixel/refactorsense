import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateWorkspace } from '../../src/validation/workspace';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import { runGate } from '../../src/gate/gate';
import { validateCasesWithCoverage, type StaticCase } from '../../src/ai/generator';
import type { ProjectRequirements, Requirement } from '../../src/requirements/types';

const root=resolve(__dirname,'../fixtures/batch-inventory');
const fixture=(kind:string,file:string)=>readFileSync(resolve(root,kind,file+'.py'),'utf8').replace(/\r\n/g,'\n');
const project:ProjectRequirements=JSON.parse(readFileSync(resolve(root,'.refactorsense/requirements.json'),'utf8'));
const cases:StaticCase[]=JSON.parse(readFileSync(resolve(root,'.refactorsense/cases.json'),'utf8')).cases;
const removed=new Set(['REQ-02','REQ-10','REQ-15','REQ-21']);
const specs=[
 {name:'product_registration',module:'MOD-PRODUCT',bad:['REQ-01','REQ-04']},
 {name:'stock_management',module:'MOD-STOCK',bad:['REQ-08','REQ-12']},
 {name:'stock_alerts',module:'MOD-ALERT',bad:['REQ-13','REQ-18']},
 {name:'inventory_audit',module:'MOD-AUDIT',bad:['REQ-20','REQ-22']},
];
async function check(src:string,cs:StaticCase[],rs:Requirement[]){
 const tree=await parsePython(src);
 try{expect(tree.rootNode.hasError).toBe(false);return evaluateCandidates(cs,tree.rootNode,rs);}
 finally{tree.delete();}
}
function change(src:string,from:string,to:string):string{
 expect(src).toContain(from);return src.replace(from,to);
}
async function single(src:string,id:string,cs=cases,rs=project.requirements){
 const c=cs.find(c=>c.requirementId===id)!;
 expect(c).toBeDefined();
 return (await check(src,[c],rs))[0].status;
}
describe('Batch 3B actual Inventory catalogue: full workspace paths',()=>{
 for(const spec of specs){
  for(const kind of ['good','bad']){
   it(spec.name+' '+kind+' resolves module and exact rule results',async()=>{
    const result=await validateWorkspace(root,fixture(kind,spec.name),'python',0,0);
    expect(result.context.matchedModuleId).toBe(spec.module);
    expect(result.findings).toHaveLength(6);
    const relevant=cases.filter(c=>c.moduleId===spec.module);
    expect(result.findings.map(f=>f.status)).toEqual(relevant.map(c=>kind==='bad'&&spec.bad.includes(c.requirementId)?'failed':'passed'));
    expect(result.findings.every(f=>f.line>0&&f.sourceVersion===result.sourceVersion)).toBe(true);
    expect(runGate(result.findings,2).allowed).toBe(true); // bad has 4 distinct passes; original policy
   });
  }
 }
 it('cursor coordinates do not change Inventory results',async()=>{
  const src=fixture('good','stock_management');
  const a=await validateWorkspace(root,src,'python',0,0);
  const b=await validateWorkspace(root,src,'python',src.split('\n').length-1,12);
  expect(a.findings.map(f=>[f.ruleId,f.status,f.line])).toEqual(b.findings.map(f=>[f.ruleId,f.status,f.line]));
 });
});
describe('Proposed 20-requirement scope: illustrative subset of saved cases, not new AI generation',()=>{
 const smaller={...project,requirements:project.requirements.filter(r=>!removed.has(r.id))};
 const validated=validateCasesWithCoverage({cases:cases.filter(c=>!removed.has(c.requirementId))},smaller);
 it('retains all original IDs, five per module and 20 total',()=>{
  expect(smaller.requirements).toHaveLength(20);
  expect(validated.cases).toHaveLength(20);
  expect(specs.map(s=>smaller.requirements.filter(r=>r.moduleId===s.module).length)).toEqual([5,5,5,5]);
 });
 for(const spec of specs)for(const kind of ['good','bad']){
  it(spec.name+' '+kind+' with five related cases',async()=>{
   const cs=validated.cases.filter(c=>c.moduleId===spec.module);
   const results=await check(fixture(kind,spec.name),cs,smaller.requirements);
   expect(results.map(f=>f.status)).toEqual(cs.map(c=>kind==='bad'&&spec.bad.includes(c.requirementId)?'failed':'passed'));
   expect(runGate(results,2).allowed).toBe(true); // Bad has three passing cases, unchanged gate threshold
  });
 }
});
describe('New contracts are bounded and do not guess missing identity or side effects',()=>{
 const product=fixture('good','product_registration'),stock=fixture('good','stock_management');
 const alert=fixture('good','stock_alerts'),audit=fixture('good','inventory_audit');
 it('identifier aliases are ambiguous when both spellings are parameters',async()=>{
  expect(await single(change(product,'product_id: str,','product_id: str, product_identifier: str,'),'REQ-01')).toBe('unverified');
 });
 it('wrong collection remains unverified',async()=>{
  expect(await single(product.replaceAll('self.catalogue','self.archive'),'REQ-03')).toBe('unverified');
 });
 it('reversed membership is an established contradiction',async()=>{
  expect(await single(change(product,'product_id in self.catalogue','product_id not in self.catalogue'),'REQ-03')).toBe('failed');
 });
 it('case polarity contradicting collection requirement is not accepted',async()=>{
  expect(await single(product,'REQ-03',cases.map(c=>c.requirementId==='REQ-03'?{...c,condition:'catalogue.containsKey(productIdentifier)'}:c))).toBe('unverified');
 });
 it('extra operation makes member ownership ambiguous',async()=>{
  expect(await single(change(product,'\n\nif __name__','\n    def alternate(self, product_id):\n        self.catalogue.clear()\n\nif __name__'),'REQ-03')).toBe('unverified');
 });
 it('wrong stored record value remains unverified',async()=>{
  expect(await single(change(product,'"product_name": product_name','"product_name": product_id'),'REQ-06')).toBe('unverified');
 });
 it('extra collection mutation prevents insertion proof',async()=>{
  expect(await single(change(product,'return self.catalogue[product_id]','self.catalogue.clear()\n        return self.catalogue[product_id]'),'REQ-06')).toBe('unverified');
 });
 it('unsupported placeholder is not elevated without exact state marker',async()=>{
  expect(await single(product,'REQ-06',cases.map(c=>c.requirementId==='REQ-06'?{...c,condition:'Cannot verify: external database write'}:c))).toBe('unverified');
 });
 it('missing key field or wrong lookup cannot establish stock update',async()=>{
  expect(await single(change(stock,'current_stock = self.catalogue[product_id]["stock"]','current_stock = self.catalogue[product_id]["other"]'),'REQ-12')).toBe('unverified');
 });
 it('wrong capacity boundary fails with the same operands',async()=>{
  expect(await single(change(stock,'current_stock + transaction_quantity > 10000','current_stock + transaction_quantity >= 10000'),'REQ-10')).toBe('failed');
 });
 it('wrong issue guard fails with exact opposite comparator',async()=>{
  expect(await single(change(stock,'transaction_quantity > current_stock','transaction_quantity <= current_stock'),'REQ-09')).toBe('failed');
 });
 it('wrong branch selector stays unverified when operation is not in enumeration',async()=>{
  expect(await single(change(stock,'transaction_type == "RECEIPT"','transaction_type == "OTHER"'),'REQ-11')).toBe('unverified');
 });
 it('unknown call after write blocks state proof',async()=>{
  expect(await single(change(stock,'return self.catalogue[product_id]["stock"]','self.external_update()\n        return self.catalogue[product_id]["stock"]'),'REQ-12')).toBe('unverified');
 });
 it('later overwrite of stock blocks branch proof',async()=>{
  expect(await single(change(stock,'return self.catalogue[product_id]["stock"]','self.catalogue[product_id]["stock"] = 0\n        return self.catalogue[product_id]["stock"]'),'REQ-11')).toBe('unverified');
 });
 it('minimum/maximum ordering contradiction is detected',async()=>{
  expect(await single(change(alert,'maximum_stock_threshold <= reorder_threshold','maximum_stock_threshold > reorder_threshold'),'REQ-15')).toBe('failed');
 });
 it('a missing required type guard blocks ordered return proof',async()=>{
  expect(await single(change(alert,'type(current_stock) is not int or current_stock < 0','current_stock < 0'),'REQ-16')).toBe('unverified');
 });
 it('shadowed branch can fail even when target branch text is correct',async()=>{
  const src=change(alert,'if current_stock == 0:','if current_stock >= 0:\n            return "NORMAL"\n\n        if current_stock == 0:');
  expect(await single(src,'REQ-16')).toBe('failed');
 });
 it('wrong alert inclusive boundary is detected',async()=>{
  expect(await single(change(alert,'current_stock <= reorder_threshold','current_stock < reorder_threshold'),'REQ-17')).toBe('failed');
 });
 it('unrelated or contradictory alert candidate cannot pass',async()=>{
  expect(await single(alert,'REQ-18',cases.map(c=>c.requirementId==='REQ-18'?{...c,condition:'currentStock < maximumStockThreshold'}:c))).toBe('unverified');
 });
 it('unknown predicate blocks exact return proof',async()=>{
  expect(await single(change(alert,'if current_stock == 0:','if self.external_check(current_stock):'),'REQ-16')).toBe('unverified');
 });
 it('nonmatching enum case cannot prove allowed values',async()=>{
  expect(await single(audit,'REQ-21',cases.map(c=>c.requirementId==='REQ-21'?{...c,condition:"transactionType == 'RECEIPT' || transactionType == 'TRANSFER'"}:c))).toBe('unverified');
 });
 it('wrong enum polarity is a failure',async()=>{
  expect(await single(change(audit,'transaction_type not in','transaction_type in'),'REQ-21')).toBe('failed');
 });
 it('history index and append must agree',async()=>{
  expect(await single(change(audit,'self.transaction_ids.add(transaction_id)','self.transaction_ids.add(product_id)'),'REQ-23')).toBe('unverified');
 });
 it('second append stays unverified',async()=>{
  expect(await single(change(audit,'self.transaction_ids.add(transaction_id)','self.audit_history.append({})\n        self.transaction_ids.add(transaction_id)'),'REQ-24')).toBe('unverified');
 });
 it('same named collection contract works in unrelated domain',async()=>{
  const rename=(s:string)=>s.replaceAll('product','device').replaceAll('Product','Device').replaceAll('catalogue','registry');
  const src=rename(product);
  const r=project.requirements.find(r=>r.id==='REQ-03')!,c=cases.find(c=>c.requirementId==='REQ-03')!;
  const rr={...r,id:'R-DIFFERENT',moduleId:'M-OTHER',text:rename(r.text)};
  const cc={...c,id:'C-DIFFERENT',requirementId:rr.id,moduleId:rr.moduleId,title:rr.text,condition:rename(c.condition)};
  expect((await check(src,[cc],[rr]))[0].status).toBe('passed');
 });
});
