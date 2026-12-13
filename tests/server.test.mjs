import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {readFile,readdir} from 'node:fs/promises';
test('build contains only public files, local server serves correct types and rejects private paths',async()=>{
  const build=spawn(process.execPath,['scripts/build.mjs']);assert.equal((await once(build,'exit'))[0],0);
  assert.deepEqual((await readdir('dist')).sort(),['app.js','assets','index.html','model.js','styles.css']);
  const port=18573, base=`http://127.0.0.1:${port}`;
  const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),SERVE_DIST:'1'}});
  try{let ready=false;for(let i=0;i<50;i++){try{const r=await fetch(base);if(r.ok){ready=true;break;}}catch{}await delay(50);}assert.ok(ready);
    for(const [path,type] of [['/','text/html'],['/styles.css','text/css'],['/app.js','application/javascript'],['/model.js','application/javascript'],['/assets/bootstrap.min.css','text/css']]){const r=await fetch(base+path);assert.equal(r.status,200);assert.ok(r.headers.get('content-type').startsWith(type));assert.equal(r.headers.get('x-content-type-options'),'nosniff');}
    for(const path of ['/.git/config','/.env','/README.md','/package.json','/tests/model.test.mjs','/%2e%2e/.git/config'])assert.equal((await fetch(base+path)).status,404);
    assert.equal((await fetch(base,{method:'POST'})).status,405);assert.match(await readFile('dist/index.html','utf8'),/Content-Security-Policy/);
  }finally{server.kill();await once(server,'exit');}
});
