import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const c: StaticCase = {id:'C',requirementId:'R',moduleId:'M',title:'Amount',condition:'amount >= 0',expectedEvidence:'Reject negative amount',status:'unverified'};
const r: Requirement = {id:'R',moduleId:'M',kind:'precondition',text:'Precondition: amount >= 0'};
describe('explicit entry contracts',()=>{
 for (const [guard,status] of [['if(amount < 0) throw new IllegalArgumentException();','passed'],['if(amount >= 0) throw new IllegalArgumentException();','failed'],['if(amount < 0) amount = 0;','unverified']]) {
  it(status,async()=>{const tree=await parseJava('class Billing { void bill(int amount) { '+guard+' } }');try {expect(evaluateCandidates([c],tree.rootNode,[r])[0].status).toBe(status);} finally {tree.delete();}});
 }
});

describe('multi-function files (regression test)',()=>{
 it('matches parameter signature in multi-function Java file',async()=>{
  const code = `class Billing {
    void helper() { System.out.println("helper"); }
    void bill(int amount) { if(amount < 0) throw new IllegalArgumentException(); }
  }`;
  const tree = await parseJava(code);
  try {
    expect(evaluateCandidates([c], tree.rootNode, [r])[0].status).toBe('passed');
  } finally {
    tree.delete();
  }
 });

 it('rejects multi-function file with no matching parameter',async()=>{
  const code = `class Billing {
    void helper(String x) { }
    void bill(int amount) { }
  }`;
  const tree = await parseJava(code);
  try {
    expect(evaluateCandidates([c], tree.rootNode, [r])[0].status).toBe('unverified');
  } finally {
    tree.delete();
  }
 });

 it('conservatively rejects ambiguous multi-function match',async()=>{
  const code = `class Billing {
    void bill(int amount) { if(amount < 0) throw new IllegalArgumentException(); }
    void bill(int amount, String reason) { if(amount < 0) throw new IllegalArgumentException(); }
  }`;
  const tree = await parseJava(code);
  try {
    // Both functions have 'amount' parameter - ambiguous, so unverified
    expect(evaluateCandidates([c], tree.rootNode, [r])[0].status).toBe('unverified');
  } finally {
    tree.delete();
  }
 });
});
