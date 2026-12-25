import assert from 'node:assert/strict';
import w,{postId,postLinkFromText,safeMedia,safePoster,parseFx,outputName,attachmentName} from '../worker/index.js';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {GIFEncoder,quantize,applyPalette} from '../src/vendor/gifenc.esm.js';
const base='https://local.test';
const request=(path,opts={})=>w.fetch(new Request(base+path,opts));
assert.equal(postId('https://x.com/a/status/1234567890?s=20'), '1234567890');
assert.equal(postId('https://twitter.com/i/web/status/1907844384613347776'),'1907844384613347776');
assert.equal(postId('https://x.com.evil.test/status/1234567890'),null);
assert.equal(postLinkFromText('共有しました https://x.com/u/status/1234567890?s=46'), 'https://x.com/i/web/status/1234567890');
assert.equal(postLinkFromText('secret unrelated data'),null);
assert.equal(postLinkFromText('https://x.com.evil.test/u/status/1234567890'),null);
assert.equal(postLinkFromText('https://x.com/u'),null);
assert.equal(safeMedia('https://video.twimg.com.evil.test/tweet_video/a.mp4'),null);
assert.equal(safeMedia('https://video.twimg.com/ext_tw_video/1/pu/vid/1280x720/a.mp4?tag=12'),'https://video.twimg.com/ext_tw_video/1/pu/vid/1280x720/a.mp4?tag=12');
assert.equal(safePoster('https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/a.jpg'),'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/a.jpg');
assert.equal(safePoster('https://pbs.twimg.com/media/ABC?format=jpg&name=small'),'https://pbs.twimg.com/media/ABC?format=jpg&name=small');
for(const u of ['https://pbs.twimg.com.evil.test/tweet_video_thumb/a.jpg','http://pbs.twimg.com/tweet_video_thumb/a.jpg','https://user@pbs.twimg.com/tweet_video_thumb/a.jpg','https://pbs.twimg.com/tweet_video_thumb/a.svg','https://pbs.twimg.com/profile_images/a.jpg'])assert.equal(safePoster(u),null);
const fixture={code:200,status:{id:'123456789',author:{screen_name:'test'},media:{videos:[{type:'video',thumbnail_url:'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/a.jpg',url:'https://video.twimg.com/tweet_video/a.mp4',formats:[{url:'https://video.twimg.com/ext_tw_video/1/pu/vid/640x360/a.mp4',bitrate:100000},{url:'https://video.twimg.com/ext_tw_video/1/pu/vid/1280x720/a.mp4',bitrate:500000},{url:'https://evil.test/b.mp4',bitrate:999999}],height:720,width:1280},{type:'gif',url:'https://video.twimg.com/tweet_video/b.mp4',formats:[]}]}}};
let parsed=parseFx(fixture,'123456789');assert.equal(parsed.media.length,2);assert.equal(parsed.media[0].formats[0].height,720);assert.equal(parsed.media[1].type,'gif');assert.equal(parsed.media[0].poster,'https://pbs.twimg.com/ext_tw_video_thumb/1/pu/img/a.jpg');assert.equal(parsed.media[1].poster,'https://pbs.twimg.com/tweet_video_thumb/b.jpg');
assert.equal(parseFx(fixture,'123456788'),null);assert.equal(parseFx({...fixture,status:{...fixture.status,author:{protected:true}}},'123456789'),null);
assert.equal((await request('/api/media?src=https://evil.test/file.mp4')).status,400);
assert.equal((await request('/api/resolve',{method:'POST',body:JSON.stringify({url:'https://evil.test/x'})})).status,400);
let manifest=await (await request('/manifest.webmanifest')).json();assert.equal(manifest.display,'standalone');assert.equal(manifest.name,'X Downloader 223');assert.equal(manifest.short_name,'X Downloader 223');assert(manifest.icons.every(i=>i.src.startsWith('data:image/png;base64,')));const home=await (await request('/')).text();assert(home.includes('id="save-toast" role="status"'));assert(home.includes('crossorigin="use-credentials"'));assert(home.includes('apple-touch-icon" sizes="180x180" href="data:image/png;base64,'));assert(!home.includes('__TOUCH_ICON_DATA__'));assert.match((await request('/')).headers.get('content-security-policy'),/img-src 'self' blob: data: https:\/\/pbs\.twimg\.com;/);assert.equal((await request('/apple-touch-icon.png')).headers.get('content-type'),'image/png');assert.equal((await request('/icon-512.png')).headers.get('content-type'),'image/png');assert.equal((await request('/sw.js')).status,200);
let app=await readFile(new URL('../src/app.js',import.meta.url),'utf8');
assert.equal((await request('/gifenc.js')).status,200);
// Exercise both source types with a minimal DOM fixture, including independent MP4 link.
// Verify foreground/clipboard acquisition without granting browser permissions or storing unrelated clipboard content.
const clipCode=app.slice(app.indexOf('// One best-effort clipboard'),app.indexOf("$('#install').onclick"));
let clipInput={value:'',focus(){},addEventListener(n,f){this[n]=f}},clipResult={hidden:true};
let clipButton={},clipEvents={},clipMessages=[],loaded=[],clipboardText='https://x.com/u/status/1234567890?s=46';
let fakeDocument={visibilityState:'visible',activeElement:null,addEventListener(n,f){clipEvents[n]=f}},fakeWindow={addEventListener(n,f){clipEvents[n]=f}};let scheduled,scheduledDelay;
const clipCtx=vm.createContext({input:clipInput,result:clipResult,load:{disabled:false},sequence:0,postId,postLinkFromText,navigator:{clipboard:{readText:async()=>clipboardText}},document:fakeDocument,window:fakeWindow,
 $:()=>clipButton,say:t=>clipMessages.push(t),readPost:()=>{loaded.push(clipInput.value);clipResult.hidden=false},URLSearchParams,Date,setTimeout:(f,ms)=>{scheduled=f;scheduledDelay=ms;return 1},clearTimeout:()=>{scheduled=null}});
vm.runInContext(clipCode,clipCtx);
await vm.runInContext('scheduleAutoRead()',clipCtx);assert.equal(scheduledDelay,600);assert.equal(loaded.length,0);await scheduled();await Promise.resolve();
assert.deepEqual(loaded,['https://x.com/i/web/status/1234567890']);
await vm.runInContext('autoClipboardAt=-Infinity;autoReadClipboard()',clipCtx);
assert.equal(loaded.length,1,'same post not loaded again');
clipboardText='sensitive unrelated text';await vm.runInContext('autoClipboardAt=-Infinity;autoReadClipboard()',clipCtx);
assert.equal(loaded.length,1,'non-X clipboard ignored');
clipboardText='https://twitter.com/u/status/2345678910';await vm.runInContext('autoClipboardAt=-Infinity;autoReadClipboard()',clipCtx);
assert.equal(loaded.at(-1),'https://x.com/i/web/status/2345678910');
vm.runInContext("navigator.clipboard.readText=async()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'})}",clipCtx);
await vm.runInContext('autoClipboardAt=-Infinity;autoReadClipboard()',clipCtx);
assert.match(clipMessages.at(-1),/ブラウザに拒否/);
await clipButton.onclick();assert.match(clipMessages.at(-1),/長押し/);
clipInput.paste({clipboardData:{getData:()=> 'https://x.com/u/status/3456789012'},preventDefault(){}});
assert.equal(loaded.at(-1),'https://x.com/i/web/status/3456789012');
console.log('Clipboard acceptance, resume dedup, denied permission and native paste passed');
const render=app.slice(app.indexOf('function mediaUrl('),app.indexOf("$('#form').addEventListener"));
function fakeElement(tag,text,cls){return {tag,textContent:text,className:cls,children:[],isConnected:true,value:tag==='input'?'':'0',setAttribute(){},addEventListener(n,f){this[n]=f},append(...args){this.children.push(...args)},replaceChildren(){this.children=[]}}}
const root=fakeElement('section');
const notices=[],fakeNavigator={canShare:()=>true,share:async()=>{}};
const dom=vm.createContext({el:fakeElement,result:root,URLSearchParams,outputName,URL,Blob,File,objectURLs:[],navigator:fakeNavigator,notifySave:t=>notices.push(t),convertGIF:async()=>new Blob(['test'],{type:'image/gif'})});vm.runInContext(render,dom);
for(const media of parsed.media){dom.renderMedia(media,'123456789',0);const article=root.children.at(-1);assert.equal(article.children[0].poster,media.poster);const actions=article.children.find(x=>x.className==='actions');assert.equal(actions.children[0].textContent,'MP4 保存');assert.match(actions.children[0].href,/download=1/);assert.equal(actions.children[1].textContent,'GIF 保存');assert.equal(typeof actions.children[1].onclick,'function');assert.equal(typeof actions.children[0].onclick,'function');const saveDest=article.children.find(x=>x.className==='save-destination').children[0].children[0];assert.equal(saveDest.value,'photos');assert.deepEqual(saveDest.children.map(c=>c.value),['photos','files']);assert.equal(actions.children[0].download,'x-123456789-1.mp4');const field=article.children.find(x=>x.className==='file-name');field.value='花火 2026.gif';field.input();assert.equal(actions.children[0].download,'花火 2026.mp4');assert.equal(new URL(actions.children[0].href,base).searchParams.get('name'),'花火 2026.mp4');field.value='';field.input();assert.equal(actions.children[0].download,'x-123456789-1.mp4')}
// Save feedback: direct MP4, prepared GIF, completed share, cancelled share and failed share.
const article=root.children[0],actions=article.children.find(x=>x.className==='actions');
const destination=article.children.find(x=>x.className==='save-destination').children[0].children[0];
const ready=article.children.find(x=>x.className==='gifready'),saveStatus=article.children.find(x=>x.className==='save-status');
const event={defaultPrevented:false,preventDefault(){this.defaultPrevented=true}};
destination.value='files';await actions.children[0].onclick(event);
assert.match(notices.at(-1),/^MP4 · ダウンロードを開始/);assert.match(saveStatus.textContent,/MP4/);
await actions.children[1].onclick();assert.equal(notices.length,1,'prepared GIF is not saved');
ready.children[0].onclick(event);assert.match(notices.at(-1),/^GIF · ダウンロードを開始/);
assert.match(saveStatus.textContent,/MP4.*GIF/);
destination.value='photos';destination.change();
await ready.children[0].onclick();assert.match(notices.at(-1),/^GIF · 共有操作が完了/);
const confirmed=saveStatus.textContent;
fakeNavigator.share=async()=>{throw Object.assign(new Error('cancel'),{name:'AbortError'})};
await ready.children[0].onclick();assert.match(notices.at(-1),/共有を中止/);assert.equal(saveStatus.textContent,confirmed);
fakeNavigator.share=async()=>{throw new Error('fail')};
await ready.children[0].onclick();assert.match(notices.at(-1),/共有できませんでした/);assert.equal(saveStatus.textContent,confirmed);
console.log('Save feedback paths passed (including share cancellation and failure)');
assert.equal(outputName('','gif','x-1'),'x-1.gif');assert.equal(outputName('日本語.mp4','gif'),'日本語.gif');assert.equal(outputName('../a\\b\r\n','mp4'),'_a_b__.mp4');assert.match(attachmentName('花火.mp4'),/filename\*=UTF-8''%E8%8A%B1%E7%81%AB\.mp4/);
// Same deterministic color gradient: compare adaptive to the previous fixed RGB332 palette.
const w0=256,h0=96,rgba=new Uint8Array(w0*h0*4);
for(let y=0;y<h0;y++)for(let x=0;x<w0;x++){const p=(y*w0+x)*4;rgba[p]=x;rgba[p+1]=Math.round(y*255/(h0-1));rgba[p+2]=Math.round((x+y)*255/(w0+h0-2));rgba[p+3]=255}
const palette=quantize(rgba,256,{format:'rgb565'}),indexed=applyPalette(rgba,palette,'rgb565');let oldError=0,newError=0;
for(let j=0;j<indexed.length;j++){let p=j*4,old=[Math.round((rgba[p]>>5)*255/7),Math.round((rgba[p+1]>>5)*255/7),Math.round((rgba[p+2]>>6)*255/3)],now=palette[indexed[j]];for(let c=0;c<3;c++){oldError+=(rgba[p+c]-old[c])**2;newError+=(rgba[p+c]-now[c])**2}}
assert(newError<oldError*.6);console.log('color mean square error old/new',oldError/(indexed.length*3),newError/(indexed.length*3));
const encoder=GIFEncoder();encoder.writeFrame(indexed,w0,h0,{palette,delay:40,repeat:0});encoder.writeFrame(indexed,w0,h0,{palette,delay:50});encoder.finish();assert.equal(String.fromCharCode(...encoder.bytesView().slice(0,3)),'GIF');
console.log('All fixture, validation, PWA and GIF encoding assertions passed');
