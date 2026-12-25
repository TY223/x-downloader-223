import {pathToFileURL} from 'node:url';
export function makePrompt(value) {
  const u = new URL(value);
  if (u.protocol!=='https:' || u.username || u.password || u.pathname!=='/' || u.search || u.hash || !u.hostname.includes('.')) throw Error('導入先のHTTPSルートURLを確認してください');
  return [
    '「X Downloader 223でダウンロード」という名前のショートカットを作って。',
    '「共有シートに表示」をオンにして、URLとテキストを受け取れるようにする。',
    '入力から最初のURLを取得し、なければ終了する。取得したURLをテキストに変換してクリップボードにコピーする。',
    'そのURLだけを1回URLエンコードする。',
    '次の文字列の末尾に、エンコードした結果を変数として空白や改行なしでつないで、ブラウザで開く。',
    u.origin+'/?url='
  ].join('\n');
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(makePrompt(process.argv[2]))}
  catch{console.error('このユーザーに発行された HTTPS のルートURLを1件指定してください。');process.exitCode=1}
}
