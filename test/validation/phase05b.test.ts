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
describe('Phase 05B bounded Python guards',()=>{
 const blank='itemId != null && !itemId.trim().isEmpty()';
 it('null and blank',()=>check(blank,'Reject missing or blank item identifier','item_id: str',['item_id is None or not item_id.strip()'],'passed'));
 it('null only is insufficient',()=>check(blank,'Reject missing or blank item identifier','item_id',['item_id is None'],'unverified'));
 it('reverse null guard fails',()=>check(blank,'Reject missing or blank item identifier','item_id',['item_id is not None'],'failed'));
 it('unsafe strip order is unverified',()=>check(blank,'Reject missing or blank item identifier','item_id',['not item_id.strip() or item_id is None'],'unverified'));
 it('inclusive range',()=>check('amount >= 0 && amount <= 20','Amount must be between 0 and 20 inclusive','amount',['amount < 0 or amount > 20'],'passed'));
 it('split range',()=>check('amount >= 0 && amount <= 20','Amount must be between 0 and 20 inclusive','amount',['amount < 0','amount > 20'],'passed'));
 it('partial range is unverified',()=>check('amount >= 0 && amount <= 20','Amount must be between 0 and 20 inclusive','amount',['amount < 0'],'unverified'));
 it('whole number with runtime guard',()=>check('age >= 0 && age <= 120','Age must be a whole number','age: int',['type(age) is not int or age < 0 or age > 120'],'passed'));
 it('annotation alone insufficient',()=>check('age >= 0 && age <= 120','Age must be a whole number','age: int',['age < 0 or age > 120'],'unverified'));
 it('approval guard',()=>check('manager.hasApprovedRequest()','Reject request unless a manager has approved it','manager_approved: bool',['not manager_approved'],'passed'));
 it('reversed approval',()=>check('manager.hasApprovedRequest()','Reject request unless a manager has approved it','manager_approved: bool',['manager_approved'],'failed'));
 it('unrelated actor not matched',()=>check('manager.hasApprovedRequest()','Reject request unless a reviewer has approved it','manager_approved: bool',['not manager_approved'],'unverified'));
});
