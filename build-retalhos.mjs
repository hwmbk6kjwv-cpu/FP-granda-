// gera public/retalhos/index.html a partir de retalhos-src/index.html + shim-ret.js
import fs from 'node:fs';
let h=fs.readFileSync('retalhos-src/index.html','utf8');
const shim=fs.readFileSync('retalhos-src/shim-ret.js','utf8');
if(!h.includes('</title>'))throw new Error('sem <title>');
h=h.replace('<title>','<meta name="robots" content="noindex"><title>').replace('</title>','</title>\n<script>'+shim+'</script>');
fs.mkdirSync('public/retalhos',{recursive:true});
fs.writeFileSync('public/retalhos/index.html',h);
for(const f of fs.readdirSync('retalhos-src'))if(!/\.(html)$/.test(f)&&f!=='shim-ret.js')fs.copyFileSync('retalhos-src/'+f,'public/retalhos/'+f);
console.log('ok',h.length);
