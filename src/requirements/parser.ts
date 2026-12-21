import { validate } from './validator';
export function parseRequirements(text: string, format: 'json'|'md') {
 if(format==='json') return validate(JSON.parse(text));
 const p: Record<string,unknown> = {actors:[],modules:[],requirements:[]}; let section='';
 for(const raw of text.replace(/^\uFEFF/,'').split(/\r?\n/)) { const line=raw.trim(); if(!line) continue;
 if(line.startsWith('# ')){p.name=line.slice(2);continue;}
 if(line.startsWith('## ')){section=line.slice(3); if(!['Description','Problem statement','Actors','Modules','Requirements'].includes(section)) throw new Error('Unknown section: '+section);continue;}
 if(section==='Description'||section==='Problem statement'){const key=section==='Description'?'description':'problemStatement';p[key]=[p[key],line].filter(Boolean).join('\n');continue;}
 if(!line.startsWith('- ')) throw new Error('Expected list item: '+line);
 const fields=line.slice(2).split(' | '); if(section==='Actors'||section==='Modules'){if(fields.length!==3) throw new Error('Expected ID | name | description'); (p[section.toLowerCase()] as unknown[]).push({id:fields[0],name:fields[1],description:fields[2]});}
 else if(section==='Requirements'){if(fields.length!==4) throw new Error('Expected ID | module ID | kind | text'); (p.requirements as unknown[]).push({id:fields[0],moduleId:fields[1],kind:fields[2],text:fields[3]});} else throw new Error('Unexpected line: '+line);
 } return validate(p);
}
