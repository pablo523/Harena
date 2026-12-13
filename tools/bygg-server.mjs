// Bygger Edge Function "fight" till en enda fil, så att den kan klistras in i
// Supabase (Edge Functions → Deploy a new function → Via Editor).
// Kör: node tools/bygg-server.mjs   (med --kontroll: fel om filen inte är uppdaterad)
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const files=['data.js','engine.js','rules.js','spel.js','handling.js','server/strid.js','server/turnering.js','server/lagspel.js','server/klan.js','server/deno.js'];
const out='// @ts-nocheck\n// GENERERAD FIL – ändra inte här. Källor: '+files.join(', ')+'.\n// Bygg om med: node tools/bygg-server.mjs\n'+
  files.map(f=>`// ---- ${f} ----\n`+readFileSync(join(root,f),'utf8')).join('\n');
const p=join(root,'supabase/functions/fight/index.ts');
if(process.argv.includes('--kontroll')){
  if(!existsSync(p)||readFileSync(p,'utf8')!==out){console.error('fight/index.ts är inte uppdaterad. Kör: node tools/bygg-server.mjs');process.exit(1)}
  console.log('OK   fight/index.ts är uppdaterad');
}else{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,out);console.log(`fight/index.ts byggd (${Math.round(out.length/1024)} kB)`)}
