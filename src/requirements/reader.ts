import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { parseRequirements } from './parser';
export async function readRequirements(file: string) { const ext=extname(file).toLowerCase(); if(ext!=='.json'&&ext!=='.md') throw new Error('Only JSON and Markdown supported'); return parseRequirements((await readFile(file,'utf8')).replace(/^\uFEFF/,''),ext==='.json'?'json':'md'); }
