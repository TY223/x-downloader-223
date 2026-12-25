const $=s=>document.querySelector(s), input=$('#url'), result=$('#results'), status=$('#status'), load=$('#load');
let sequence=0, activeController, pendingInstall; const objectURLs=[];
let toastTimer;
function notifySave(text){
 const toast=$('#save-toast');toast.textContent=text;toast.classList.add('visible');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.classList.remove('visible');toast.textContent=''},3200);
}
function say(text,error=false){status.textContent=text;status.classList.toggle('err',error)}
function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function clear(){for(const url of objectURLs.splice(0))URL.revokeObjectURL(url);result.replaceChildren();result.hidden=true}
async function readPost(){
 const text=input.value.trim();if(!text)return;const ord=++sequence;activeController?.abort();activeController=new AbortController();clear();say('投稿を読み込んでいます…');load.disabled=true;
 try{const id=postId(text);if(!id)throw Error('XまたはTwitterの投稿リンクを入力してください。');
  let data;let res;
  try{res=await fetch('https://api.fxtwitter.com/2/status/'+id,{signal:activeController.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{accept:'application/json'}})}
  catch(e){if(e.name==='AbortError')throw e;res=null}
  if(res){result.dataset.retrieval='direct';if(!res.ok)throw Error(res.status===404?'投稿が見つかりません。':res.status===429?'取得元が混雑しています。':'取得元に接続できませんでした（'+res.status+'）。');data=parseFx(await res.json(),id);if(!data)throw Error('公開の動画を取得できませんでした。非公開・閲覧制限のある投稿には対応しません。');}
  else{result.dataset.retrieval='server';res=await fetch('/api/resolve',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:text}),signal:activeController.signal});data=await res.json();if(!res.ok)throw Error(data.error||'読み込みに失敗しました。');}
  if(ord!==sequence)return;
  if(!data.media?.length)throw Error('この投稿には保存可能な動画・GIFが見つかりません。');
  say('');const bar=el('div',null,'postmeta');bar.append(el('span','@'+data.author+' / '+data.media.length+'件'));const original=el('a','元の投稿');original.href=data.source;original.target='_blank';original.rel='noopener noreferrer';bar.append(original);result.append(bar);result.hidden=false;
  data.media.forEach((m,i)=>renderMedia(m,data.id,i));
 }catch(e){if(ord===sequence&&e.name!=='AbortError')say(e.message,true)}finally{if(ord===sequence)load.disabled=false}
}
function mediaUrl(url,download,name){const p=new URLSearchParams({src:url});if(download){p.set('download','1');p.set('name',name)}return '/api/media?'+p}
function renderMedia(m,id,i){
 const box=el('article',null,'media'),v=el('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.loop=m.type==='gif';v.muted=m.type==='gif';if(m.poster)v.poster=m.poster;v.src=mediaUrl(m.formats[0].url,false);box.append(v);
 const info=el('div',null,'media-info');info.append(el('span',m.type==='gif'?'GIF':'動画 '+(i+1)),el('span',m.type==='gif'?'ループ':'MP4'));
 const formats=el('select');formats.setAttribute('aria-label','画質');m.formats.forEach((f,j)=>{let op=el('option',f.label+(j===0?' · 最高画質':''));op.value=j;formats.append(op)});if(m.formats.length>1)info.append(formats);box.append(info);
 const defaultName='x-'+id+'-'+(i+1),nameField=el('input',null,'file-name');
 nameField.type='text';nameField.maxLength=160;nameField.placeholder='保存ファイル名（任意）';nameField.setAttribute('aria-label','保存ファイル名（任意）');nameField.autocomplete='off';
 box.append(nameField);
 const selectedName=ext=>outputName(nameField.value,ext,defaultName);
 const saveRow=el('div',null,'save-destination'),destLabel=el('label','保存先'),dest=el('select');
 dest.setAttribute('aria-label','保存先');
 for(const [value,title] of [['photos','写真'],['files','ファイル']]){const opt=el('option',title);opt.value=value;dest.append(opt)}
 dest.value='photos';destLabel.append(dest);saveRow.append(destLabel);box.append(saveRow);
 const act=el('div',null,'actions'),download=el('a','MP4 保存','save'),gif=el('button','GIF 保存','secondary');
 const progress=el('p',null,'progress'),ready=el('div',null,'gifready'),saveStatus=el('p',null,'save-status');
 const lastSave=new Map();
 function saveFeedback(ext,message,record=true){
  if(!box.isConnected)return;
  const format=ext.toUpperCase();
  notifySave(format+' · '+message);
  if(record){
   const now=new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});
   lastSave.set(ext,format+' '+message+' '+now);
   saveStatus.textContent=Array.from(lastSave.values()).join(' / ');
  }
 }
 let clip=null,busy=false,prepared=null,readyURL=null,readySave=null;
 const sourceUrl=()=>m.formats[Number(formats.value)||0].url;
 function refreshNames(){const name=selectedName('mp4');download.href=mediaUrl(sourceUrl(),true,name);download.download=name;if(readySave&&prepared)readySave.download=selectedName(prepared.ext)}
 function setSource(){v.src=mediaUrl(sourceUrl(),false);refreshNames()}
 function clearReady(){prepared=null;readySave=null;if(readyURL){URL.revokeObjectURL(readyURL);const at=objectURLs.indexOf(readyURL);if(at>=0)objectURLs.splice(at,1);readyURL=null}ready.replaceChildren();progress.textContent=''}
 function setBusy(value){busy=value;gif.disabled=value;formats.disabled=value;download.setAttribute('aria-disabled',String(value))}
 function showPrepared(){
  if(!prepared)return;
  ready.replaceChildren();readySave=null;
  const {blob,ext}=prepared, makeFile=()=>new File([blob],selectedName(ext),{type:ext==='gif'?'image/gif':'video/mp4'});
  if(dest.value==='files'){
   const save=el('a',ext.toUpperCase()+'をファイルに保存','save');save.href=readyURL;save.download=selectedName(ext);save.onclick=e=>{if(!e.defaultPrevented)saveFeedback(ext,'ダウンロードを開始しました')};readySave=save;ready.append(save);
   progress.textContent='準備完了。保存をタップしてください。';
  }else{
   const file=makeFile();let canShare=false;try{canShare=!!navigator.share&&!!navigator.canShare?.({files:[file]})}catch{}
   if(canShare){
    const shareButton=el('button','写真に保存','secondary');
    shareButton.onclick=async()=>{
     if(shareButton.disabled)return;shareButton.disabled=true;
     try{
      await navigator.share({files:[makeFile()]});
      saveFeedback(ext,'共有操作が完了しました');
     }catch(e){
      if(e.name==='AbortError')saveFeedback(ext,'共有を中止しました',false);
      else{progress.textContent='共有できませんでした。保存先をファイルに切り替えてください。';saveFeedback(ext,'共有できませんでした',false)}
     }finally{shareButton.disabled=false}
    };
    ready.append(shareButton);progress.textContent='共有メニューで「'+(ext==='gif'?'画像を保存':'ビデオを保存')+'」を選択してください。';
   }else{progress.textContent='このブラウザでは写真への共有を利用できません。保存先をファイルに切り替えてください。'}
   if(ext==='gif'){const preview=el('img',null,'gif-preview');preview.src=readyURL;preview.alt='変換後のGIF（長押しで保存できる場合があります）';ready.append(preview)}
  }
 }
 function prepare(blob,ext){prepared={blob,ext};readyURL=URL.createObjectURL(blob);objectURLs.push(readyURL);showPrepared()}
 nameField.addEventListener('input',refreshNames);
 dest.addEventListener('change',()=>{if(prepared)showPrepared()});
 setSource();formats.onchange=()=>{clearReady();clip=null;setSource()};
 download.onclick=async e=>{
  if(busy){e.preventDefault();return}if(dest.value==='files'){if(!e.defaultPrevented)saveFeedback('mp4','ダウンロードを開始しました');return;}
  e.preventDefault();clearReady();setBusy(true);progress.textContent='動画を準備しています…';
  try{
   // Web Share needs a file and a fresh user gesture, so prepare then show the share button.
   if(!navigator.share||!navigator.canShare){throw Error('このブラウザでは写真への共有を利用できません。保存先をファイルに切り替えてください。')}
   const res=await fetch(mediaUrl(sourceUrl(),false));if(!res.ok)throw Error('動画を取得できませんでした。');
   const max=200*1024*1024;if(Number(res.headers.get('content-length'))>max){await res.body?.cancel();throw Error('動画が大きいため、保存先をファイルに切り替えてください。')}
   const reader=res.body.getReader(),parts=[];let count=0;try{while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>max){await reader.cancel();throw Error('動画が大きいため、保存先をファイルに切り替えてください。')}parts.push(value)}}finally{reader.releaseLock()}
   if(box.isConnected)prepare(new Blob(parts,{type:'video/mp4'}),'mp4');
  }catch(e){progress.textContent=e.message}finally{setBusy(false)}
 };
 gif.onclick=async()=>{
  if(busy)return;clearReady();setBusy(true);progress.textContent='高画質GIFに変換しています…';
  try{
   const blob=await convertGIF(mediaUrl(sourceUrl(),false),p=>{progress.textContent='GIF変換 '+Math.round(p*100)+'%'},clip);
   clip=null;if(!box.isConnected)return;prepare(blob,'gif');
  }catch(e){
   if(e.duration>15){
    const duration=e.duration,start=el('input'),length=el('input'),form=el('div',null,'trim');
    const startLabel=el('label','開始位置（秒）'),lengthLabel=el('label','長さ（秒・最大15）');
    for(const field of [start,length]){field.type='number';field.step='0.1';field.min='0';field.inputMode='decimal'}
    start.max=String(Math.max(0,duration-.1));start.value=String(Math.min(Math.floor(v.currentTime*10)/10,Math.max(0,Math.floor((duration-15)*10)/10)));
    length.min='.1';length.max='15';length.value='15';startLabel.append(start);lengthLabel.append(length);
    const convert=el('button','この区間をGIFに変換','secondary');
    convert.onclick=()=>{const a=Number(start.value),n=Number(length.value);if(!start.value||!length.value||!Number.isFinite(a)||!Number.isFinite(n)||a<0||a>=duration||n<=0||n>15||a+n>duration+.01){progress.textContent='動画の範囲内で最大15秒を指定してください。';return}clip={start:a,duration:Math.min(n,duration-a)};gif.click()};
    form.append(startLabel,lengthLabel,convert);ready.append(form);progress.textContent='長い動画は最大15秒の区間を選んでGIFにできます。MP4なら全編保存できます。';
   }else progress.textContent=e.message;
  }finally{setBusy(false)}
 };
 act.append(download,gif);
 box.append(act,progress,ready,saveStatus);result.append(box);
}
$('#form').addEventListener('submit',e=>{e.preventDefault();readPost()});
// One best-effort clipboard read on launch / foreground return; no polling or clipboard storage.
let autoClipboardAt=-Infinity, clipboardReading=false, manualRevision=0, autoClipboardTimer, foregroundAttempted=false;
function applyPostLink(raw,{automatic=false}={}){
 const url=postLinkFromText(raw);if(!url)return false;
 const id=postId(url);
 if(automatic&&id===postId(input.value)&&(!result.hidden||load.disabled))return true;
 input.value=url;readPost();return true;
}
function scheduleAutoRead(){
 if(document.visibilityState!=='visible'||foregroundAttempted||clipboardReading)return;
 clearTimeout(autoClipboardTimer);
 const rev=manualRevision,seq=sequence;
 autoClipboardTimer=setTimeout(()=>{
  if(rev!==manualRevision||seq!==sequence||document.visibilityState!=='visible')return;
  foregroundAttempted=true;return autoReadClipboard();
 },600);
}
async function autoReadClipboard(){
 if(document.visibilityState!=='visible'||clipboardReading)return;
 if(!navigator.clipboard?.readText){if(!load.disabled)say('自動貼り付け非対応。貼り付けをお試しください。');return}
 const now=Date.now();if(now-autoClipboardAt<1200)return;
 autoClipboardAt=now;clipboardReading=true;const rev=manualRevision,seq=sequence;
 const stillCurrent=()=>document.visibilityState==='visible'&&rev===manualRevision&&seq===sequence;
 try{
  const text=await navigator.clipboard.readText();
  if(stillCurrent()&&!applyPostLink(text,{automatic:true})&&!load.disabled)say('クリップボードにXの投稿URLがありません。');
 }catch(e){
  if(stillCurrent()&&!load.disabled)say(e.name==='NotAllowedError'||e.name==='SecurityError'?'自動貼り付けがブラウザに拒否されました。貼り付けを押してください。':'自動貼り付けに失敗しました。貼り付けを押してください。');
 }finally{clipboardReading=false}
}
input.addEventListener('input',()=>{manualRevision++});
input.addEventListener('paste',e=>{
 const t=e.clipboardData?.getData('text/plain')||e.clipboardData?.getData('text/uri-list');
 if(postLinkFromText(t)){e.preventDefault();manualRevision++;applyPostLink(t)}
});
$('#paste').onclick=async()=>{
 manualRevision++;
 try{const t=await navigator.clipboard.readText();if(!applyPostLink(t)){input.focus();say('Xの投稿リンクをコピーしてください。',true)}}
 catch{input.focus();say('入力欄を長押しして貼り付けてください。')}
};
// Wait until the PWA is foreground, including launches restored from cache.
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'){scheduleAutoRead()}
 else{clearTimeout(autoClipboardTimer);foregroundAttempted=false}
});
window.addEventListener('focus',scheduleAutoRead);
window.addEventListener('blur',()=>{if(!clipboardReading){clearTimeout(autoClipboardTimer);foregroundAttempted=false}});
window.addEventListener('pageshow',e=>{if(e.persisted){foregroundAttempted=false;scheduleAutoRead()}});

$('#install').onclick=async()=>{if(pendingInstall){await pendingInstall.prompt();pendingInstall=null}else $('#help').showModal()};$('#closeHelp').onclick=()=>$('#help').close();
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e});
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
const share=new URLSearchParams(location.search),incoming=postLinkFromText(share.get('url')||share.get('text')||'');
if(incoming){foregroundAttempted=true;history.replaceState(null,'','/');input.value=incoming;readPost()}
else scheduleAutoRead();
function eventOnce(obj,name,timeout=15000){return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);obj.removeEventListener(name,ok);obj.removeEventListener('error',bad)};const ok=()=>{clean();resolve()};const bad=()=>{clean();reject(Error('動画ファイルを読み込めませんでした。'))};obj.addEventListener(name,ok,{once:true});obj.addEventListener('error',bad,{once:true});timer=setTimeout(()=>{clean();reject(Error('変換がタイムアウトしました。MP4の保存をお試しください。'))},timeout)})}
async function convertGIF(url,onProgress,clip=null){
 const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.style.cssText='position:fixed;width:1px;height:1px;left:-2px;top:0';document.body.append(v);
 try{const metadata=eventOnce(v,'loadedmetadata');v.src=url;await metadata;if(!Number.isFinite(v.duration)||v.duration<=0)throw Error('GIFの長さを取得できませんでした。');if(v.duration>15&&!clip){const error=Error('GIFの区間を指定してください。');error.duration=v.duration;throw error;}
  const start=clip?.start??0,duration=clip?.duration??v.duration;if(start<0||duration<=0||duration>15.001||start+duration>v.duration+.01)throw Error('動画の範囲内で最大15秒を指定してください。');
  const {GIFEncoder,quantize,applyPalette}=await import('/gifenc.js');
  // Preserve higher resolution and temporal detail within a bounded decode/encode workload.
  const pixelBudget=110_000_000;
  const scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight),Math.sqrt(pixelBudget/(v.videoWidth*v.videoHeight*duration*16)));
  const w=Math.max(1,Math.round(v.videoWidth*scale)),h=Math.max(1,Math.round(v.videoHeight*scale));
  const fps=Math.max(12,Math.min(24,Math.floor(pixelBudget/(w*h*duration))));
  const n=Math.max(1,Math.ceil(duration*fps)),encoder=GIFEncoder();
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
  if(v.readyState<2)await eventOnce(v,'loadeddata');
  for(let i=0;i<n;i++){
   const t=Math.min(start+i*duration/n,Math.max(0,v.duration-.02));if(Math.abs(v.currentTime-t)>.001){const seek=eventOnce(v,'seeked');v.currentTime=t;await seek}
   ctx.drawImage(v,0,0,w,h);const rgba=ctx.getImageData(0,0,w,h).data;
   const palette=quantize(rgba,256,{format:'rgb565'}),index=applyPalette(rgba,palette,'rgb565');
   // Individual frame palettes preserve colors that actually occur; LZW compression avoids the old raw-code stream.
   const delay=Math.max(20,10*(Math.round((i+1)*duration*100/n)-Math.round(i*duration*100/n)));
   encoder.writeFrame(index,w,h,{palette,delay,repeat:0});onProgress((i+1)/n);
   if(encoder.bytesView().byteLength>100*1024*1024)throw Error('GIFが100MBを超えました。短い区間を指定してください。');
   await new Promise(r=>setTimeout(r,0));
  }
  encoder.finish();return new Blob([encoder.bytesView()],{type:'image/gif'});
 }finally{v.removeAttribute('src');v.load();v.remove()}
}
