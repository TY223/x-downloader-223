function postId(raw){
 if(typeof raw!=='string'||raw.length>2048)return null;let u;try{u=new URL(raw.trim())}catch{return null}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||!['x.com','www.x.com','mobile.x.com','twitter.com','www.twitter.com','mobile.twitter.com'].includes(u.hostname))return null;
 const m=u.pathname.match(/^\/(?:[A-Za-z0-9_]{1,30}|i\/web)\/status\/(\d{5,25})(?:\/|$)/);return m?m[1]:null;
}
// Keep only the public post ID; clipboard text and tracking parameters never leave the device.
function postLinkFromText(raw){
 if(typeof raw!=='string')return null;
 const candidates=raw.match(/https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/[^\s<>"']+/gi)||[];
 for(const candidate of candidates){
  const id=postId(candidate);if(id)return 'https://x.com/i/web/status/'+id;
 }
 return null;
}
function safeMedia(raw){try{const u=new URL(raw);if(u.protocol==='https:'&&u.hostname==='video.twimg.com'&&!u.username&&!u.password&&!u.port&&/^\/(?:tweet_video|ext_tw_video|amplify_video)\/[A-Za-z0-9_./-]+\.mp4$/i.test(u.pathname)&&!u.pathname.includes('..'))return u.href}catch{}return null}
// Limit poster URLs to the public Twitter image CDN; no arbitrary image or script loads.
function safePoster(raw){try{
 if(typeof raw!=='string'||raw.length>2048)return null;
 const u=new URL(raw);if(u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&!u.username&&!u.password&&!u.port&&/^\/(?:tweet_video_thumb|ext_tw_video_thumb|amplify_video_thumb|media)\/[A-Za-z0-9_./-]+$/i.test(u.pathname)&&!u.pathname.includes('..')&&(/\.(?:jpe?g|png|webp)$/i.test(u.pathname)||/^(?:jpe?g|png|webp)$/i.test(u.searchParams.get('format')||'')))return u.href;
 }catch{}return null;
}
function mediaPoster(m){
 const supplied=safePoster(m.thumbnail_url);if(supplied)return supplied;
 const src=safeMedia(m.url),gif=src&&new URL(src).pathname.match(/^\/tweet_video\/([A-Za-z0-9_-]+)\.mp4$/i);
 return gif?safePoster('https://pbs.twimg.com/tweet_video_thumb/'+gif[1]+'.jpg'):null;
}
const label=f=>f.height?f.height+'p':f.bitrate>0?(f.bitrate/1000000).toFixed(2)+' Mbps':'元画質';
function parseFx(j,id){
 let post=j.status||j.tweet;if(j.code!==200||!post||String(post.id)!==id||post.author?.protected||post.sensitive||post.possibly_sensitive||post.is_sensitive)return null;
 let media=[];const videos=Array.isArray(post.media?.videos)?post.media.videos:[];
 for(const m of videos.slice(0,4)){
  if(!['video','gif'].includes(m.type))continue;
  const fs=[];for(const f of (Array.isArray(m.formats)?m.formats:[])){const url=safeMedia(f.url);if(!url)continue;const size=new URL(url).pathname.match(/\/(\d+)x(\d+)\//);fs.push({url,bitrate:Number(f.bitrate)||0,height:Number(f.height)||Number(size?.[2])||0,width:Number(f.width)||Number(size?.[1])||0})}
  const fallback=safeMedia(m.url);if(fallback&&!fs.some(f=>f.url===fallback))fs.push({url:fallback,bitrate:0,height:Number(m.height)||0,width:Number(m.width)||0});
  const map=new Map();for(const f of fs)if(!map.has(f.url))map.set(f.url,f);
  let formats=[...map.values()].sort((a,b)=>b.bitrate-a.bitrate||b.width*b.height-a.width*a.height).map(f=>({...f,label:label(f)}));if(!formats.length)continue;
  media.push({type:m.type,formats,poster:mediaPoster(m)});
 }
 let author=post.author?.screen_name||post.author?.username||'unknown';return {id,author,source:'https://x.com/i/web/status/'+id,media};
}

// Only the selected file extension is used; never allow control characters or path components.
function outputName(raw,ext,fallback='x-video'){
 const stem=Array.from(String(raw??'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\\/:*?"<>|]/g,'_').replace(/\.(?:mp4|gif)$/i,'').trim().replace(/^[. ]+|[. ]+$/g,'')).slice(0,80).join('');
 return (stem||fallback)+'.'+ext;
}
function attachmentName(raw){
 const name=outputName(raw,'mp4'),ascii=/^[\x20-\x7e]+$/.test(name)?name:'x-video.mp4';
 return 'attachment; filename="'+ascii+'"; filename*=UTF-8\x27\x27'+encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
}
