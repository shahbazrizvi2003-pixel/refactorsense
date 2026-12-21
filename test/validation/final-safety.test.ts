import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import { extractCodeContext } from '../../src/validation/context';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const req: Requirement = {id:'R',moduleId:'M',kind:'constraint',text:'Value must not be negative'};
const candidate: StaticCase = {id:'C',requirementId:'R',moduleId:'M',title:'Nonnegative',condition:'value >= 0',expectedEvidence:'Reject negative value',status:'unverified'};
describe('final conservative validation',()=>{
 it('does not accept another function’s evidence',async()=>{
  const tree=await parseJava('class X {\n void first(int value) {}\n void second(int value) { if(value < 0) throw new RuntimeException(); }\n}');
  try { const ctx=extractCodeContext(tree.rootNode,1,10); expect(ctx.currentFunctionName).toBe('first'); expect(evaluateCandidates([candidate],tree.rootNode,[req],0,ctx.currentFunctionNode)[0].status).toBe('unverified'); } finally {tree.delete();}
 });
 it('does not pass an explicitly unsupported case',async()=>{
  const tree=await parseJava('class X { void first(int value) { if(value < 0) throw new RuntimeException(); } }');
  try {expect(evaluateCandidates([{...candidate,supportedValidation:false}],tree.rootNode,[req])[0].status).toBe('unverified');} finally {tree.delete();}
 });
 it('does not pass a wrong state assignment',async()=>{
  const tree=await parseJava('class X { boolean recorded; void first() { recorded = false; } }');
  try {expect(evaluateCandidates([{...candidate,condition:'recorded = true'}],tree.rootNode,[req])[0].status).toBe('unverified');} finally {tree.delete();}
 });
});
