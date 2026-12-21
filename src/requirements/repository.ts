import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ProjectRequirements } from './types';
import { validate } from './validator';
export async function saveRequirements(root:string, project:ProjectRequirements){const dir=join(root,'.refactorsense');await mkdir(dir,{recursive:true});const tmp=join(dir,randomUUID()+'.tmp');await writeFile(tmp,JSON.stringify(validate(project),null,2),'utf8');await rename(tmp,join(dir,'requirements.json'));}
export async function loadRequirements(root:string){return validate(JSON.parse(await readFile(join(root,'.refactorsense','requirements.json'),'utf8')));}
