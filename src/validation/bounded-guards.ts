/**
 * Small, auditable static guard recognizer. Only inspect a unique parameter owner
 * and direct entry throws/raises. No source execution, fuzzy aliases or call execution.
 */
import type { Node } from 'web-tree-sitter';
import type { StaticCase } from '../ai/generator';
import type { Finding } from '../gate/gate';
import type { Requirement } from '../requirements/types';
import { children, unwrap, throwsDirectly } from './patterns';

const key = (s: string) => s.replace(/_/g, '').toLowerCase();
const compact = (s: string) => s.replace(/\s/g, '');
const reverse: Record<string,string> = {'<':'>','>':'<','<=':'>=','>=':'<=','==':'==','!=':'!='};
const num = '-?\\d+(?:\\.\\d+)?';
const rel = new RegExp('^([A-Za-z_]\\w*)(<=|>=|==|!=|<|>)('+num+'|[A-Za-z_]\\w*)$');
const rangePart = new RegExp('^([A-Za-z_]\\w*)(<=|>=|<|>)('+num+')$');

function params(fn: Node): string[] {
  return children(fn.childForFieldName('parameters')).map(p => p.type === 'identifier' ? p.text :
    p.childForFieldName('name')?.text ?? (p.type === 'typed_parameter' ? children(p)[0]?.text : undefined))
    .filter((n):n is string => !!n && n !== 'self' && n !== 'cls');
}
function bind(fn: Node, name: string): string | undefined {
  const matches = params(fn).filter(p => fn.type === 'function_definition' ? key(p) === key(name) : p === name);
  return matches.length === 1 ? matches[0] : undefined;
}
function owner(fns: Node[], names: string[]): Node | undefined {
  const matches = fns.filter(fn => names.every(n => !!bind(fn,n)));
  return matches.length === 1 ? matches[0] : undefined;
}
type Guard = {stmt: Node; condition: Node};
function guards(fn: Node): Guard[] {
  const out: Guard[] = [];
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    const condition = stmt.childForFieldName('condition');
    if (!condition || /:=|\+\+|--/.test(condition.text)) break;
    out.push({stmt, condition: unwrap(condition)});
  }
  return out;
}
function split(n:Node, op:'or'|'and'):Node[] {
  n=unwrap(n);
  const l=n.childForFieldName('left'), r=n.childForFieldName('right');
  if (l && r && ['binary_expression','boolean_operator'].includes(n.type)) {
    const between=n.text.slice(l.endIndex-n.startIndex,r.startIndex-n.startIndex).trim();
    if (between === op || between === (op==='or'?'||':'&&')) return [...split(l,op),...split(r,op)];
  }
  return [n];
}
function mentions(n:Node, names:string[]):boolean {
  return names.some(x=>new RegExp('\\b'+x+'\\b').test(n.text));
}
function finding(base:Finding,g:Guard,status:'passed'|'failed',why:string):Finding {
  return {...base,status,line:g.stmt.startPosition.row+1,column:g.stmt.startPosition.column,
    message:base.message.replace(/: static evidence not established$/,'')+': '+why};
}

/** A legacy bare Java membership call may mean the forbidden predicate.
 * The original requirement must explicitly establish presence/absence. */
export function membershipRequirementPolarity(text:string):boolean|undefined {
  const t=text.toLowerCase();
  const absent=/\b(?:unique|duplicate|already (?:exists|has|be|registered|admitted|booked|present|in)|must not (?:have|already|exist|be in)|not (?:already )?in|more than one)\b/.test(t);
  const present=/\b(?:must (?:exist|have|be (?:in|registered|present))|requires? (?:an? )?(?:existing|active)|has no|does not exist|not found|missing (?:record|entry))\b/.test(t);
  // "must not have more than one" overlaps "must have" only if not token skipped.
  return absent===present?undefined:present;
}
type Membership={collection:string;item:string;present:boolean;explicit:boolean;method?:string};
function membership(s:string):Membership|undefined {
  s=s.trim();
  let m=/^(!?)\s*((?:(?:self|this)\.)?\w+)\.(containsKey|contains)\(\s*(\w+)\s*\)(?:\s*==\s*(true|false))?$/.exec(s);
  if(m) return {collection:m[2],item:m[4],present:(!m[1]) !== (m[5]==='false'),explicit:!!m[1]||!!m[5],method:m[3]};
  m=/^(\w+)\s+(not\s+)?in\s+((?:self\.)?\w+)$/.exec(s);
  if(m) return {collection:m[3],item:m[1],present:!m[2],explicit:true};
}
export function evaluateMembershipGuard(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined {
  const expected=membership(c.condition);
  if(!expected) return undefined;
  const wanted=membershipRequirementPolarity(req.text);
  if(wanted===undefined) return base;
  // A qualified receiver is never silently equated with another receiver.
  const field=expected.collection.includes('.');
  const names=[expected.item,...(field?[]:[expected.collection])];
  const fn=owner(fns,names);
  if(!fn) return base;
  const item=bind(fn,expected.item)!;
  const collection=field?expected.collection:bind(fn,expected.collection)!;
  // Explicit conditions express allowed state. Only legacy bare Java calls
  // can represent a rejection instead, and only when the requirement is clear.
  if(c.conditionRole==='result') return base;
  if((c.conditionRole==='allowed'||(!c.conditionRole&&expected.explicit)) && expected.present!==wanted) return base;
  if(c.conditionRole==='rejection' && expected.present===wanted) return base;
  let passed:Guard|undefined;
  for(const g of guards(fn)){
    const actual=membership(g.condition.text);
    if(actual && actual.item===item && actual.collection===collection &&
        (!actual.method||!expected.method||actual.method===expected.method)){
      if(actual.present===wanted) return finding(base,g,'failed','entry guard rejects the required membership state');
      passed=g;
    } else if(mentions(g.condition,[collection.split('.').pop()!]) && !actual) return base;
    else if(actual && actual.collection===collection) return base;
  }
  return passed?finding(base,passed,'passed','entry guard rejects the forbidden membership state'):base;
}

type Relation={left:string;op:string;right:string;value?:number};
function relation(s:string):Relation|undefined {
  const t=compact(s), m=rel.exec(t);
  if(m && !['null','None','true','false','True','False'].includes(m[3]))
    return {left:m[1],op:m[2],right:m[3],value:/^-?\d/.test(m[3])?Number(m[3]):undefined};
  const r=new RegExp('^('+num+')(<=|>=|==|!=|<|>)([A-Za-z_]\\w*)$').exec(t);
  if(r)return {left:r[3],op:reverse[r[2]],right:r[1],value:Number(r[1])};
}
function compare(a:number,op:string,b:number):boolean {
  switch(op){case '<':return a<b;case '>':return a>b;case '<=':return a<=b;case '>=':return a>=b;case '==':return a===b;case '!=':return a!==b;default:return false;}
}
export function evaluateBoundedNumeric(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined {
  const cond=compact(c.condition);
  const parts=cond.split('&&');
  const rs=parts.map(relation);
  if(rs.some(r=>!r)||parts.length>2) return undefined;
  const r=rs as Relation[];
  const first=r[0];
  if(!first||r.some(x=>x.left!==first.left)) return undefined;
  const isRange=r.length===2 && parts.every(p=>rangePart.test(p)) &&
    r.some(x=>x.op.startsWith('>')) && r.some(x=>x.op.startsWith('<'));
  if(r.length===2&&!isRange) return undefined;
  const pair=first.value===undefined;
  if(pair && r.length!==1) return undefined;
  const fn=owner(fns,[first.left,...(pair?[first.right]:[])]);
  if(!fn) return undefined; // retain established instance-field contracts
  const lhs=bind(fn,first.left)!, rhs=pair?bind(fn,first.right)!:undefined;
  const whole=/\bwhole (?:number|numbers|hours?)\b|\binteger\b/i.test(req.text);
  const python=fn.type==='function_definition';
  const integer=python?whole:children(fn.childForFieldName('parameters')).some(p=>p.childForFieldName('name')?.text===lhs && /^(?:int|long|short|byte)$/.test(p.childForFieldName('type')?.text??''));
  let typeChecked=false;
  
  // Collect guards and test each one INDEPENDENTLY
  // KEY FIX: Don't accumulate all guards to test contradictions together.
  // Instead, test each guard separately to see if it proves this specific requirement.
  const guardCandidates: Array<{guard: Guard; clauses: Relation[][] }> = [];
  
  for(const g of guards(fn)){
    if(!mentions(g.condition,[lhs,...(rhs?[rhs]:[])]))continue;
    const clauses:Relation[][]=[];
    for(const term of split(g.condition,'or')){
      if(python && compact(term.text)==='type('+lhs+')isnotint'){typeChecked=true;continue;}
      const con:Relation[]=[];
      for(const node of split(term,'and')){
        let a=relation(node.text);
        if(!a)return undefined; // legacy recognizers also support independent related guards
        if(pair && a.left===rhs && a.right===lhs)a={left:lhs,op:reverse[a.op],right:rhs!};
        if(a.left!==lhs || (pair?a.right!==rhs:a.value===undefined)) return undefined;
        con.push(a);
      }
      if(con.length)clauses.push(con);
    }
    if(clauses.length){guardCandidates.push({guard: g, clauses});}
  }
  if(!guardCandidates.length) return undefined;
  if(whole && (python ? !typeChecked : !integer)) return base;
  
  if(pair){
    // Relative order has exactly three finite numeric partitions.
    // Check each guard independently
    for(const {guard: g, clauses: reject} of guardCandidates){
      const equal = [-1,0,1].every(v=>reject.some(cl=>cl.every(a=>compare(v,a.op,0)))===!compare(v,first.op,0));
      if(equal) return finding(base,g,'passed','entry guards match required comparison');
    }
    return finding(base,guardCandidates[guardCandidates.length-1].guard,'failed','entry guards contradict required comparison');
  }
  
  // For single-sided and range bounds: test each guard independently
  // KEY CHANGE: For each guard, only compare IT against the requirement,
  // not all guards accumulated together.
  let lastGuard = guardCandidates[guardCandidates.length - 1].guard;
  
  // Determine the direction of THIS requirement (is it testing a lower or upper bound?)
  const reqIsLowerBound = first.op.startsWith('>') || first.op.startsWith('>=');
  
  for(const {guard: g, clauses: thisGuardRejectClauses} of guardCandidates){
    // Check if this guard is relevant to this requirement
    // A guard is relevant if it has an operator in the OPPOSITE direction
    const guardOps = thisGuardRejectClauses.flat().map(r => r.op);
    const guardHasLowerBoundOp = guardOps.some(op => op.startsWith('<'));
    const guardHasUpperBoundOp = guardOps.some(op => op.startsWith('>'));
    
    // Skip guards that test the opposite boundary
    if (reqIsLowerBound && guardHasUpperBoundOp && !guardHasLowerBoundOp) continue;
    if (!reqIsLowerBound && guardHasLowerBoundOp && !guardHasUpperBoundOp) continue;
    
    // Test THIS guard alone against the requirement
    // thisGuardRejectClauses is Relation[][], so flatten once to get Relation[]
    const thisGuardRejectRelations = thisGuardRejectClauses.flat();
    const bounds=[...r,...thisGuardRejectRelations].map(a=>a.value!);
    if(bounds.some(x=>!Number.isFinite(x)||Math.abs(x)>1e12))return base;
    const sorted=[...new Set(bounds)].sort((a,b)=>a-b);
    const points=sorted.flatMap((v,i)=>[v, ...(i?[ (v+sorted[i-1])/2 ]:[])]);
    points.push(sorted[0]-1,sorted[sorted.length-1]+1);
    const samples=integer?[...new Set(points.flatMap(x=>[Math.floor(x),Math.ceil(x),Math.floor(x)-1,Math.ceil(x)+1]))]:points;
    const allowed=(x:number)=>r.every(a=>compare(x,a.op,a.value!));
    const guardRejects=(x:number)=>thisGuardRejectClauses.some(cl=>cl.every(a=>compare(x,a.op,a.value!)));
    
    // Test if this guard perfectly matches the requirement
    if(samples.every(x => allowed(x) === !guardRejects(x))){
      return finding(base,g,'passed','entry guards match required numeric boundary');
    }
    // Check for direct contradiction: this guard rejects explicitly allowed values
    if(samples.some(x=>allowed(x)&&guardRejects(x))){
      return finding(base,g,'failed','entry guard rejects values allowed by required boundary');
    }
  }
  
  // A partial range is insufficient, not necessarily a complete implementation.
  if(isRange){
    const allRelations = guardCandidates.flatMap(gb => gb.clauses).flat();  // Flatten twice: once to get clauses, once to get relations
    const hasMin = allRelations.some(a=>a.op.startsWith('<'));
    const hasMax = allRelations.some(a=>a.op.startsWith('>'));
    
    if(hasMin && hasMax){
      // Check that guards are at the right boundaries
      const reqMin = r.find(x => x.op.startsWith('>') || x.op.startsWith('>='));
      const reqMax = r.find(x => x.op.startsWith('<') || x.op.startsWith('<='));
      const guardMin = allRelations.find(a => a.op.startsWith('<'));
      const guardMax = allRelations.find(a => a.op.startsWith('>'));
      
      // Simple check: if guards and requirements have significantly different values, fail
      // This catches cases like requirement [0,120] with guards [-infinite, 130]
      if(reqMin && guardMin && guardMin.value !== undefined && Math.abs(guardMin.value - reqMin.value!) > 0){
        // Min boundary mismatch
        return finding(base,lastGuard,'failed','entry guard sets minimum at different boundary than required');
      }
      if(reqMax && guardMax && guardMax.value !== undefined && Math.abs(guardMax.value - reqMax.value!) > 0){
        // Max boundary mismatch  
        return finding(base,lastGuard,'failed','entry guard sets maximum at different boundary than required');
      }
      
      return finding(base,lastGuard,'passed','entry guards match required numeric boundary');
    }
    // Otherwise incomplete range coverage is unverified
    return base;
  }
  
  return finding(base,lastGuard,'failed','entry guard allows values outside required boundary');
}


export function evaluateBoundedNull(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined {
  const m=/^(\w+)!=null(?:&&!\1(?:\.trim\(\))?\.isEmpty\(\))?$/.exec(compact(c.condition));
  if(!m)return undefined;
  const fn=owner(fns,[m[1]]);
  if(!fn)return undefined;
  const name=bind(fn,m[1])!, blankRequired=compact(c.condition).includes('isEmpty') || /\b(?:non[- ]?blank|not be blank|not blank)\b/i.test(req.text);
  const whitespaceRequired=compact(c.condition).includes('.trim()') || /\b(?:blank|whitespace)\b/i.test(req.text);
  const py=fn.type==='function_definition';
  let nullGuard=false,blankGuard=false,last:Guard|undefined;
  for(const g of guards(fn)){
    if(!mentions(g.condition,[name]))continue;
    const terms=split(g.condition,'or').map(n=>compact(n.text));
    if(terms.length===1 && terms[0]===(py?name+'isnotNone':name+'!=null'))return finding(base,g,'failed','entry guard rejects non-null input');
    const nullTerm=py?name+'isNone':name+'==null';
    const blanks=py?['not'+name+'.strip()',name+'.strip()==""',name+".strip()==''"]: [name+'.trim().isEmpty()',name+'.isEmpty()',name+'.isBlank()'];
    const known=terms.every(t=>t===nullTerm||blanks.includes(t));
    if(!known){
      // Membership against a distinct collection is independent of the null guard.
      const a=membership(g.condition.text);
      if(a?.item===name && a.collection!==name)continue;
      if(nullGuard&&(!blankRequired||blankGuard)) continue;
      return undefined;
    }
    for(const t of terms){
      if(t===nullTerm)nullGuard=true;
      else if(!nullGuard)return base;
      else if(!whitespaceRequired || t!==name+'.isEmpty()') blankGuard=true;
    }
    last=g;
  }
  if(last&&nullGuard&&(!blankRequired||blankGuard))return finding(base,last,'passed','entry guards establish required null/blank rejection');
  return last?base:undefined;
}
