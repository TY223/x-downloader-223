const JSON_HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:JSON_HEADERS});
async function resolve(req){
 let body;try{body=await req.json()}catch{return json({error:'投稿URLを入力してください。'},400)}
 const id=postId(body.url);if(!id)return json({error:'XまたはTwitterの投稿リンクを入力してください。'},400);
 try {const res=await fetch('https://api.fxtwitter.com/2/status/'+id,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!res.ok)return json({error:res.status===404?'投稿が見つかりません。削除・非公開の可能性があります。':res.status===429?'取得元が混雑しています。少し時間を置いてお試しください。':'取得元に接続できませんでした（'+res.status+'）。'},res.status===404?404:502);
 const data=parseFx(await res.json(),id);
 if(!data)return json({error:'公開の動画を取得できませんでした。非公開・閲覧制限のある投稿には対応しません。'},404);
 return json(data);
 }catch{return json({error:'投稿情報を取得できませんでした。時間を置いてお試しください。'},502)}
}
async function proxy(req,u){
 const src=safeMedia(u.searchParams.get('src'));if(!src)return json({error:'対応していない動画URLです。'},400);
 const h=new Headers();let range=req.headers.get('range');if(range&&/^bytes=\d*-\d*$/.test(range))h.set('range',range);
 try{const c=new AbortController();const timer=setTimeout(()=>c.abort(),25000);let r;try{r=await fetch(src,{method:req.method,headers:h,redirect:'error',signal:c.signal})}finally{clearTimeout(timer)};
 if(!r.ok)return json({error:'動画を取得できませんでした（'+r.status+'）。'},r.status===416?416:502);
 const ct=r.headers.get('content-type');if(!ct||!/^video\/mp4(?:;|$)/i.test(ct))return json({error:'動画の形式が異なります。'},502);
 const headers=new Headers({'content-type':'video/mp4','cache-control':'no-store','x-content-type-options':'nosniff'});
 for(const k of ['content-length','content-range','accept-ranges','etag','last-modified']){const v=r.headers.get(k);if(v)headers.set(k,v)}
 if(u.searchParams.get('download')==='1')headers.set('content-disposition',attachmentName(u.searchParams.get('name')));
 return new Response(req.method==='HEAD'?null:r.body,{status:r.status,headers});
 }catch{return json({error:'動画サーバーに接続できませんでした。'},502)}
}
const manifest={id:'/',name:'X Downloader 223',short_name:'X Downloader 223',description:'Xの公開動画・GIFビューア',start_url:'/',scope:'/',display:'standalone',background_color:'#111111',theme_color:'#111111',icons:[{src:'data:image/png;base64,'+ICON192,sizes:'192x192',type:'image/png',purpose:'any'},{src:'data:image/png;base64,'+ICON512,sizes:'512x512',type:'image/png',purpose:'any maskable'}],share_target:{action:'/',method:'GET',params:{title:'title',text:'text',url:'url'}}};
const SW="self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',()=>{});";
const assets={'/': [PAGE.replace('__TOUCH_ICON_DATA__','data:image/png;base64,'+ICON180).replace('__FAVICON_DATA__','data:image/png;base64,'+ICON192).replace('__HEADER_ICON_DATA__','data:image/png;base64,'+HEADER_ICON),'text/html; charset=utf-8'],'/style.css':[CSS,'text/css; charset=utf-8'],'/app.js':[APP,'text/javascript; charset=utf-8'],'/gifenc.js':[GIFENC,'text/javascript; charset=utf-8'],'/manifest.webmanifest':[JSON.stringify(manifest),'application/manifest+json'],'/sw.js':[SW,'text/javascript; charset=utf-8'],'/apple-touch-icon.png':[Uint8Array.from(atob(ICON180),c=>c.charCodeAt(0)),'image/png'],'/icon-192.png':[Uint8Array.from(atob(ICON192),c=>c.charCodeAt(0)),'image/png'],'/icon-512.png':[Uint8Array.from(atob(ICON512),c=>c.charCodeAt(0)),'image/png']};
export {postId,postLinkFromText,safeMedia,safePoster,parseFx,outputName,attachmentName};
export default {async fetch(req){const u=new URL(req.url);
 if(u.pathname==='/api/resolve'&&req.method==='POST')return resolve(req);
 if(u.pathname==='/api/media'&&['GET','HEAD'].includes(req.method))return proxy(req,u);
 if(!['GET','HEAD'].includes(req.method))return json({error:'Method not allowed'},405);
 const a=assets[u.pathname];if(!a)return new Response('Not found',{status:404});
 const headers={'content-type':a[1],'cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://pbs.twimg.com; media-src 'self' blob:; connect-src 'self' https://api.fxtwitter.com; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"};
 return new Response(req.method==='HEAD'?null:a[0],{headers});
}};
