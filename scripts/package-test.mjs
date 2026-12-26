import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {makePrompt} from './shortcut.mjs';
import worker from '../worker/index.js';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const read=p=>readFile(new URL(p,root),'utf8');
const manifest=await (await worker.fetch(new Request('https://offline.test/manifest.webmanifest'))).json();
assert.equal(manifest.share_target.action,'/');
assert.equal(manifest.share_target.method,'GET');
const js=await (await worker.fetch(new Request('https://offline.test/app.js'))).text();
const marker=js.indexOf('const share=new URLSearchParams');
const end=js.indexOf('else scheduleAutoRead();',marker);
assert(marker>=0&&end>marker);
const snippet=js.slice(0,js.indexOf('const $='))+js.slice(marker,end+'else scheduleAutoRead();'.length);
const url='https://x.com/test/status/123456789?s=46&lang=ja';
for(const key of ['url','text']){
  let count=0;const input={};
  const context={URL,URLSearchParams,location:{search:'?'+manifest.share_target.params[key]+'='+encodeURIComponent((key==='text'?'post ':'')+url)},history:{replaceState(){}},input,foregroundAttempted:false,readPost(){count++},scheduleAutoRead(){throw Error('unexpected clipboard read')}};
  vm.runInNewContext(snippet,context);
  assert.equal(count,1);assert.equal(input.value,'https://x.com/i/web/status/123456789');
}
for (const origin of ['https://one.example.org','https://two.example.org/']){
  const prompt=makePrompt(origin);assert(prompt.endsWith(new URL(origin).origin+'/?url='));
  assert(prompt.includes('X Downloader 223でダウンロード'));assert(prompt.includes('共有シートに表示'));
}
for(const bad of ['', 'http://example.org/', 'https://example.org/?secret=123','https://example.org/demo','https://user:password@example.org/'])assert.throws(()=>makePrompt(bad));
const headerHtml=await (await worker.fetch(new Request('https://offline.test/'))).text();
assert.match(headerHtml,/<span class="build-id">build [a-f0-9]{7}<\/span>/);
assert(!headerHtml.includes('__BUILD_ID__'));
const headerIcon=await readFile(new URL('icons/header.png',root));
assert(headerHtml.includes('<img class="logo" src="data:image/png;base64,'+headerIcon.toString('base64')+'"'));
assert(!headerHtml.includes('__HEADER_ICON_DATA__'));
assert(!headerHtml.includes('<span class="logo"'));
for(const n of [180,192,512]){
  const bytes=await readFile(new URL('icons/'+n+'.png',root));
  const route=n===180?'apple-touch-icon.png':'icon-'+n+'.png';
  assert.deepEqual(Buffer.from(await(await worker.fetch(new Request('https://offline.test/'+route))).arrayBuffer()),bytes);
  assert.equal(bytes.readUInt32BE(16),n);assert.equal(bytes.readUInt32BE(20),n);
}
for(const f of await readdir(root,{recursive:true})){
  if(!f.endsWith('.md') || f.startsWith('.git/'))continue;
  for(const [,link] of (await read(f)).matchAll(/\]\(([^)]+)\)/g)){
    if(link.startsWith('https://')||link.startsWith('#')) continue;
    const dest=new URL(link.split('#')[0],new URL(f,root));assert(dest.href.startsWith(root.href));assert((await stat(fileURLToPath(dest))).isFile());
  }
}
for (const name of ['muse','chatgpt','claude']){
  assert((await read('AGENTS.md')).includes('deployment/'+name+'.md'));
  assert((await read('deployment/'+name+'.md')).includes('AGENTS.md'));
}
const cfg=JSON.parse(await read('wrangler.example.jsonc'));assert.equal(cfg.workers_dev,false);assert.equal(cfg.preview_urls,false);
console.log('Share inputs, URL isolation, icons, docs and deployment defaults OK');
