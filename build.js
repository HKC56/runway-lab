/* Build the same application as a self-contained offline HTML file. */
const fs=require('node:fs');
const path=require('node:path');
const p=n=>path.join(__dirname,n);
const read=n=>fs.readFileSync(p(n),'utf8');
const safeScript=s=>s.replace(/<\/script/gi,'<\\/script');
const logo64=Buffer.from(read('assets/logo.svg')).toString('base64');
let html=read('index.html')
  .replace('href="assets/logo.svg"','href="data:image/svg+xml;base64,'+logo64+'"')
  .replace('<link rel="stylesheet" href="styles.css">',()=>'<style>'+read('styles.css')+'</style>')
  .replace('<script src="engine.js" defer></script>','')
  .replace('<script src="app.js" defer></script>','')
  .replace('</body>',()=>'<script>'+safeScript(read('engine.js'))+'\n'+safeScript(read('app.js'))+'</script>\n</body>');
fs.mkdirSync(p('dist'),{recursive:true});
fs.writeFileSync(p('dist/Runway-Lab.html'),html);
console.log('Built dist/Runway-Lab.html');
