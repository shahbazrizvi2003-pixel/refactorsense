import type { Node } from 'web-tree-sitter';
import { positiveRejectionCondition, type StaticCase } from '../ai/generator';
import type { Requirement } from '../requirements/types';
import type { Finding } from '../gate/gate';
import { evaluatePythonContract, identifierKey } from './python-contracts';
import { patternRegistry } from './patterns';
export interface ValidationContext { cases: StaticCase[]; root?: Node; requirements: Requirement[]; sourceVersion: number }
const inverse: Record<string,string> = {'>=':'<','<=':'>','>':'<=','<':'>=','==':'!=','!=':'=='};
const reverse: Record<string,string> = {'>=':'<=','<=':'>=','>':'<','<':'>','==':'==','!=':'!='};
const comparison = /^([A-Za-z_]\w*(?:\s*\+\s*[A-Za-z_]\w*)*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|None|true|false|True|False)$/;
const simpleComparison = /^([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|None|true|false|True|False)$/;
function children(n: Node | null): Node[] { return (n?.namedChildren ?? []).filter((x): x is Node => !!x && !x.type.includes('comment')); }
function functions(n: Node): Node[] { return ['method_declaration','constructor_declaration','function_definition'].includes(n.type) ? [n] : children(n).flatMap(functions); }
function unwrap(n: Node): Node { while (n.type === 'parenthesized_expression' && children(n).length === 1) n = children(n)[0]; return n; }
function predicate(n: Node): string | undefined {
 n=unwrap(n);
 if (['unary_expression','not_operator'].includes(n.type)) {
  const child=children(n)[0]; if (!child || !/^(?:!|not\b)/.test(n.text.trim())) return;
  const p=predicate(child); const m=p && comparison.exec(p); return m ? m[1]+inverse[m[2]]+m[3] : undefined;
 }
 // Phase 06.1: Handle member access (this.field)
 if (n.type === 'member_access' || n.type === 'field_access') {
   const obj = n.childForFieldName('object');
   const field = n.childForFieldName('field');
   
   if (obj?.text === 'this' && field) {
     const fieldName = field.text;
     const parent = n.parent;
     if (parent && ['binary_expression','comparison_operator'].includes(parent.type)) {
       const parentText = parent.text.replace(/\s/g, '');
       const m = comparison.exec(parentText);
       if (m && m[1].includes(fieldName)) {
         return m[1] + m[2] + m[3];
       }
       const identifierComparison = /^this\.([A-Za-z_]\w*)\s*(>=|<=|>|<|==|!=)\s*([A-Za-z_]\w*)$/.exec(parentText);
       if (identifierComparison && identifierComparison[1] === fieldName) {
         return identifierComparison[1] + identifierComparison[2] + identifierComparison[3];
       }
     }
     return fieldName + '==true';
   }
 }
 if (n.type === 'identifier') return n.text+'==true';
 if (!['binary_expression','comparison_operator'].includes(n.type)) return;
 const text=n.text.replace(/\bis\s+not\b/g,'!=').replace(/\bis\b/g,'==').replace(/\s/g,'');
 const m=comparison.exec(text); if(m) return m[1]+m[2]+m[3].replace('None','null').replace('True','true').replace('False','false');
 const r=/^(-?\d+|null|None|true|false|True|False)(>=|<=|==|!=|>|<)([A-Za-z_]\w*)$/.exec(text);
 if (r) return r[3]+reverse[r[2]]+r[1].replace('None','null').replace('True','true').replace('False','false');
 const idPair=/^([A-Za-z_]\w*)(>=|<=|==|!=|>|<)([A-Za-z_]\w*)$/.exec(text);
 return idPair ? idPair[1]+idPair[2]+idPair[3] : undefined;
}
function throwsDirectly(n: Node | null): boolean {
 if (!n) return false;
 if (['throw_statement','raise_statement'].includes(n.type)) return children(n).length > 0;
 const c=children(n); return ['block'].includes(n.type) && c.length===1 && throwsDirectly(c[0]);
}
function hasParameter(fn: Node, name: string): boolean {
 return children(fn.childForFieldName('parameters')).some(p=> (p.type==='identifier' && p.text===name) || p.childForFieldName('name')?.text===name);
}

function pythonParameter(fn: Node, name: string): string | undefined {
 const normalize = identifierKey;
 const names = children(fn.childForFieldName('parameters')).map(p => {
  if (p.type === 'identifier') return p.text;
  if (p.type === 'typed_parameter') {
   const first = children(p)[0];
   return first?.type === 'identifier' ? first.text : undefined;
  }
  return undefined;
 }).filter((x): x is string => !!x && x !== 'self' && x !== 'cls');
 const matches = names.filter(x => normalize(x) === normalize(name));
 return matches.length === 1 ? matches[0] : undefined;
}

function findMatchingFunction(fns: Node[], name: string): Node | null {
 const candidates = fns.filter(fn => fn.type === 'function_definition' ? !!pythonParameter(fn, name) : hasParameter(fn, name));
 if (candidates.length === 1) return candidates[0];
 
 // Phase 06.1: Check for instance fields in Java classes; only match when a single method references the field
 const fieldMatches: Node[] = [];
 const fieldRef = new RegExp(`\\b${name}\\b`);
 for (const fn of fns) {
   if (fn.type === 'method_declaration') {
     let parent = fn.parent;
     while (parent && parent.type !== 'class_declaration') {
       parent = parent.parent;
     }

     if (parent && parent.type === 'class_declaration') {
       const classBody = parent.childForFieldName('body');
       if (classBody) {
         const fields = children(classBody).filter(c => c.type === 'field_declaration');
         const hasField = fields.some(field => extractFieldNameFromDeclaration(field) === name);
         if (hasField && fieldRef.test(fn.childForFieldName('body')?.text ?? '')) {
           fieldMatches.push(fn);
         }
       }
     }
   }
 }
 if (fieldMatches.length === 1) return fieldMatches[0];
 
 // A direct instance-membership lookup cannot enforce an entry rejection guard.
 // Ignore it only when resolving competing Python parameter owners.
 if (candidates.every(fn => fn.type === 'function_definition')) {
  const owners = candidates.filter(fn => {
   const body = children(fn.childForFieldName('body'));
   return !(body.length === 1 && body[0].type === 'return_statement' &&
    /^return\s+[A-Za-z_]\w*\s+(?:not\s+)?in\s+self\.[A-Za-z_]\w*\s*$/.test(body[0].text));
  });
  if (owners.length === 1 && owners[0].parent?.type === 'block' &&
      owners[0].parent?.parent?.type === 'class_definition' &&
      candidates.every(fn => fn.parent?.id === owners[0].parent?.id)) return owners[0];
 }
 return null;
}

function extractFieldNameFromDeclaration(node: Node): string | null {
 const declarators = node.childForFieldName('declarator') || node.childForFieldName('declarators');
 if (declarators) {
   const declArray = declarators.type === 'declarators' ? children(declarators) : [declarators];
   for (const decl of declArray) {
     if (decl.type === 'variable_declarator') {
       const name = decl.childForFieldName('name');
       if (name && name.type === 'identifier') {
         return name.text;
       }
     }
   }
 }
 return null;
}


// Phase 05B: bounded Python entry guards. Unknown predicates never prove a case.
function expandedPythonGuard(candidate: string, req: Requirement, fns: Node[], base: Finding): Finding | undefined {
 const compact = (x: string) => x.replace(/\s+/g, '');
 const text = compact(candidate);
 const blank = /^(\w+)!=null&&!\1\.trim\(\)\.isEmpty\(\)$/.exec(text);
 const range = /^(\w+)(>=|>)(-?\d+)&&\1(<=|<)(-?\d+)$/.exec(text);
 const approval = /^(\w+)\.hasApproved[A-Z]\w*\(\)$/.exec(text);
 const whole = /\bwhole (?:number|numbers|hours?)\b|\binteger\b/i.test(req.text);
 const scalar = whole ? simpleComparison.exec(text) : null;
 let name = blank?.[1] ?? range?.[1] ?? scalar?.[1];
 if (approval) {
  // Only explicit approval requirements, with the same actor as the candidate.
  const actor = /\bunless\s+(?:a |an |the )?([a-z]+)\s+has approved it\b/i.exec(req.text);
  if (actor && actor[1].toLowerCase() === approval[1].toLowerCase()) name = approval[1]+'Approved';
 }
 if (!name) return undefined;
 const fn = findMatchingFunction(fns, name);
 if (!fn || fn.type !== 'function_definition') return undefined;
 const param = pythonParameter(fn,name)!;
 const guards: {stmt: Node; terms: string[]}[] = [];
 const splitOr = (n: Node): string[] => {
  n=unwrap(n);
  const left=n.childForFieldName('left'), right=n.childForFieldName('right');
  if(n.type==='boolean_operator' && left && right && /^\s*or\s*$/.test(n.text.slice(left.text.length, n.text.length-right.text.length))) return [...splitOr(left),...splitOr(right)];
  return [compact(n.text)];
 };
 for(const stmt of children(fn.childForFieldName('body'))) {
  if(stmt.type!=='if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
  const cond=stmt.childForFieldName('condition'); if(!cond || cond.text.includes(':=')) break;
  guards.push({stmt,terms:splitOr(cond)});
 }
 const result=(stmt:Node,status:'passed'|'failed'):Finding=>({...base,status,line:stmt.startPosition.row+1,column:stmt.startPosition.column,message:base.message.split(': static evidence')[0]+(status==='passed'?': bounded Python entry guards match required condition':': entry guard rejects the required condition')});
 const required: string[]=[];
 const opposite: string[]=[];
 if(blank){
  required.push(param+'isNone','not'+param+'.strip()');
  opposite.push(param+'isnotNone');
 } else if(range){
  required.push(param+inverse[range[2]]+range[3],param+inverse[range[4]]+range[5]);
  opposite.push(param+range[2]+range[3],param+range[4]+range[5]);
 } else if(scalar){
  required.push(param+inverse[scalar[2]]+scalar[3]); opposite.push(param+scalar[2]+scalar[3]);
 } else {required.push('not'+param);opposite.push(param);}
 if(whole && (range || scalar)) required.push('type('+param+')isnotint');
 const seen=new Set<string>(); let last:Node|undefined;
 for(const {stmt,terms} of guards){
  const relevant=terms.filter(t=>t.includes(param) || required.includes(t) || opposite.includes(t));
  // A mixed predicate is not evidence of an exact rejection condition.
  if(relevant.length===0) continue;
  // A reversed scalar with only the required type rejection alongside it
  // still rejects valid values. Do not generalize this to range endpoints.
  if(scalar && terms.includes(opposite[0]) && terms.every(t=>t===opposite[0] || t==='type('+param+')isnotint')) return result(stmt,'failed');
  // Phase 05C.3: a direct conjunction of both allowed range endpoints
  // rejects the valid interval. Do not infer this from arbitrary predicates.
  if(range && Number(range[3]) < Number(range[5])) {
   const condition=stmt.childForFieldName('condition');
   const n=condition && unwrap(condition);
   if(n?.type==='boolean_operator') {
    const left=n.childForFieldName('left'), right=n.childForFieldName('right');
    if(left && right && /^\s*and\s*$/.test(n.text.slice(left.text.length,n.text.length-right.text.length))) {
     const pair=[compact(unwrap(left).text),compact(unwrap(right).text)];
     if(pair.includes(opposite[0]) && pair.includes(opposite[1])) return result(stmt,'failed');
    }
   }
  }
  if(terms.length===1 && opposite.includes(terms[0])) return result(stmt,'failed');
  // A later membership constraint is independent of an established null/blank
  // guard. Only skip a direct key membership test against a self field.
  if(blank && required.every(t=>seen.has(t)) && terms.length===1 &&
     new RegExp('^'+param+'(?:notin|in)self\\.[A-Za-z_]\\w*$').test(terms[0])) continue;
  // Once a complete range is established, a distinct parameter's bounded
  // relational guard may use that parameter as a reference (e.g. maximum > minimum).
  // This is evidence for the local range check, not global acceptance.
  if(range && required.every(t=>seen.has(t))) {
   const other = children(fn.childForFieldName('parameters')).map(p =>
     p.type==='typed_parameter'?children(p)[0]?.text:p.type==='identifier'?p.text:undefined)
     .filter((x):x is string=>!!x&&x!==param&&x!=='self'&&x!=='cls');
   if(other.some(p=>terms.some(t=>new RegExp('^'+p+'(?:<=|>=|<|>)'+param+'$').test(t)) &&
      terms.every(t=>t==='type('+p+')isnotint'||new RegExp('^'+p+'(?:<=|>=|<|>)(?:'+param+'|-?\\d+)$').test(t)))) continue;
  }
  if(!terms.every(t=>required.includes(t))) return base;
  // Calling strip before checking None is not a valid null rejection proof.
  for(const term of terms){
   if(blank && term==='not'+param+'.strip()' && !seen.has(param+'isNone')) return base;
   seen.add(term);
  }
  last=stmt;
 }
 return last && required.every(t=>seen.has(t)) ? result(last,'passed') : base;
}

// Phase 05C: exact instance-field scalar guards, without parameter fallback.
function pythonFieldGuard(candidate:string, fns:Node[], base:Finding):Finding|undefined {
 const m=/^([A-Za-z_]\w*)(>=|<=|>|<|==|!=)(-?\d+)$/.exec(candidate.replace(/\s/g,''));
 if(!m || fns.some(fn=>fn.type==='function_definition' && pythonParameter(fn,m[1]))) return undefined;
 const norm=(x:string)=>x.replace(/_/g,'').toLowerCase();
 const matches:{stmt:Node; field:string; op:string; value:string}[]=[];
 for(const fn of fns){
  if(fn.type!=='function_definition' || children(fn.childForFieldName('parameters'))[0]?.text!=='self') continue;
  for(const stmt of children(fn.childForFieldName('body'))){
   if(stmt.type!=='if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
   const cond=stmt.childForFieldName('condition'); if(!cond || cond.text.includes(':=')) break;
   const actual=/^self\.([A-Za-z_]\w*)(>=|<=|>|<|==|!=)(-?\d+)$/.exec(cond.text.replace(/\s/g,''));
   if(actual && norm(actual[1])===norm(m[1])) matches.push({stmt,field:actual[1],op:actual[2],value:actual[3]});
   else if(new RegExp('self\\.[A-Za-z_]\\w*').test(cond.text) && [...cond.text.matchAll(/self\.([A-Za-z_]\w*)/g)].some(x=>norm(x[1])===norm(m[1]))) return base;
  }
 }
 if(matches.length!==1) return undefined;
 const a=matches[0];
 if(a.value!==m[3]) return base;
 const status=a.op===inverse[m[2]]?'passed':a.op===m[2]?'failed':undefined;
 // Different boundary: only prove failure for the adjacent strict/non-strict
 // rejection at the same boundary, where a required boundary value leaks or is rejected.
 const boundaryMismatch= (a.op==='>' && inverse[m[2]]==='>=') || (a.op==='>=' && inverse[m[2]]==='>') || (a.op==='<' && inverse[m[2]]==='<=') || (a.op==='<=' && inverse[m[2]]==='<');
 if(!status && !boundaryMismatch) return base;
 return {...base,status:status??'failed',line:a.stmt.startPosition.row+1,column:a.stmt.startPosition.column,message:base.message.split(': static evidence')[0]+(status==='passed'?': exact Python instance field rejection guard':': instance field guard contradicts required boundary')};
}

export function evaluateCandidates(cases: StaticCase[], root?: Node, requirements: Requirement[] = [], sourceVersion=0, activeFunction?: Node): Finding[] {
 const fns=root && !root.hasError ? (activeFunction ? [activeFunction] : functions(root)) : [];
 return cases.map(c=>{
  const base: Finding={ruleId:c.id,line:0,column:0,status:'unverified',sourceVersion,message:c.title+': static evidence not established'};
  const req=requirements.find(r=>r.id===c.requirementId && r.moduleId===c.moduleId);
  if(!req || fns.length===0) return base;
  
  // Only the requirement-derived bounded Python contracts may handle legacy
  // unsupported state/formula placeholders. No blanket override.
  const contract = evaluatePythonContract(c, req, requirements, fns, base);
  if (contract) return contract;

  // Check if this case explicitly cannot be verified (early exit before pattern registry)
  if (c.validationType === 'unsupported' || c.supportedValidation === false || /Cannot verify/i.test(c.expectedEvidence)) return {...base,message:c.title+': '+c.expectedEvidence};

  const candidate = c.condition.trim();
  const explicit=/^\s*precondition:\s*(.*?)\s*\.?\s*$/i.exec(req.text)?.[1];
  const finalCandidate = explicit ?? candidate;
  const corrected = positiveRejectionCondition(req.text, finalCandidate);
  if (corrected && corrected.replace(/\s/g,'') !== finalCandidate.replace(/\s/g,'')) {
   return {...base,message:c.title+': candidate contradicts explicit rejection boundary; regenerate cases'};
  }
  
  const expanded = expandedPythonGuard(finalCandidate, req, fns, base);
  if (expanded) return expanded;

  // Phase 06.4: Try PatternRegistry evaluators (only for non-Python or after explicit/safety checks)
  const isPythonOnly = fns.every(fn => fn.type === 'function_definition');
  if (!isPythonOnly) {
    for (const pattern of Object.values(patternRegistry)) {
      if (pattern.predicate(finalCandidate)) {
        const result = pattern.evaluator(finalCandidate, fns, base, req);
        if (result !== undefined) {
          return result;
        }
      }
    }
  }

  // Try numeric/boolean comparison (original pattern)
  const m=simpleComparison.exec(/^[A-Za-z_]\w*$/.test(finalCandidate)?finalCandidate+'==true':finalCandidate.replace(/\s/g,''));
  if(m) {
   const fn = findMatchingFunction(fns, m[1]);
   if (!fn) return pythonFieldGuard(finalCandidate,fns,base) ?? {...base,message:c.title+': no unique matching parameter'};
   const [,candidateName,op,raw]=m; const name=fn.type==='function_definition' ? pythonParameter(fn,candidateName)! : candidateName; const value=raw.replace('None','null').replace('True','true').replace('False','false');
   if(['null','true','false'].includes(value) && !['==','!='].includes(op)) return base;
   
   // Only consecutive unconditional entry rejection guards
   for(const stmt of children(fn.childForFieldName('body'))) {
    if(stmt.type!=='if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    const cond=stmt.childForFieldName('condition'); const actual=cond && predicate(cond);
    if(!actual) {
     // Skip an unrelated direct entry rejection guard (Java or Python) that does not mention target name.
     if (cond && !cond.text.includes(':=') && !new RegExp('\\b'+name+'\\b').test(cond.text)) continue;
     break;
    }
    const passed=actual===name+inverse[op]+value || (op==='==' && value==='true' && actual===name+'==false') || (op==='==' && value==='false' && actual===name+'==true') || (op==='!=' && value==='false' && actual===name+'==true') || (op==='!=' && value==='true' && actual===name+'==false');
    const failed=actual===name+op+value; 
    if(passed || failed) return {...base,line:stmt.startPosition.row+1,column:stmt.startPosition.column,status:passed?'passed':'failed',message:c.title+(passed?': entry guard matches candidate condition':': entry guard rejects the required condition')};
   }
   return base;
  }
  
  // Phase 06.1: Try field vs identifier comparisons (e.g., balance >= amount)
  const identifierComparison = /^([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*([A-Za-z_]\w*)$/.exec(finalCandidate.replace(/\s/g,''));
  if (identifierComparison) {
   const [, lhs, op, rhs] = identifierComparison;
   const fn = findMatchingFunction(fns, lhs);
   if (fn) {
     for (const stmt of children(fn.childForFieldName('body'))) {
       if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
       const cond = stmt.childForFieldName('condition');
       if (cond) {
         const actual = predicate(cond);
         if (actual) {
           const passed = actual === lhs + inverse[op] + rhs;
           const failed = actual === lhs + op + rhs;
           if (passed || failed) {
             return {...base, line: stmt.startPosition.row + 1, column: stmt.startPosition.column, status: passed ? 'passed' : 'failed', message: c.title + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')};
           }
         }
       }
     }
   }
  }
  
  // Phase 06.1: Try field patterns (this.field >= threshold)
  const compact = (x: string) => x.replace(/\s+/g, '');
  const fieldPattern = /^this\.([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|true|false|[A-Za-z_]\w*)$/.exec(finalCandidate.replace(/\s/g, ''));
  if (fieldPattern) {
   const [, fieldName, op, raw] = fieldPattern;
   const fn = findMatchingFunction(fns, fieldName);
   if (fn) {
     const value = raw.replace('null', 'null').replace('true', 'true').replace('false', 'false');
     
     for (const stmt of children(fn.childForFieldName('body'))) {
       if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
       const cond = stmt.childForFieldName('condition');
       if (cond) {
         const actual = predicate(cond);
         if (actual) {
           const passed = actual === fieldName + inverse[op] + value || 
                         (op === '==' && value === 'true' && actual === fieldName + '==false') ||
                         (op === '==' && value === 'false' && actual === fieldName + '==true') ||
                         (op === '!=' && value === 'false' && actual === fieldName + '==true') ||
                         (op === '!=' && value === 'true' && actual === fieldName + '==false');
           const failed = actual === fieldName + op + value;
           if (passed || failed) {
             return {...base, line: stmt.startPosition.row + 1, column: stmt.startPosition.column, status: passed ? 'passed' : 'failed', message: c.title + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')};
           }
         }
       }
     }
   }
  }
  
  // Bounded exact rejection predicates. No substring or cross-function matching.
  const guard = /^(\w+)\.(?:isEmpty\(\)|contains(?:Key)?\(\w+\))$/.exec(finalCandidate);
  const length = /^(\w+)\.length\s*>\s*0$/.exec(finalCandidate);
  const pyLength = /^len\((\w+)\)\s*>\s*0$/.exec(finalCandidate);
  if (guard || length || pyLength) {
   const name = (guard || length || pyLength)![1];
   const fn = findMatchingFunction(fns, name);
   if (!fn) return base;
   const expected = guard ? compact(candidate) : length ? name+'.length==0' : 'len('+name+')==0';
   for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    const cond = stmt.childForFieldName('condition');
    if (cond && compact(unwrap(cond).text) === expected) return {...base,line:stmt.startPosition.row+1,column:stmt.startPosition.column,status:'passed',message:c.title+': exact entry rejection predicate found'};
   }
  }
  // State transitions and arbitrary calls require stronger flow/identity evidence.
  return base;
 });
}
