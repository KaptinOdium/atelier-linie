const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
process.chdir(path.resolve(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8'), put=(p,data)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)};
const b64=p=>fs.readFileSync(p).toString('base64');
const content=JSON.parse(read('src/content.json'));
for(const p of content.projects) p.photo='data:image/webp;base64,'+b64('podklady/obrazky/'+p.photo+'.webp');
const fairs=JSON.parse(read('web/fairs.json'));
const config=JSON.stringify({id:'atelier-linie-v1',content,events:fairs}).replaceAll('<','\\u003c');

const latinExt='U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
function faces(name,prefix,weight,style){
 return ['latin','latin-ext'].map(set=>{
  const src=b64('src/fonts/'+prefix+set+'.woff2');
  return `@font-face{font-family:"${name}";font-weight:${weight};font-style:${style};font-display:swap;src:url(data:font/woff2;base64,${src}) format('woff2');${set==='latin-ext'?'unicode-range:'+latinExt+';':''}}`;
 }).join('\n');
}
const css=[`/* ${read('podklady/OFL.txt')} */`,faces('DM Sans','','100 1000','normal'),
 `/* ${read('podklady/OFL-Instrument-Serif.txt')} */`,faces('Instrument Serif','regular-',400,'normal'),faces('Instrument Serif','italic-',400,'italic'),
 read('src/site.css'),read('src/map/map.css')].join('\n');
const ec=fs.existsSync('src/editor.css')?read('src/editor.css'):'';
const js=read('src/app.js'),m=read('src/map/map.js'),e=fs.existsSync('src/editor.js')?read('src/editor.js'):'render(); loadEvents();';
for(const code of [m,js,e]){new vm.Script(code);if(/<\/script/i.test(code))throw Error('Unexpected script end')}
const head=`<!doctype html>
<html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Architektura a interiérový design"><title>Ateliér Linie — Architektura a interiérový design</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='white'/%3E%3Cpath stroke='%2321291f' stroke-width='2' fill='none' d='M4 41 21 6v35H4Zm9 0L30 6v35h14'/%3E%3C/svg%3E">
<style id="site-styles">${css}</style>`;
const body=`</head><body><div id="page"></div><noscript>Pro zobrazení portfolia a interaktivní mapy zapněte v prohlížeči JavaScript.</noscript><script type="application/json" id="website-data">${config}</script><script id="map-code">${m}</script><script id="app-code">${js}</script>`;
const html=head+`<style id="editor-styles">${ec}</style>`+body+`<script id="editor-code">${e}</script></body></html>`;
const web=head+body+'</body></html>';
put('sablona.html',html);
put('web/index.html',web);
console.log('Built sablona.html and web/index.html');
