const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'../../data.js'),'utf8')+'\n'+fs.readFileSync(require('path').join(__dirname,'../../engine.js'),'utf8')+'\n'+fs.readFileSync(process.argv[2],'utf8').split('\n').slice(1).join('\n');
new Function(src)();
