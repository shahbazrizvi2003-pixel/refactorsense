import { describe, it, expect } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import { positiveRejectionCondition } from '../../src/ai/generator';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const r: Requirement = {id:'R',moduleId:'M',kind:'constraint',text:'Reject payment if the outstanding balance is greater than zero.'};
const c: StaticCase = {id:'C',requirementId:'R',moduleId:'M',title:'Balance',condition:'outstandingBalance <= 0',expectedEvidence:'Reject positive balance',status:'unverified'};
describe('Phase 05A bounded scalar validation',()=>{
 it('corrects explicit positive rejection without guessing subject',()=>{
  expect(positiveRejectionCondition(r.text,'outstandingBalance == 0')).toBe('outstandingBalance <= 0');
  expect(positiveRejectionCondition(r.text,'otherBalance == 0')).toBeUndefined();
 });
 for(const [guard,expected] of [['>','passed'],['<=','failed']] as const){
  it('matches typed snake_case after unrelated guard: '+expected,async()=>{
   const tree=await parsePython(`def pay(patient_id: str, outstanding_balance: float):\n    if patient_id is None or not patient_id.strip():\n        raise ValueError('id')\n    if outstanding_balance ${guard} 0:\n        raise ValueError('balance')\n`);
   try {expect(evaluateCandidates([c],tree.rootNode,[r])[0].status).toBe(expected);} finally {tree.delete();}
  });
 }
 it('does not validate stale wrong boundary',async()=>{
  const tree=await parsePython('def pay(outstanding_balance):\n    if outstanding_balance != 0:\n        raise ValueError()\n');
  try {expect(evaluateCandidates([{...c,condition:'outstandingBalance == 0'}],tree.rootNode,[r])[0].status).toBe('unverified');} finally {tree.delete();}
 });
 it('rejects normalized name collision',async()=>{
  const tree=await parsePython('def pay(outstanding_balance, outstandingBalance):\n    if outstanding_balance > 0:\n        raise ValueError()\n');
  try {expect(evaluateCandidates([c],tree.rootNode,[r])[0].status).toBe('unverified');} finally {tree.delete();}
 });
});
