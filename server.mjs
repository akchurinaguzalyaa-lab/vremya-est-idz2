import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const root=new URL(process.env.SERVE_DIST==='1'?'./dist/':'./',import.meta.url);
const files=new Map([['/','index.html'],['/index.html','index.html'],['/styles.css','styles.css'],['/app.js','app.js'],['/model.js','model.js'],['/assets/bootstrap.min.css','assets/bootstrap.min.css']]);
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8'};
const port=Number(process.env.PORT)||5173;
createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'}).end();return;}
  try{const path=new URL(req.url,'http://localhost').pathname;const file=files.get(path);if(!file){res.writeHead(404).end('Not found');return;}const data=await readFile(new URL(file,root));res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404).end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Время есть → http://127.0.0.1:${port}`));
