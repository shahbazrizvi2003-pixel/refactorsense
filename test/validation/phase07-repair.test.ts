import {describe,it,expect} from 'vitest';
import {parseJava} from '../../src/parser/java-parser';
import {parsePython} from '../../src/parser/python-parser';
import {evaluateCandidates} from '../../src/validation/evidence';
import type {StaticCase} from '../../src/ai/generator';
import type {Requirement} from '../../src/requirements/types';

async function check(lang:'java'|'python', params:string, guards:string[], condition:string, text:string, extra:Partial<StaticCase>={}){
  const req:Requirement={id:'R',moduleId:'M',kind:'precondition',text};
  const c:StaticCase={id:'C',requirementId:'R',moduleId:'M',title:text,condition,expectedEvidence:'Entry guard',status:'unverified',supportedValidation:true,...extra};
  const code=lang==='java'?'class Example { void act('+params+') { '+guards.map(g=>'if ('+g+') throw new IllegalArgumentException();').join('\n')+' } }':
    'def act('+params+'):\n'+guards.map(g=>'    if '+g+':\n        raise ValueError()\n').join('')+'    return True\n';
  const tree=await (lang==='java'?parseJava(code):parsePython(code));
  try{return evaluateCandidates([c],tree.rootNode,[req])[0].status;}finally{tree.delete();}
}
describe('Phase 07: concrete IDE repair regressions',()=>{
  for(const [lang,parameters,good,bad] of [
    ['java','String key, java.util.Map<String,Boolean> records','!records.containsKey(key)','records.containsKey(key)'],
    ['python','key, records','key not in records','key in records'],
  ] as const){
    it(lang+' requires existing membership',async()=>expect(await check(lang,parameters,[good],'records.containsKey(key)','The key must exist in the records.')).toBe('passed'));
    it(lang+' rejects required membership (false-pass regression)',async()=>expect(await check(lang,parameters,[bad],'records.containsKey(key)','The key must exist in the records.')).toBe('failed'));
    it(lang+' prohibits duplicate membership',async()=>expect(await check(lang,parameters,[bad],'records.containsKey(key)','The key must be unique.')).toBe('passed'));
    it(lang+' wrong duplicate rejection',async()=>expect(await check(lang,parameters,[good],'records.containsKey(key)','The key must be unique.')).toBe('failed'));
    it(lang+' explicit allowed absence',async()=>expect(await check(lang,parameters,[bad],'!records.containsKey(key)','The key must be unique.',{conditionRole:'allowed'})).toBe('passed'));
    it(lang+' explicit polarity conflicts with requirement',async()=>expect(await check(lang,parameters,[bad],'records.containsKey(key)','The key must be unique.',{conditionRole:'allowed'})).toBe('unverified'));
  }
  for(const [guard,status] of [
    ['age < 0 || age > 120','passed'],['age >= 0 && age <= 120','failed'],
    ['age < 0 || age > 130','failed'],['age < 0','unverified'],
  ] as const)it('Java range '+guard,async()=>expect(await check('java','int age',[guard],'age >= 0 && age <= 120','Age must be between 0 and 120 inclusive.')).toBe(status));
  it('Java split range',async()=>expect(await check('java','int age',['age < 0','age > 120'],'age >= 0 && age <= 120','Age must be between 0 and 120 inclusive.')).toBe('passed'));
  for(const [lang,params] of [['java','int count'],['python','count']] as const){
    it(lang+' wrong threshold',async()=>expect(await check(lang,params,['count >= 60'],'count < 50','Reject when 50 or more are occupied.')).toBe('failed'));
    it(lang+' correct threshold',async()=>expect(await check(lang,params,['count >= 50'],'count < 50','Reject when 50 or more are occupied.')).toBe('passed'));
  }
  it('Python camel-to-snake null and blank',async()=>expect(await check('python','product_id: str',['product_id is None or not product_id.strip()'],'productId != null && !productId.isEmpty()','Product ID must not be blank.')).toBe('passed'));
  it('Java empty-only guard cannot establish a nonblank requirement',async()=>expect(await check('java','String productId',['productId == null || productId.isEmpty()'],'productId != null && !productId.isEmpty()','Product ID must not be blank.')).toBe('unverified'));
  it('Java floating-point type cannot establish a whole-number requirement',async()=>expect(await check('java','double quantity',['quantity <= 0'],'quantity > 0','Quantity must be a positive whole number.')).toBe('unverified'));
  it('Python combined guard proves null check',async()=>expect(await check('python','product_id: str',['product_id is None or not product_id.strip()'],'productId != null','Product ID must be provided.')).toBe('passed'));
  it('Java combined guard proves null check',async()=>expect(await check('java','String productId',['productId == null || productId.trim().isEmpty()'],'productId != null','Product ID must be provided.')).toBe('passed'));
  it('Python two separate whole-number guards',async()=>expect(await check('python','transaction_quantity: int',['type(transaction_quantity) is not int','transaction_quantity <= 0'],'transactionQuantity > 0','Transaction quantity must be a positive whole number.')).toBe('passed'));
  it('Python two parameters with snake case',async()=>expect(await check('python','issue_quantity, current_quantity',['issue_quantity > current_quantity'],'issueQuantity <= currentQuantity','Issue quantity must not exceed current quantity.')).toBe('passed'));
  it('Python reversed operands correct',async()=>expect(await check('python','issue_quantity, current_quantity',['current_quantity < issue_quantity'],'issueQuantity <= currentQuantity','Issue quantity must not exceed current quantity.')).toBe('passed'));
  it('Python reversed operands invalid (false-pass regression)',async()=>expect(await check('python','issue_quantity, current_quantity',['current_quantity >= issue_quantity'],'issueQuantity <= currentQuantity','Issue quantity must not exceed current quantity.')).toBe('failed'));
  it('ambiguous receiver remains unverified',async()=>expect(await check('python','key, records, other',['key not in other'],'records.containsKey(key)','The key must exist in the records.')).toBe('unverified'));
  it('unrelated compound guard does not pass',async()=>expect(await check('java','int age, boolean flag',['age < 0 && flag'],'age >= 0','Age must be non-negative.')).toBe('unverified'));
});
