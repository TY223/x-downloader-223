import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const at = name => new URL('../'+name, import.meta.url);
const text = name => readFile(at(name),'utf8');
// The ID identifies the source commit used for this build, not the later
// commit containing the generated Worker (which cannot identify itself).
const check=process.argv.includes('--check');
const embeddedId=async()=> (await text('worker/index.js')).match(/^\/\/ build ([a-f0-9]{7})\n/)?.[1];
function gitSourceId(){
  try{
    const root=resolve(fileURLToPath(at('')));
    const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    if(resolve(git('rev-parse','--show-toplevel'))!==root)return;
    return git('log','-1','--format=%H','--','src','icons','scripts/build.mjs').slice(0,7);
  }catch{return;}
}
// Checking uses the already-built ID so the existing reproducibility check
// works for source archives and documentation-only commits as well as clones.
const buildId=(check?await embeddedId():gitSourceId()||await embeddedId());
if(!/^[a-f0-9]{7}$/.test(buildId??''))throw Error('Git のソースコミットからビルドIDを取得できません');
const shared=await text('src/shared.js');
const files = {
  PAGE: (await text('src/page.html')).replace('__BUILD_ID__',buildId), CSS: await text('src/style.css'),
  APP: shared+'\n'+await text('src/app.js'), GIFENC: await text('src/vendor/gifenc.esm.js')
};
for (const n of [180,192,512]) files['ICON'+n]=(await readFile(at('icons/'+n+'.png'))).toString('base64');
files.HEADER_ICON=(await readFile(at('icons/header.png'))).toString('base64');
const code = '// build '+buildId+'\n'+Object.entries(files).map(([key,value])=>'const '+key+'='+JSON.stringify(value)+';').join('\n')+'\n'+shared+'\n'+await text('src/server.js');
if(check){
  if(code!==await text('worker/index.js')) throw Error('worker/index.js を npm run build で再生成してください');
}else{
  await mkdir(at('worker'),{recursive:true});
  await writeFile(at('worker/index.js'),code);
}
