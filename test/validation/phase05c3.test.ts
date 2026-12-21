import { describe, it, expect } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';
const check = async (condition:string, text:string, params:string, guards:string[], expected:string) => {
 const r:Requirement={id:'R',moduleId:'M',kind:'constraint',text};
 const c:StaticCase={id:'C',requirementId:'R',moduleId:'M',title:'Rule',condition,expectedEvidence:'Entry guard',status:'unverified'};
 const tree=await parsePython('def process('+params+'):\n'+guards.map(g=>'    if '+g+':\n        raise ValueError()\n').join('')+'    return True\n');
 try {expect(evaluateCandidates([c],tree.rootNode,[r])[0].status).toBe(expected);} finally {tree.delete();}
};
describe('Phase 05C.3 compound range contradiction',()=>{
 const condition='amount >= 0 && amount <= 20';
 const text='Amount must be between 0 and 20 inclusive';
 it('correct rejection',()=>check(condition,text,'amount',['amount < 0 or amount > 20'],'passed'));
 it('reversed conjunction',()=>check(condition,text,'amount',['amount >= 0 and amount <= 20'],'failed'));
 it('reversed operand order',()=>check(condition,text,'amount',['amount <= 20 and amount >= 0'],'failed'));
 it('unrelated conjunction remains unknown',()=>check(condition,text,'amount, flag',['amount >= 0 and flag'],'unverified'));
 it('partial guard remains unknown',()=>check(condition,text,'amount',['amount < 0'],'unverified'));
 it('strict upper endpoint',()=>check('hour >= 9 && hour < 17','Hour must be at least 9 and less than 17','hour',['hour >= 9 and hour < 17'],'failed'));
});
