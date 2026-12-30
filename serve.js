const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2'};
const port = Number(process.env.PORT || 4174);
const allowed = new Set(['/index.html','/app.js','/engine.js','/styles.css','/assets/logo.svg']);
http.createServer((req,res)=>{
  let p;
  try { p = new URL(req.url,'http://localhost').pathname; } catch {res.writeHead(400).end();return;}
  if (p === '/') p='/index.html';
  if (!allowed.has(p) || !['GET','HEAD'].includes(req.method)) {res.writeHead(404).end('Not found'); return;}
  const file = path.join(__dirname,p);
  fs.readFile(file,(error,data)=>{
    if(error){res.writeHead(404).end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD') res.end(); else res.end(data);
  });
}).listen(port,'127.0.0.1',()=>console.log('Runway Lab: http://127.0.0.1:'+port));
