import {readFile,writeFile,mkdir} from 'node:fs/promises';
const at = name => new URL('../'+name, import.meta.url);
const text = name => readFile(at(name),'utf8');
const shared=await text('src/shared.js');
const files = {
  PAGE: await text('src/page.html'), CSS: await text('src/style.css'),
  APP: shared+'\n'+await text('src/app.js'), GIFENC: await text('src/vendor/gifenc.esm.js')
};
for (const n of [180,192,512]) files['ICON'+n]=(await readFile(at('icons/'+n+'.png'))).toString('base64');
files.HEADER_ICON=(await readFile(at('icons/header.png'))).toString('base64');
const code = Object.entries(files).map(([key,value])=>'const '+key+'='+JSON.stringify(value)+';').join('\n')+'\n'+shared+'\n'+await text('src/server.js');
if(process.argv.includes('--check')){
  if(code!==await text('worker/index.js')) throw Error('worker/index.js を npm run build で再生成してください');
}else{
  await mkdir(at('worker'),{recursive:true});
  await writeFile(at('worker/index.js'),code);
}
