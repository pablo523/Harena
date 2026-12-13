// Bygger core.mjs: data.js + engine.js + rules.js som en ES-modul.
// Webbläsaren laddar fortfarande de tre filerna som vanliga skript; core.mjs
// används av testerna och senare av servern (fas 3). Kör: node tools/bygg-karna.mjs
// Med --kontroll avslutas skriptet med fel om core.mjs inte är uppdaterad.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const files=['data.js','engine.js','rules.js','spel.js','handling.js'];
const names=new Set();
let body='';
for(const f of files){
  const s=readFileSync(join(root,f),'utf8');
  for(const m of s.matchAll(/^(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/gm))names.add(m[1]);
  // fler namn i samma deklaration på toppnivå: const a=..,b=..
  for(const line of s.split('\n')){if(!/^(const|let) /.test(line))continue;let d=0,cur='';for(const ch of line.slice(line.indexOf(' ')+1)){if('([{'.includes(ch))d++;else if(')]}'.includes(ch))d--;if(d===0&&(ch===','||ch===';')){const m=cur.trim().match(/^([A-Za-z_$][\w$]*)\s*=/);if(m)names.add(m[1]);cur='';if(ch===';')break}else cur+=ch}const m=cur.trim().match(/^([A-Za-z_$][\w$]*)\s*=/);if(m)names.add(m[1])}
  body+=`// ---- ${f} ----\n${s}\n`;
}
const out=`// GENERERAD FIL – ändra inte här. Källor: ${files.join(', ')}. Bygg om med: node tools/bygg-karna.mjs\n${body}\nexport {${[...names].sort().join(',')}};\n`;
const p=join(root,'core.mjs');
if(process.argv.includes('--kontroll')){
  if(!existsSync(p)||readFileSync(p,'utf8')!==out){console.error('core.mjs är inte uppdaterad. Kör: node tools/bygg-karna.mjs');process.exit(1)}
  console.log('OK   core.mjs är uppdaterad');
}else{writeFileSync(p,out);console.log(`core.mjs byggd med ${names.size} namn`)}
