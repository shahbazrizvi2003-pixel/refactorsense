/**
 * Batch 1: bounded, requirement-derived Python contracts.
 * No case IDs, module IDs or project-specific identifiers are used here.
 * Findings are static evidence under ordinary built-in Python semantics,
 * not a proof of runtime persistence, aliasing, concurrency or external calls.
 */
import type { Node } from 'web-tree-sitter';
import type { StaticCase } from '../ai/generator';
import type { Requirement } from '../requirements/types';
import type { Finding } from '../gate/gate';

const children = (n: Node | null): Node[] =>
  (n?.namedChildren ?? []).filter((x): x is Node => !!x && x.type !== 'comment');
const body = (n: Node) => children(n.childForFieldName('body'));
const nameOf = (n: Node) => n.childForFieldName('name')?.text;
// Token-level equivalence, not fuzzy matching. Ambiguous aliases never bind.
export const identifierKey = (s:string):string => s.replace(/([a-z0-9])([A-Z])/g,'$1_$2').split(/[ _]+/).map(t=>t.toLowerCase()==='identifier'?'id':t.toLowerCase()).join('');
const norm = (s: string) => s.replace(/[ _]/g, '').toLowerCase();
const text = (s: string) => s.trim().replace(/\.$/, '');
const id = '[A-Za-z_]\\w*';
const fieldPattern = new RegExp('^self\\.('+id+')$');
const integer = /^-?\d+$/;
const sameRecord = (a:string,b:string):boolean => {
  const x=norm(a),y=norm(b);
  const plural=(n:string)=>n.endsWith('y')?n.slice(0,-1)+'ies':/(?:s|x|ch|sh)$/.test(n)?n+'es':n+'s';
  return x===y||plural(x)===y||plural(y)===x;
};
const compact = (s: string) => s.replace(/\s/g,'');
const atom = (n: Node, params: string[]): boolean =>
  (n.type === 'identifier' && params.includes(n.text)) ||
  ['integer','float','true','false','none'].includes(n.type) ||
  (n.type==='string' && /^(?:"[^"\r\n]*"|'[^'\r\n]*')$/.test(n.text));
const unwrap = (n: Node): Node => n.type === 'parenthesized_expression' && children(n).length === 1 ? unwrap(children(n)[0]) : n;
interface Assignment { stmt: Node; left: Node; right: Node }
function assignment(stmt: Node): Assignment | undefined {
  const n = stmt.type === 'expression_statement' ? children(stmt)[0] : undefined;
  if (n?.type !== 'assignment') return;
  const left = n.childForFieldName('left'), right = n.childForFieldName('right');
  if (!left || !right || children(n).length !== 2) return;
  return {stmt,left,right};
}
function parameters(fn: Node): string[] | undefined {
  if(fn.type !== 'function_definition' || fn.parent?.type !== 'block' || fn.parent.parent?.type !== 'class_definition') return;
  const cls=fn.parent.parent;
  // Do not infer state contracts for inherited, decorated or dynamic classes.
  if(cls.childForFieldName('superclasses') || cls.parent?.type==='decorated_definition')return;
  const methods=body(cls);
  if(methods.some(n=>n.type!=='function_definition'))return;
  const methodNames=methods.map(nameOf);
  if(new Set(methodNames).size!==methodNames.length||methodNames.some(n=>n?.startsWith('__')&&n!=='__init__'))return;
  const ps = children(fn.childForFieldName('parameters'));
  if(ps[0]?.text !== 'self') return;
  const out: string[] = [];
  for(const p of ps.slice(1)) {
    const n = p.type==='typed_parameter' ? children(p)[0] : p;
    if(n?.type !== 'identifier' || p.type !== 'identifier' && p.type !== 'typed_parameter') return;
    out.push(n.text);
  }
  if(new Set(out.map(norm)).size !== out.length || out.some(x=>['self','cls','type','int','ValueError','TypeError','RuntimeError'].includes(x))) return;
  return out;
}
function unique<T>(xs: T[]): T | undefined {return xs.length===1?xs[0]:undefined;}
function bind(names: string[], phrase: string): string | undefined {
  return unique(names.filter(x=>norm(x)===norm(phrase.replace(/^the /i,''))));
}
function entityId(names:string[], entity:string):string|undefined {
  return unique(names.filter(x=>[norm(entity+' id'),norm(entity+' identifier')].includes(norm(x))));
}
function initFields(fn:Node, kind:'dictionary'|'integer'): string[] {
  const cls = fn.parent;
  const init = cls && unique(children(cls).filter(n=>n.type==='function_definition' && nameOf(n)==='__init__'));
  if(!init || parameters(init)?.length!==0) return [];
  const entries = body(init).map(assignment);
  if(entries.some(a=>!a || !fieldPattern.test(a.left.text))) return [];
  const fields=entries.flatMap(a=>a && a.right.type===kind &&
    (kind!=='dictionary' || children(a.right).every(p=>p.type==='pair' && children(p).length===2 &&
      children(p).every(n=>atom(n,[])))) ? [fieldPattern.exec(a.left.text)![1]] : []);
  return fields.filter(f=>entries.filter(a=>a?.left.text==='self.'+f).length===1);
}
function raises(stmt:Node):Node|undefined {
  if(stmt.type!=='if_statement'||stmt.childForFieldName('alternative')) return;
  const b=children(stmt.childForFieldName('consequence'));
  if(b.length!==1 || b[0].type!=='raise_statement') return;
  const c=children(b[0]);
  // Only a built-in exception with no arguments or a string literal.
  if(c.length!==1 || !/^(?:ValueError|TypeError|RuntimeError)\((?:"[^"\r\n]*"|'[^'\r\n]*')?\)$/.test(c[0].text)) return;
  return stmt.childForFieldName('condition') ?? undefined;
}
interface Guard { stmt:Node; condition:Node }
interface Prefix { guards:Guard[]; aliases:Map<string,string[]>; rest:Node[] }
function prefix(fn:Node, ps:string[]):Prefix|undefined {
  const guards:Guard[]=[]; const aliases=new Map<string,string[]>();
  const stmts=body(fn);
  // Allow only direct guards, or immutable tuples of supplied parameters
  // before the first mutation. No calls/assignments concealed in predicates.
  for(let i=0;i<stmts.length;i++){
    const stmt=stmts[i];
    const condition=raises(stmt);
    if(condition){
      if(!safePredicate(condition,ps,aliases)) return;
      guards.push({stmt,condition}); continue;
    }
    const a=assignment(stmt);
    const tuple=a && unwrap(a.right);
    if(a && a.left.type==='identifier' && tuple?.type==='tuple'){
      const ns=children(tuple);
      if(ps.includes(a.left.text)||aliases.has(a.left.text)||ns.length<2||ns.some(n=>n.type!=='identifier'||!ps.includes(n.text))) return;
      aliases.set(a.left.text,ns.map(n=>n.text)); continue;
    }
    return {guards,aliases,rest:stmts.slice(i)};
  }
  return {guards,aliases,rest:[]};
}
function safePredicate(n:Node, ps:string[], aliases:Map<string,string[]>):boolean{
  n=unwrap(n);
  const xs=children(n);
  if(n.type==='boolean_operator') return xs.length===2&&xs.every(x=>safePredicate(x,ps,aliases));
  if(n.type==='not_operator') {
    const x=xs[0];
    return xs.length===1 && (x.type==='identifier'&&ps.includes(x.text) ||
       ps.some(p=>x.text===p+'.strip()'));
  }
  if(n.type==='identifier') return ps.includes(n.text);
  if(n.type!=='comparison_operator'||xs.length!==2)return false;
  const s=compact(n.text);
  for(const p of [...ps,...aliases.keys()]){
    if(new RegExp('^'+p+'(?:notin|in)self\\.'+id+'$').test(s))return true;
  }
  if(ps.some(p=>s==='type('+p+')isnotint'))return true;
  // Fixed literal enumeration membership; no calls or computed values.
  if(xs[0].type==='identifier'&&ps.includes(xs[0].text)&&xs[1].type==='tuple'&&
     ['in','notin'].includes(s.slice(xs[0].text.length,s.length-compact(xs[1].text).length))&&
     children(xs[1]).length>0&&children(xs[1]).every(x=>x.type==='string'&&atom(x,[])))return true;
  const lhs=xs[0],rhs=xs[1];
  return (atom(lhs,ps)||fieldPattern.test(lhs.text)) && atom(rhs,ps);
}
interface Membership { operation:string; entity:string; noun:string; rejectPresent:boolean; slot?:boolean; first?:string }
function recordSpec(req:Requirement): {operation:string; entity:string; noun:string; slot?:boolean; first?:string; remove:boolean}|undefined {
  if(req.kind!=='postcondition')return;
  const t=text(req.text);
  let m=/^Successful (\w+) creates an? ([a-z ]+) record for the supplied (\w+) identifier$/i.exec(t);
  if(m)return {operation:m[1],noun:m[2],entity:m[3],remove:false};
  m=/^Successful (\w+) removes the (\w+) from the ([a-z ]+) collection$/i.exec(t);
  if(m)return {operation:m[1],entity:m[2],noun:m[3],remove:true};
  m=/^Successful (\w+) adds exactly one ([a-z ]+) record for the requested (\w+), (\w+) and time slot$/i.exec(t);
  if(m)return {operation:m[1],noun:m[2],first:m[3],entity:m[4],slot:true,remove:false};
}
function membershipSpec(req:Requirement, related:Requirement[]):Membership|undefined{
  if(req.kind!=='precondition'&&req.kind!=='constraint')return;
  const t=text(req.text);
  const m=/^Reject (\w+) if the (\w+) (already has an?|has no) ([a-z ]+)$/i.exec(t);
  if(m)return {operation:m[1],entity:m[2],noun:m[4],rejectPresent:m[3].toLowerCase()!=='has no'};
  const slot=/^Reject (\w+) if the requested (\w+) time slot is already booked$/i.exec(t);
  if(slot){
    const r=unique(related.map(recordSpec).filter((x):x is NonNullable<ReturnType<typeof recordSpec>>=>!!x&&!!x.slot&&norm(x.operation)===norm(slot[1])&&norm(x.entity)===norm(slot[2])));
    // A time slot must be tied to a stated start-hour rule, not an invented key.
    if(r && related.some(x=>x.kind==='constraint' && norm(x.text).startsWith(norm(r.noun+' start hour must be'))))
      return {...r,rejectPresent:true};
  }
}
interface Owner {fn:Node;ps:string[];p:Prefix;field:string;key:string;members:Guard[];present:boolean;first?:string;entity:string;hour?:string}
function membershipOwner(spec:Membership, fns:Node[]):Owner|undefined{
  const candidates:Owner[]=[];
  for(const fn of fns){
    const ps=parameters(fn);
    if(!ps||nameOf(fn)==='__init__')continue;
    const entity=entityId(ps,spec.entity), first=spec.first&&entityId(ps,spec.first);
    const hour=spec.slot?bind(ps,'start hour'):undefined;
    if(!entity||spec.slot&&(!first||!hour||ps.some(p=>p!==hour&&/(?:date|day|time|hour|slot)/i.test(p))))continue;
    const field=unique(initFields(fn,'dictionary').filter(f=>sameRecord(f,spec.noun)));
    if(!field)continue;
    const p=prefix(fn,ps);if(!p)continue;
    const key=spec.slot?unique([...p.aliases].filter(([,xs])=>xs.length===2&&xs[0]===entity&&xs[1]===hour).map(([k])=>k)):entity;
    if(!key)continue;
    const members=p.guards.filter(g=>[key+'inself.'+field,key+'notinself.'+field].includes(compact(unwrap(g.condition).text)));
    if(members.length!==1)continue;
    // A different membership test using the same collection or key is not
    // sufficient evidence of a unique rejection rule.
    if(p.guards.some(g=>g!==members[0]&&compact(g.condition.text).includes('self.'+field)))continue;
    candidates.push({fn,ps,p,field,key,members,present:compact(unwrap(members[0].condition).text)===key+'inself.'+field,first,entity,hour});
  }
  const owner=unique(candidates);
  if(!owner)return;
  // Reject competing methods sharing the same supplied identity, except
  // for a pure read-only membership helper in the same enclosing class.
  const others=fns.filter(fn=>fn.id!==owner.fn.id && !!parameters(fn) &&
    !!entityId(parameters(fn)!,spec.entity) && nameOf(fn)!=='__init__');
  if(others.some(fn=>fn.parent?.id!==owner.fn.parent?.id || body(fn).length!==1 ||
    body(fn)[0].type!=='return_statement' ||
    !new RegExp('^return\\s+'+entityId(parameters(fn)!,spec.entity)+'\\s+(?:not\\s+)?in\\s+self\\.'+owner.field+'$').test(body(fn)[0].text)))return;
  return owner;
}
function finding(base:Finding,node:Node,status:'passed'|'failed',reason:string):Finding{
  return {...base,status,line:node.startPosition.row+1,column:node.startPosition.column,
    message:base.message.replace(/: static evidence not established$/,'')+': '+reason};
}
function checkMembership(c:StaticCase,req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  const s=membershipSpec(req,related);if(!s)return;
  const expected=(s.rejectPresent?'!':'')+s.entity+(s.slot?'Slot.isBooked()':'.has'+norm(s.noun)+'()');
  // Case polarity and semantic subject must agree with the requirement.
  const actual=compact(c.condition).toLowerCase();
  const canonical=expected.toLowerCase().replace(/_/g,'');
  if(actual.replace(/_/g,'')!==canonical)return base;
  const o=membershipOwner(s,fns);if(!o)return base;
  const ok=o.present===s.rejectPresent;
  return finding(base,o.members[0].stmt,ok?'passed':'failed',ok?'exact Python membership rejection guard':'membership rejection guard has reversed polarity');
}
interface Mutation {node:Node;field:string;key?:string;value?:Node;delta?:number;remove?:boolean}
function mutations(o:Owner):Mutation[]|undefined{
  const out:Mutation[]=[];
  for(const n of o.p.rest){
    const a=assignment(n);
    if(a){
      const m=new RegExp('^self\\.('+id+')\\[('+id+')\\]$').exec(compact(a.left.text));
      if(!m || !initFields(o.fn,'dictionary').includes(m[1]) || ![...o.ps,...o.p.aliases.keys()].includes(m[2]))return;
      if(!atom(a.right,o.ps) && !(a.right.type==='dictionary'&&children(a.right).every(p=>p.type==='pair'&&children(p).length===2&&children(p)[0].type==='string'&&atom(children(p)[1],o.ps))))return;
      out.push({node:n,field:m[1],key:m[2],value:a.right});continue;
    }
    if(n.type==='delete_statement'){
      const m=new RegExp('^delself\\.('+id+')\\[('+id+')\\]$').exec(compact(n.text));
      if(!m || !initFields(o.fn,'dictionary').includes(m[1]) || ![...o.ps,...o.p.aliases.keys()].includes(m[2]))return;
      out.push({node:n,field:m[1],key:m[2],remove:true});continue;
    }
    const m=new RegExp('^self\\.('+id+')(\\+=|-=)(-?\\d+)$').exec(compact(n.text));
    if(m&&n.type==='expression_statement'&&children(n)[0]?.type==='augmented_assignment'&&initFields(o.fn,'integer').includes(m[1])){
      if(!Number.isSafeInteger(Number(m[3])))return;
      out.push({node:n,field:m[1],delta:Number(m[3])*(m[2]==='+='?1:-1)});continue;
    }
    // Nothing else is proved: branches, calls, returns, aliasing, reassignment.
    return;
  }
  return out;
}
function ownerForRecord(r:NonNullable<ReturnType<typeof recordSpec>>,related:Requirement[],fns:Node[]):Owner|undefined{
  const s=unique(related.map(x=>membershipSpec(x,related)).filter((x):x is Membership=>!!x&&norm(x.operation)===norm(r.operation)&&norm(x.entity)===norm(r.entity)&&sameRecord(x.noun,r.noun)&&!!x.slot===!!r.slot&&x.rejectPresent!==r.remove));
  if(!s)return;
  const owner=membershipOwner(s,fns);
  return owner?.present===s.rejectPresent?owner:undefined;
}
function checkState(req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  const r=recordSpec(req);
  if(r){
    const o=ownerForRecord(r,related,fns);if(!o)return base;
    const ms=mutations(o);if(!ms)return base;
    const m=unique(ms.filter(x=>x.field===o.field));
    if(!m||m.key!==o.key)return base;
    if(!!m.remove!==r.remove)return finding(base,m.node,'failed','opposite collection mutation');
    if(!r.remove && m.value?.type==='none')return base;
    if(!r.remove&&r.slot){
      if(m.value?.type!=='dictionary')return base;
      const keys=children(m.value).map(p=>children(p));
      // Exact parameter identity in the stored record, not just a slot key.
      if(![o.first!,o.entity,o.hour!].every(param=>keys.filter(([k])=>k&&norm(k.text.slice(1,-1))===norm(param)).length===1&&keys.some(([k,v])=>k&&norm(k.text.slice(1,-1))===norm(param)&&v?.type==='identifier'&&v.text===param)))return base;
    }
    return finding(base,m.node,'passed',r.remove?'exact keyed deletion after presence guard':'exact keyed insertion after absence guard');
  }
  if(req.kind!=='postcondition')return;
  const m=/^Successful (\w+) (increases|decreases) the ([a-z ]+) count by exactly (one|[1-9]\d*)$/i.exec(text(req.text));
  if(!m)return;
  // Anchor counter to the same operation as its record contract.
  const record=unique(related.map(recordSpec).filter((x):x is NonNullable<ReturnType<typeof recordSpec>>=>!!x&&norm(x.operation)===norm(m[1])));
  const o=record&&ownerForRecord(record,related,fns);if(!o)return base;
  const field=unique(initFields(o.fn,'integer').filter(f=>sameRecord(f.replace(/_count$/i,''),m[3])));
  if(!field)return base;
  const ms=mutations(o);if(!ms)return base;
  const actual=unique(ms.filter(x=>x.field===field));if(actual?.delta===undefined)return base;
  const expected=(m[4].toLowerCase()==='one'?1:Number(m[4]))*(m[2].toLowerCase()==='increases'?1:-1);
  if(!Number.isSafeInteger(expected))return base;
  return finding(base,actual.node,actual.delta===expected?'passed':'failed',actual.delta===expected?'exact unconditional counter delta':'counter delta differs from requirement');
}

type Expr = string | {op:string;left:Expr;right:Expr};
const binary=(op:string,left:Expr,right:Expr):Expr=>({op,left,right});
function expression(n:Node,known:string[]):Expr|undefined{
  n=unwrap(n);
  if(n.type==='identifier'&&known.includes(n.text))return n.text;
  if(n.type==='integer'&&integer.test(n.text))return n.text;
  if(n.type!=='binary_operator')return;
  const l=n.childForFieldName('left'),r=n.childForFieldName('right');
  const op=n.childForFieldName('operator')?.text;
  if(!l||!r||!op||!['+','-','*','/'].includes(op))return;
  const left=expression(l,known),right=expression(r,known);
  return left!==undefined&&right!==undefined?binary(op,left,right):undefined;
}
function vars(e:Expr):string[]{return typeof e==='string' ? integer.test(e)?[]:[e] : [...vars(e.left),...vars(e.right)];}
function shape(e:Expr):string{return typeof e==='string'?'x':'('+shape(e.left)+','+shape(e.right)+')';}
function formula(req:Requirement,names:string[]):{target:string;expected:Expr}|undefined{
  if(req.kind!=='businessRule')return;
  const m=/^Calculate the ([a-z ]+) as ([a-z0-9 ]+)$/i.exec(text(req.text));if(!m)return;
  const target=bind(names,m[1]);if(!target)return;
  let p=/^([a-z ]+) multiplied by ([a-z ]+) plus ([a-z ]+)$/i.exec(m[2]);
  if(p){
    const a=bind(names,p[1]),b=bind(names,p[2]),c=bind(names,p[3]);
    if(a&&b&&c&&![a,b,c].includes(target))return {target,expected:binary('+',binary('*',a,b),c)};
  }
  // Bounded English construction: "A multiplied by one minus B divided by N"
  // is interpreted as A * (1 - B / N). Other natural language is unsupported.
  p=/^([a-z ]+) multiplied by one minus (?:the )?([a-z ]+) divided by ([1-9]\d*)$/i.exec(m[2]);
  if(p){
    const a=bind(names,p[1]),b=bind(names,p[2]);
    if(a&&b&&![a,b].includes(target))return {target,expected:binary('*',a,binary('-','1',binary('/',b,p[3])))};
  }
}
function checkFormula(req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  const possible:{stmt:Node;fn:Node;inputs:string[];expected:Expr;actual:Expr}[]=[];
  for(const fn of fns){
    const ps=parameters(fn);if(!ps)continue;
    const p=prefix(fn,ps);if(!p||p.aliases.size)continue;
    const known=[...ps], assignments=new Map<string,{stmt:Node;expr:Expr}>();
    let returned:string|undefined, valid=true;
    for(const n of p.rest){
      const a=assignment(n);
      if(a&&a.left.type==='identifier'&&!known.some(k=>norm(k)===norm(a.left.text))){
        const expr=expression(a.right,known);
        if(expr===undefined){valid=false;break;}
        known.push(a.left.text);assignments.set(a.left.text,{stmt:n,expr});continue;
      }
      const xs=children(n);
      if(n.type==='return_statement'&&n.id===p.rest.at(-1)?.id&&xs.length===1&&xs[0].type==='identifier'&&known.includes(xs[0].text)){returned=xs[0].text;continue;}
      valid=false;break;
    }
    if(!valid||!returned)continue;
    const spec=formula(req,known);if(!spec)continue;
    const actual=assignments.get(spec.target);if(!actual)continue;
    const live=new Set<string>();
    const visit=(v:string)=>{if(live.has(v))return;live.add(v);const a=assignments.get(v);if(a)vars(a.expr).forEach(visit);};
    visit(returned);
    // Reject unused/dead calculations and target expressions whose expected
    // names were not available before the assignment.
    const available=known.slice(0,known.indexOf(spec.target));
    if(!live.has(spec.target)||vars(spec.expected).some(v=>!available.includes(v)))continue;
    // Intermediate values are accepted only if a separate explicit formula
    // names that value as an operand of the returned calculation. Otherwise
    // require the actual target to be the return value.
    if(returned!==spec.target && !related.some(other=>{
      const next=formula(other,known);
      return next?.target===returned&&vars(next.expected).includes(spec.target);
    }))continue;
    possible.push({stmt:actual.stmt,fn,inputs:vars(spec.expected).filter(v=>ps.includes(v)),expected:spec.expected,actual:actual.expr});
  }
  const p=unique(possible);if(!p||!p.inputs.length||fns.some(fn=>fn.id!==p.fn.id&&p.inputs.every(v=>!!bind(parameters(fn)??[],v))))return base;
  if(JSON.stringify(p.expected)===JSON.stringify(p.actual))return finding(base,p.stmt,'passed','exact arithmetic expression assigned and used by return');
  // An operator/constant mutation with identical tree shape and variable
  // positions is a bounded contradiction. Algebraic rewrites remain unknown.
  if(shape(p.expected)===shape(p.actual)&&JSON.stringify(vars(p.expected))===JSON.stringify(vars(p.actual)))
    return finding(base,p.stmt,'failed','arithmetic expression contradicts required formula');
  return base;
}


// Batch 3B: explicit named collections, record fields, and branch contracts.
// Each recognizer is anchored to requirement wording and unique AST identities.
// No project/module/case IDs or source comments are used as evidence.
const keyEq = (a:string,b:string) => identifierKey(a)===identifierKey(b);
const bindKey = (names:string[], phrase:string) => unique(names.filter(n=>keyEq(n,phrase.trim())));
const literal = (n:Node|undefined|null):string|undefined =>
  n?.type==='string' && /^(?:"[A-Za-z0-9_-]+"|'[A-Za-z0-9_-]+')$/.test(n.text) ? n.text.slice(1,-1) : undefined;
const literalKey = (s:string) => s.toLowerCase().replace(/[-_ ]/g,'');
const terminalReturn = (n:Node|undefined,expr:string) =>
  n?.type==='return_statement'&&children(n).length===1&&compact(children(n)[0].text)===expr;
function directCall(n:Node,method:string):Node[]|undefined {
  const call=n.type==='expression_statement'&&children(n).length===1?children(n)[0]:undefined;
  if(call?.type!=='call'||call.childForFieldName('function')?.text!==method)return;
  return children(call.childForFieldName('arguments'));
}
function enumGuard(n:Node,ps:string[]):{param:string;values:string[];rejectPresent:boolean}|undefined {
  const xs=children(unwrap(n));
  if(unwrap(n).type!=='comparison_operator'||xs.length!==2||!ps.includes(xs[0].text)||xs[1].type!=='tuple')return;
  const op=compact(n.text).slice(xs[0].text.length,compact(n.text).length-compact(xs[1].text).length);
  if(op!=='in'&&op!=='notin')return;
  const vals=children(xs[1]).map(literal);
  if(vals.length<2||vals.some(v=>v===undefined)||new Set(vals).size!==vals.length)return;
  return {param:xs[0].text,values:vals as string[],rejectPresent:op==='in'};
}
function literalSetEq(a:string[],b:string[]):boolean{
  return a.length===b.length&&a.every(x=>b.includes(x))&&new Set(a).size===a.length;
}
function locals(fn:Node):string[]|undefined{
  const ps=parameters(fn);
  if(!ps||new Set(ps.map(identifierKey)).size!==ps.length)return;
  return ps;
}
interface NamedMembership {entity:string;collection:string;rejectPresent:boolean}
function namedMembershipSpec(req:Requirement):NamedMembership|undefined{
  if(req.kind!=='precondition'&&req.kind!=='constraint')return;
  const m=/^Reject [a-z ]+ if (?:the |its )([a-z]+) identifier (already exists|does not exist) in the ([a-z ]+)$/i.exec(text(req.text));
  if(m)return {entity:m[1],collection:m[3],rejectPresent:m[2].toLowerCase()==='already exists'};
}
function exactCollectionCandidate(c:StaticCase,s:NamedMembership):boolean{
  const m=/^(!?)(\w+)\.containsKey\((\w+)\)$/.exec(compact(c.condition));
  return !!m&&Boolean(m[1])===s.rejectPresent&&keyEq(m[2],s.collection)&&keyEq(m[3],s.entity+' id');
}
interface Initial {field:string;node:Node;mode:'dictionary'|'list'|'set'|'parameter'}
function initialFields(fn:Node):Initial[]|undefined{
  const init=unique(children(fn.parent).filter(n=>n.type==='function_definition'&&nameOf(n)==='__init__'));
  const args=init&&locals(init);if(!init||!args)return;
  const out:Initial[]=[];
  for(const stmt of body(init)){
    const a=assignment(stmt),m=a&&fieldPattern.exec(a.left.text);if(!a||!m)return;
    let mode:Initial['mode']|undefined;
    if(a.right.type==='dictionary'&&children(a.right).length===0)mode='dictionary';
    if(a.right.type==='list'&&children(a.right).length===0)mode='list';
    if(a.right.type==='call'&&a.right.text==='set()')mode='set';
    if(a.right.type==='identifier'&&args.includes(a.right.text)&&keyEq(a.right.text,m[1]))mode='parameter';
    if(mode)out.push({field:m[1],node:stmt,mode});
    else return;
  }
  return new Set(out.map(v=>identifierKey(v.field))).size===out.length?out:undefined;
}
interface NamedOwner {fn:Node;ps:string[];p:Prefix;field:string;key:string;guard:Guard;present:boolean;index?:string;append?:Node}
function membershipGuard(p:Prefix,key:string,field:string):{guard:Guard;present:boolean}|undefined{
  const matches=p.guards.filter(g=>[key+'inself.'+field,key+'notinself.'+field].includes(compact(unwrap(g.condition).text)));
  const guard=unique(matches);if(!guard||p.guards.some(g=>g!==guard&&compact(g.condition.text).includes('self.'+field)))return;
  return {guard,present:compact(unwrap(guard.condition).text)===key+'inself.'+field};
}
function recordFields(n:Node,ps:string[]):Map<string,string>|undefined{
  if(n.type!=='dictionary')return;
  const out=new Map<string,string>();
  for(const pair of children(n)){
    const k=literal(pair.childForFieldName('key')),v=pair.childForFieldName('value');
    if(pair.type!=='pair'||k===undefined||!v||v.type!=='identifier'||!ps.includes(v.text)||out.has(identifierKey(k)))return;
    out.set(identifierKey(k),v.text);
  }
  return out;
}
function onlyOwner(fn:Node,ps:string[],fns:Node[]):boolean{
  // A second method with any overlapping bound inputs is ambiguous. Constructors
  // are not operations. Other methods may not mutate tracked fields either.
  return !fns.some(o=>o.id!==fn.id&&nameOf(o)!=='__init__'&&
    (o.parent?.id===fn.parent?.id||ps.some(p=>!!bindKey(locals(o)??[],p))));
}
function namedOwner(s:NamedMembership,fns:Node[]):NamedOwner|undefined{
  const candidates:NamedOwner[]=[];
  for(const fn of fns){
    const ps=locals(fn);if(!ps||nameOf(fn)==='__init__')continue;
    const key=bindKey(ps,s.entity+' id');if(!key)continue;
    const initial=initialFields(fn),col=initial&&unique(initial.filter(f=>keyEq(f.field,s.collection)));
    if(!col)continue;
    const p=prefix(fn,ps);if(!p||p.aliases.size||!onlyOwner(fn,[key],fns))continue;
    if(col.mode==='dictionary'||col.mode==='parameter'){
      const g=membershipGuard(p,key,col.field);if(g)candidates.push({fn,ps,p,field:col.field,key,...g});
    } else if(col.mode==='list'&&s.rejectPresent){
      // A history index is evidence only if it is initialized empty and kept
      // in lockstep with exactly one append of a record containing that key.
      const index=initial&&unique(initial.filter(f=>f.mode==='set'&&
        [s.entity+' ids',s.entity+' identifiers'].some(n=>keyEq(n,f.field))));
      if(!index)continue;
      const g=membershipGuard(p,key,index.field);if(!g)continue;
      const [append,add,ret]=p.rest;
      if(p.rest.length!==2&&p.rest.length!==3)continue;
      const args=directCall(append,'self.'+col.field+'.append'),ids=directCall(add,'self.'+index.field+'.add');
      const fields=args?.length===1?recordFields(args[0],ps):undefined;
      if(!fields||fields.get(identifierKey(s.entity+' id'))!==key||ids?.length!==1||ids[0].text!==key||
        (ret&&!terminalReturn(ret,'self.'+col.field+'[-1]')))continue;
      candidates.push({fn,ps,p,field:col.field,key,index:index.field,append,...g});
    }
  }
  return unique(candidates);
}
function checkNamedMembership(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined{
  const s=namedMembershipSpec(req);if(!s)return;
  if(!exactCollectionCandidate(c,s))return base;
  const o=namedOwner(s,fns);if(!o)return base;
  const ok=o.present===s.rejectPresent;
  return finding(base,o.guard.stmt,ok?'passed':'failed',ok?'exact named collection membership guard':'named collection rejection has reversed polarity');
}
function splitFields(s:string):string[]{
  return s.replace(/,? and /g,',').split(',').map(x=>x.trim());
}
function fieldBinding(ps:string[],phrase:string,entity:string):string|undefined{
  const direct=bindKey(ps,phrase),prefixed=bindKey(ps,entity+' '+phrase);
  return direct&&prefixed&&direct!==prefixed?undefined:direct??prefixed;
}
function completeRecord(fields:Map<string,string>,ps:string[],phrases:string[],entity:string):boolean{
  return phrases.length>0&&phrases.every(phrase=>{
    const param=fieldBinding(ps,phrase,entity);
    return !!param&&fields.get(identifierKey(param))===param;
  });
}
function checkNamedRecord(req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  if(req.kind!=='postcondition')return;
  const insert=/^Successful [a-z ]+ adds an? ([a-z]+) record with the supplied ([a-z ,]+)$/i.exec(text(req.text));
  const append=/^Successful [a-z ]+ appends exactly one record containing ([a-z ,]+)$/i.exec(text(req.text));
  if(!insert&&!append)return;
  const s=unique(related.map(namedMembershipSpec).filter((m):m is NamedMembership=>!!m&&m.rejectPresent&&
    (!insert||keyEq(m.entity,insert[1]))));
  if(!s)return base;
  const o=namedOwner(s,fns);if(!o||!o.present)return base;
  if(insert){
    const [stmt,ret]=o.p.rest;
    if(o.index||o.p.rest.length<1||o.p.rest.length>2)return base;
    const a=assignment(stmt),location='self.'+o.field+'['+o.key+']';
    if(!a||compact(a.left.text)!==location||(ret&&!terminalReturn(ret,location)))return base;
    const fields=recordFields(a.right,o.ps);
    if(!fields||!completeRecord(fields,o.ps,splitFields(insert[2]),s.entity))return base;
    return finding(base,stmt,'passed','exact keyed record insertion with supplied fields');
  }
  if(!o.index||!o.append)return base;
  const fields=recordFields(directCall(o.append,'self.'+o.field+'.append')![0],o.ps);
  if(!fields||!completeRecord(fields,o.ps,splitFields(append![1]),s.entity))return base;
  return finding(base,o.append,'passed','one complete record appended with synchronized identity index');
}
function checkEnum(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined{
  if(req.kind!=='constraint')return;
  const m=/^([A-Za-z ]+) must be either ([A-Z][A-Z0-9_]*) or ([A-Z][A-Z0-9_]*)$/.exec(text(req.text));
  if(!m)return;
  const expected=[m[2],m[3]];
  const candidate=/^(\w+)==['"]([A-Z0-9_]+)['"]\|\|\1==['"]([A-Z0-9_]+)['"]$/.exec(compact(c.condition));
  if(!candidate||!keyEq(candidate[1],m[1])||!literalSetEq(expected,[candidate[2],candidate[3]]))return base;
  const possible:{guard:Guard;en:NonNullable<ReturnType<typeof enumGuard>>}[]=[];
  for(const fn of fns){
    const ps=locals(fn),param=ps&&bindKey(ps,m[1]);if(!ps||!param||!onlyOwner(fn,[param],fns))continue;
    const p=prefix(fn,ps);if(!p)continue;
    for(const guard of p.guards){const en=enumGuard(guard.condition,ps);if(en?.param===param)possible.push({guard,en});}
  }
  const o=unique(possible);if(!o||!literalSetEq(o.en.values,expected))return base;
  return finding(base,o.guard.stmt,o.en.rejectPresent?'failed':'passed',o.en.rejectPresent?'enumeration rejection has reversed polarity':'exact allowed enumeration guard');
}


type Relation={left:string;op:string;right:string};
const inverseOps:Record<string,string>={'<':'>=','>':'<=','<=':'>','>=':'<','==':'!=','!=':'=='};
const reverseOps:Record<string,string>={'<':'>','>':'<','<=':'>=','>=':'<=','==':'==','!=':'!='};
function relation(s:string):Relation|undefined{
  const m=/^(\w+(?:\+\w+)?|-?\d+)(<=|>=|==|!=|<|>)(\w+|-?\d+)$/.exec(compact(s));
  if(m)return {left:m[1],op:m[2],right:m[3]};
}
function relEqual(a:Relation,b:Relation):boolean{
  return keyEq(a.left,b.left)&&keyEq(a.right,b.right)&&a.op===b.op||
    keyEq(a.left,b.right)&&keyEq(a.right,b.left)&&a.op===reverseOps[b.op];
}
const invertRel=(r:Relation):Relation=>({...r,op:inverseOps[r.op]});
function relationResult(actual:Relation,expected:Relation):'passed'|'failed'|undefined{
  if(relEqual(actual,expected))return 'passed';
  if(relEqual(actual,invertRel(expected)))return 'failed';
  // Strictness or direction swapped at the same operands. Both are bounded
  // contradictions for the comparison's local integer/numeric guard.
  if(['<','>','<=','>='].includes(actual.op)&&['<','>','<=','>='].includes(expected.op)&&
     (keyEq(actual.left,expected.left)&&keyEq(actual.right,expected.right)||
      keyEq(actual.left,expected.right)&&keyEq(actual.right,expected.left)))return 'failed';
}
function splitBoolean(n:Node,op:'and'|'or'):Node[]{
  n=unwrap(n);
  const left=n.childForFieldName('left'),right=n.childForFieldName('right');
  if(n.type==='boolean_operator'&&left&&right&&n.childForFieldName('operator')?.text===op)
    return [...splitBoolean(left,op),...splitBoolean(right,op)];
  return [n];
}
interface QuantitySpec {operation:string;direction:'increases'|'decreases';entity:string;measure:string;amount:string}
function quantitySpec(req:Requirement):QuantitySpec|undefined{
  if(req.kind!=='postcondition')return;
  const m=/^Successful (\w+) (increases|decreases) the (\w+) ([a-z ]+) by the ([a-z ]+)$/i.exec(text(req.text));
  if(m)return {operation:m[1],direction:m[2].toLowerCase() as QuantitySpec['direction'],entity:m[3],measure:m[4],amount:m[5]};
}
interface QuantityOwner {o:NamedOwner;amount:string;current:string;location:string;
  paths:Map<string,{guard:Guard;update:Assignment}>;specs:QuantitySpec[]}
function quantityOwner(related:Requirement[],fns:Node[]):QuantityOwner|undefined{
  const specs=related.map(quantitySpec).filter((s):s is QuantitySpec=>!!s);
  if(specs.length!==2||specs[0].operation===specs[1].operation||specs[0].direction===specs[1].direction||
      !['entity','measure','amount'].every(k=>keyEq(specs[0][k as 'entity'|'measure'|'amount'],specs[1][k as 'entity'|'measure'|'amount'])))return;
  const s=specs[0];
  const membership=unique(related.map(namedMembershipSpec).filter((m):m is NamedMembership=>!!m&&!m.rejectPresent&&keyEq(m.entity,s.entity)));
  if(!membership)return;
  const o=namedOwner(membership,fns);if(!o||o.present||o.index)return;
  const amount=bindKey(o.ps,s.amount);
  if(!amount)return;
  const [read,branch,ret]=o.p.rest,readAssignment=read&&assignment(read);
  if(o.p.rest.length!==3||!readAssignment||readAssignment.left.type!=='identifier'||o.ps.includes(readAssignment.left.text))return;
  const current=readAssignment.left.text;
  if(!keyEq(current,'current '+s.measure))return;
  const value=readAssignment.right;
  if(value.type!=='subscript')return;
  const outer=value.childForFieldName('value'),key=value.childForFieldName('subscript');
  if(!outer||compact(outer.text)!=='self.'+o.field+'['+o.key+']'||!keyEq(literal(key)??'',s.measure))return;
  const location=compact(value.text);
  if(!terminalReturn(ret,location)||branch.type!=='if_statement')return;
  const selector=branch.childForFieldName('condition'),els=branch.childForFieldName('alternative');
  if(selector?.type!=='comparison_operator'||els?.type!=='else_clause')return;
  const sc=children(selector),opValue=literal(sc[1]);
  if(sc.length!==2||!o.ps.includes(sc[0].text)||!opValue||compact(selector.text)!==sc[0].text+'=='+sc[1].text)return;
  const en=unique(o.p.guards.map(g=>enumGuard(g.condition,o.ps)).filter(g=>g?.param===sc[0].text));
  const ops=specs.map(q=>q.operation.toUpperCase());
  if(!en||en.rejectPresent||!literalSetEq(en.values,ops)||!ops.includes(opValue))return;
  const other=ops.find(x=>x!==opValue)!;
  const paths=new Map<string,{guard:Guard;update:Assignment}>();
  for(const [op,n] of [[opValue,branch.childForFieldName('consequence')],[other,els.childForFieldName('body')]] as const){
    const stmts=children(n);if(stmts.length!==2)return;
    const cond=raises(stmts[0]);const update=assignment(stmts[1]);
    if(!cond||!update||compact(update.left.text)!==location)return;
    // No unrelated mutation or call anywhere in either branch.
    const expr=expression(update.right,[current,amount]);
    if(expr===undefined||typeof expr==='string'||!['+','-'].includes(expr.op)||expr.left!==current||expr.right!==amount)return;
    const r=relation(cond.text);
    if(!r||![r.left,r.right].flatMap(t=>t.split('+')).every(x=>[current,amount].includes(x)||integer.test(x)))return;
    paths.set(op,{guard:{stmt:stmts[0],condition:cond},update});
  }
  return {o,amount,current,location,paths,specs};
}
function checkQuantityUpdate(req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  const spec=quantitySpec(req);if(!spec)return;
  const owner=quantityOwner(related,fns);if(!owner)return base;
  const path=owner.paths.get(spec.operation.toUpperCase());if(!path)return base;
  const expr=expression(path.update.right,[owner.current,owner.amount]);
  if(!expr||typeof expr==='string')return base;
  const expected=spec.direction==='increases'?'+':'-';
  return finding(base,path.update.stmt,expr.op===expected?'passed':'failed',
    expr.op===expected?'exact quantity update on selected operation branch':'quantity update uses opposite direction');
}
function checkQuantityGuard(c:StaticCase,req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  if(req.kind!=='constraint'&&req.kind!=='precondition')return;
  const simple=/^Reject [a-z ]+ (\w+) if the ([a-z ]+) exceeds ([a-z ]+)$/i.exec(text(req.text));
  const combined=/^Reject [a-z ]+ (\w+) if ([a-z ]+) plus ([a-z ]+) exceeds (\d+) units for that (\w+)$/i.exec(text(req.text));
  if(!simple&&!combined)return;
  const owner=quantityOwner(related,fns);if(!owner)return base;
  const spec=owner.specs.find(s=>s.operation.toLowerCase()===(simple??combined)![1].toLowerCase());
  if(!spec)return base;
  let rejected:Relation;
  if(simple){
    if(!keyEq(simple[2],spec.amount)||!keyEq(simple[3],'current '+spec.measure))return base;
    rejected={left:owner.amount,op:'>',right:owner.current};
  }else{
    if(!keyEq(combined![2],'current '+spec.measure)||!keyEq(combined![3],spec.amount)||!keyEq(combined![5],spec.entity))return base;
    rejected={left:owner.current+'+'+owner.amount,op:'>',right:combined![4]};
  }
  const candidate=relation(c.condition);
  // Exact operands, bound literal and polarity must match original requirement.
  const mapRel=(r:Relation):Relation=>({left:r.left.split('+').map(x=>keyEq(x,owner.current)?owner.current:keyEq(x,owner.amount)?owner.amount:x).join('+'),right:keyEq(r.right,owner.current)?owner.current:keyEq(r.right,owner.amount)?owner.amount:r.right,op:r.op});
  if(!candidate||!relEqual(mapRel(candidate),invertRel(rejected)))return base;
  const guard=owner.paths.get(spec.operation.toUpperCase())?.guard;
  const actual=guard&&relation(guard.condition.text);
  const status=actual&&relationResult(actual,rejected);
  if(!guard||!status)return base;
  return finding(base,guard.stmt,status,status==='passed'?'exact rejection comparison on selected operation branch':'operation branch comparison contradicts required boundary');
}

interface NumericSpec {subject:string;allowed:Relation[]}
function numericSpec(req:Requirement):NumericSpec|undefined{
  if(req.kind!=='constraint')return;
  const t=text(req.text);
  let m=/^([a-z ]+) must be a non-negative whole number$/i.exec(t);
  if(m)return {subject:m[1],allowed:[{left:m[1],op:'>=',right:'0'}]};
  m=/^([a-z ]+) must be a whole number between (\d+) and (\d+) inclusive$/i.exec(t);
  if(m)return {subject:m[1],allowed:[{left:m[1],op:'>=',right:m[2]},{left:m[1],op:'<=',right:m[3]}]};
  m=/^([a-z ]+) must be a whole number greater than (?:the )?([a-z ]+) and no greater than (\d+)$/i.exec(t);
  if(m)return {subject:m[1],allowed:[{left:m[1],op:'>',right:m[2]},{left:m[1],op:'<=',right:m[3]}]};
}
function bindRelations(relations:Relation[],ps:string[]):Relation[]|undefined{
  const out:Relation[]=[];
  for(const r of relations){
    // Allow explicit "quantity" descriptor for the uniquely named quantity
    // parameter only if the exact phrase is not itself a parameter.
    const resolve=(x:string)=>integer.test(x)?x:bindKey(ps,x)??(x.toLowerCase().endsWith(' quantity')?bindKey(ps,x.slice(0,-9)):undefined);
    const left=resolve(r.left),right=resolve(r.right);
    if(!left||!right)return;
    out.push({left,right,op:r.op});
  }
  return out;
}
function candidateRelations(candidate:string,ps:string[]):Relation[]|undefined{
  const rs=candidate.split(/&&/).map(relation);if(rs.some(x=>!x))return;
  return bindRelations(rs as Relation[],ps);
}
function equalRelations(a:Relation[],b:Relation[]):boolean{
  return a.length===b.length&&a.every(x=>b.filter(y=>relEqual(x,y)).length===1);
}
function checkVariableRange(c:StaticCase,req:Requirement,fns:Node[],base:Finding):Finding|undefined{
  const spec=numericSpec(req);
  if(!spec||!spec.allowed.some(r=>!integer.test(r.right)))return;
  const matches:{p:Prefix;param:string;allowed:Relation[]}[]=[];
  for(const fn of fns){
    const ps=locals(fn);if(!ps)continue;
    const allowed=bindRelations(spec.allowed,ps);if(!allowed)continue;
    const param=allowed[0].left,cs=candidateRelations(c.condition,ps);
    if(!cs||!equalRelations(cs,allowed)||!onlyOwner(fn,[param],fns))continue;
    const p=prefix(fn,ps);if(p)matches.push({p,param,allowed});
  }
  const m=unique(matches);if(!m)return base;
  // Explicit type guard plus exactly the complement of both comparisons.
  const expected=m.allowed.map(invertRel);
  const seen:Relation[]=[];let hasType=false;let last:Node|undefined;
  for(const g of m.p.guards){
    const ts=splitBoolean(g.condition,'or');
    const relevant=ts.some(n=>new RegExp('\\b'+m.param+'\\b').test(n.text));if(!relevant)continue;
    for(const t of ts){
      if(compact(t.text)==='type('+m.param+')isnotint'){hasType=true;continue;}
      const r=relation(t.text);if(!r||r.left!==m.param)return base;
      if(!expected.some(e=>relEqual(r,e))){
        if(expected.some(e=>relationResult(r,e)==='failed'))return finding(base,g.stmt,'failed','relational range guard contradicts required bound');
        return base;
      }
      seen.push(r);last=g.stmt;
    }
  }
  return last&&hasType&&equalRelations(seen,expected)?finding(base,last,'passed','exact whole-number relational range guard'):base;
}


// A small integer difference-constraint checker for ordered literal return
// branches. It decides feasibility of conjunctions, not arbitrary Python.
type Clauses=Relation[][];
function conjunction(a:Clauses,b:Clauses):Clauses|undefined{
  if(a.length*b.length>128)return;
  return a.flatMap(x=>b.map(y=>[...x,...y]));
}
function negatedConjunction(rs:Relation[]):Clauses{
  return rs.map(r=>[invertRel(r)]);
}
function feasible(rs:Relation[]):boolean|undefined{
  // Expand != into strictly less/greater, with a bounded number of branches.
  let alternatives:Clauses=[[]];
  for(const r of rs){
    const next=conjunction(alternatives,r.op==='!='?[[{...r,op:'<'}],[{...r,op:'>'}]]:[[r]]);
    if(!next)return;alternatives=next;
  }
  for(const path of alternatives){
    const vars=new Set<string>(['#zero']);
    const edges:{from:string;to:string;weight:number}[]=[];
    const term=(v:string):{name:string;constant:number}|undefined=>{
      if(integer.test(v)){const n=Number(v);return Number.isSafeInteger(n)&&Math.abs(n)<=100000000?{name:'#zero',constant:n}:undefined;}
      if(!/^\w+$/.test(v))return;
      vars.add(v);return {name:v,constant:0};
    };
    for(const r of path){
      const x=term(r.left),y=term(r.right);if(!x||!y)return;
      const le=(a:typeof x,b:typeof y,strict:boolean)=>edges.push({from:b.name,to:a.name,weight:b.constant-a.constant-(strict?1:0)});
      switch(r.op){
        case '<':le(x,y,true);break;
        case '<=':le(x,y,false);break;
        case '>':le(y,x,true);break;
        case '>=':le(y,x,false);break;
        case '==':le(x,y,false);le(y,x,false);break;
        default:return;
      }
    }
    if(vars.size>12||edges.length>128)return;
    const d=new Map([...vars].map(v=>[v,0]));
    let contradiction=false;
    for(let i=0;i<vars.size;i++){
      let changed=false;
      for(const e of edges){const v=d.get(e.from)!+e.weight;if(v<d.get(e.to)!){d.set(e.to,v);changed=true;}}
      if(!changed)break;
      if(i===vars.size-1)contradiction=true;
    }
    if(!contradiction)return true;
  }
  return false;
}
function returnRule(req:Requirement):{label:string;relations:Relation[]}|undefined{
  if(req.kind!=='businessRule')return;
  const m=/^Return an? ([a-z -]+) alert exactly when ([a-z ]+)$/i.exec(text(req.text));if(!m)return;
  const rel=/^([a-z ]+?) (equals|is greater than|exceeds|is less than) ([a-z ]+?)(?: and (less than or equal to|greater than or equal to) ([a-z ]+))?$/i.exec(m[2]);if(!rel)return;
  const value=(s:string)=>s.replace(/^the /i,'').toLowerCase()==='zero'?'0':s.replace(/^the /i,'');
  const op=rel[2]==='equals'?'==':rel[2]==='is less than'?'<':'>';
  const relations=[{left:rel[1],op,right:value(rel[3])}];
  if(rel[4])relations.push({left:rel[1],op:rel[4]==='less than or equal to'?'<=':'>=',right:value(rel[5])});
  return {label:literalKey(m[1]),relations};
}
function directNumericDomain(p:Prefix,ps:string[],related:Requirement[]):Relation[]|undefined{
  if(ps.length>6)return;
  const domain:Relation[]=[];const specified=new Set<string>();
  for(const req of related){
    const spec=numericSpec(req);if(!spec)continue;
    const bound=bindRelations(spec.allowed,ps);if(!bound)return;
    const subject=bound[0].left;
    if(specified.has(subject))return;
    specified.add(subject);domain.push(...bound);
  }
  const typeChecked=new Set<string>();
  for(const g of p.guards){
    for(const n of splitBoolean(g.condition,'or')){
      const t=compact(n.text);
      const param=ps.find(p=>t==='type('+p+')isnotint');
      if(param){typeChecked.add(param);continue;}
      const r=relation(t);
      if(!r||!ps.includes(r.left)||(!ps.includes(r.right)&&!integer.test(r.right)))return;
      // Explicit requirement constraints define valid inputs for the return
      // contract. Rejection guard correctness is checked separately. When a
      // subject is not specified, use only its exact entry guard complement.
      if(!specified.has(r.left))domain.push(invertRel(r));
    }
  }
  if(!ps.every(p=>typeChecked.has(p))||!specified.size||feasible(domain)!==true)return;
  return domain;
}
function checkLiteralReturn(c:StaticCase,req:Requirement,related:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  const spec=returnRule(req);if(!spec)return;
  const owners:{domain:Relation[];expected:Relation[];paths:{label:string;clauses:Clauses;node:Node}[]}[]=[];
  for(const fn of fns){
    const ps=locals(fn);if(!ps||!onlyOwner(fn,ps,fns))continue;
    const expected=bindRelations(spec.relations,ps),cand=candidateRelations(c.condition,ps);
    if(!expected||!cand||!equalRelations(expected,cand))continue;
    const p=prefix(fn,ps);if(!p||p.aliases.size||!p.rest.length||p.rest.length>8)continue;
    const domain=directNumericDomain(p,ps,related);if(!domain)continue;
    let remaining:Clauses=[[]];let valid=true;
    const paths:{label:string;clauses:Clauses;node:Node}[]=[];
    for(const [i,stmt] of p.rest.entries()){
      if(stmt.type==='return_statement'&&i===p.rest.length-1){
        const label=literal(children(stmt)[0]);if(label===undefined||children(stmt).length!==1){valid=false;break;}
        paths.push({label:literalKey(label),clauses:remaining,node:stmt});continue;
      }
      if(stmt.type!=='if_statement'||stmt.childForFieldName('alternative')||i===p.rest.length-1){valid=false;break;}
      const cond=stmt.childForFieldName('condition'),b=children(stmt.childForFieldName('consequence'));
      const label=b[0]?.type==='return_statement'&&children(b[0]).length===1?literal(children(b[0])[0]):undefined;
      if(!cond||b.length!==1||label===undefined){valid=false;break;}
      const relations=splitBoolean(cond,'and').map(n=>n.type==='comparison_operator'?relation(n.text):undefined);
      if(relations.some(r=>!r||!ps.includes(r.left)||!(ps.includes(r.right)||integer.test(r.right)))){valid=false;break;}
      const rs=relations as Relation[];
      const matching=conjunction(remaining,[rs]),next=conjunction(remaining,negatedConjunction(rs));
      if(!matching||!next){valid=false;break;}
      paths.push({label:literalKey(label),clauses:matching,node:stmt});remaining=next;
    }
    if(valid&&paths.some(p=>p.label===spec.label)&&feasible([...domain,...expected])===true)
      owners.push({domain,expected,paths});
  }
  const owner=unique(owners);if(!owner)return base;
  for(const path of owner.paths){
    const relevant=path.label===spec.label;
    const witness=conjunction(path.clauses,relevant?negatedConjunction(owner.expected):[owner.expected]);
    if(!witness)return base;
    for(const clause of witness){
      const result=feasible([...owner.domain,...clause]);
      if(result===undefined)return base;
      if(result)return finding(base,path.node,'failed','ordered return predicate contradicts required alert on valid inputs');
    }
  }
  return finding(base,owner.paths.find(p=>p.label===spec.label)!.node,'passed','ordered literal returns match required predicate on valid inputs');
}

/** Only independently understood, explicit requirement contracts can
 * supersede the legacy "requires state comparison"/"business rule calculation"
 * unsupported placeholder. Other false AI classifications stay unsupported.
 */
export function evaluatePythonContract(c:StaticCase,req:Requirement,all:Requirement[],fns:Node[],base:Finding):Finding|undefined{
  if(fns.some(fn=>fn.type!=='function_definition'))return;
  const related=all.filter(x=>x.moduleId===req.moduleId);
  const legacyState=c.condition.trim()==='Cannot verify: requires state comparison'&&c.validationType==='state_update'&&c.supportedValidation===false;
  const legacyFormula=c.condition.trim()==='Cannot verify: business rule calculation'&&c.validationType==='unsupported'&&c.supportedValidation===false;
  if(legacyState)return checkState(req,related,fns,base)??checkNamedRecord(req,related,fns,base)??checkQuantityUpdate(req,related,fns,base);
  if(legacyFormula)return checkFormula(req,related,fns,base);
  if(c.supportedValidation===false || c.validationType==='unsupported'||/Cannot verify/i.test(c.expectedEvidence))return;
  return checkMembership(c,req,related,fns,base)??checkNamedMembership(c,req,fns,base)??checkEnum(c,req,fns,base)??checkQuantityGuard(c,req,related,fns,base)??checkVariableRange(c,req,fns,base)??checkLiteralReturn(c,req,related,fns,base);
}
