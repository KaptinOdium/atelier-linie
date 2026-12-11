'use strict';
const sections={menu:'Menu a značka',hero:'Úvodní fotografie',portfolio:'Portfolio',services:'Ceník služeb',fairs:'Veletrhy designu',contact:'Kontakt'};
const layoutOptions={
 menu:[['overlay','Přes úvodní fotografii'],['start','Logo vlevo, menu vpravo'],['center','Menu uprostřed'],['line','Velká písmena a linka']],
 hero:[['start','Titulek vlevo dole'],['center','Titulek uprostřed'],['compact','Nižší fotografie']],
 portfolio:[['editorial','Střídavá šířka fotografií'],['three','Tři sloupce'],['two','Dva sloupce'],['single','Velké fotografie']],
 services:[['rows','Rozbalovací seznam'],['full','Přes celou šířku'],['open','Otevřené popisy']],
 fairs:[['side','Mapa vedle seznamu'],['top','Mapa nad seznamem']],
 contact:[['columns','Dva sloupce'],['center','Na střed']]
};
const fonts=[['instrument','Instrument Serif + DM Sans'],['dm','DM Sans'],['serif','Georgia'],['classic','Palatino'],['arial','Arial'],['mono','Courier New']];
const palettes=[['#191917','#ffffff','dm','Černá na bílé'],['#493827','#f1ede4','serif','Písková'],['#ecece2','#29382e','dm','Lesní zelená'],['#f6f6f3','#242424','dm','Tmavá']];
const panel=document.createElement('aside');panel.hidden=true;panel.id='settings';panel.setAttribute('aria-label','Upravit šablonu');document.body.append(panel);
let editSection='menu',editTab='design',projectIndex=0,serviceIndex=0,storeDB,saveTimer,saveMessage='Úpravy zůstávají v tomto prohlížeči.',saveSerial=0;
const fileId=original.id+':'+location.pathname;
const openStorage=()=>new Promise((resolve,reject)=>{
 const req=indexedDB.open('atelier-linie-editor',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('templates');
 req.onsuccess=()=>resolve(req.result);
 req.onerror=req.onblocked=()=>reject();
});
const storeOp=(write=false)=>new Promise((resolve,reject)=>{
 if(!storeDB){reject();return}
 const t=storeDB.transaction('templates',write?'readwrite':'readonly'),s=t.objectStore('templates');
 const r=write?s.put(data,fileId):s.get(fileId);
 t.oncomplete=()=>resolve(r.result);t.onerror=t.onabort=()=>reject();
});
function status(message){
 saveMessage=message;
 const target=$('#save-state',panel);if(target)target.textContent=message;
}
function scheduleSave(){
 const serial=++saveSerial;
 status('Ukládám změny…');clearTimeout(saveTimer);
 saveTimer=setTimeout(async()=>{
  try{await storeOp(true);if(serial===saveSerial)status('Uloženo v tomto prohlížeči.')}
  catch{status('Pro uchování změn stáhněte kopii šablony.')}
 },260);
}
window.addEventListener('pagehide',()=>{if(saveSerial)storeOp(true).catch(()=>{})});
const getValue=path=>path.split('.').reduce((o,k)=>o[k],data);
function writeValue(path,value){
 const keys=path.split('.'),last=keys.pop();
 const parent=keys.reduce((o,k)=>o[k],data);parent[last]=value;
}
function field(path,label,mode='',hint=''){
 const value=getValue(path);
 const at=`data-field="${esc(path)}" placeholder="${esc(hint)}"`;
 return `<label>${esc(label)}${mode==='multi'?`<textarea ${at} rows="4">${esc(value)}</textarea>`:`<input type="${mode||'text'}" ${at} value="${esc(value)}">`}</label>`;
}
const selectField=(key,label,options,val)=>`<label>${esc(label)}${selectBox(key,label,options,val)}</label>`;
function colorField(name,label,t){
 return `<label>${label}<span class="color-field"><input type="color" data-field="themes.${editSection}.${name}" value="${t[name]}"><span>${t[name]}</span></span></label>`
}
const action=(key,title,cls='panel-small',off=false)=>`<button type="button" class="${cls}" data-act="${key}" ${off?'disabled':''}>${title}</button>`;
const uploader=(key,label)=>`<div class="upload"><label>${label}<input type="file" data-upload="${key}" accept="image/jpeg,image/webp,image/png,image/avif"></label></div>`;
function designForm(){
 const t=data.themes[editSection];
 return `${selectField('layout','Rozvržení',layoutOptions[editSection],t.style)}
 ${selectField('font','Písmo',fonts,t.font)}
 <div class="small-pair">${colorField('ink','Barva textu',t)}${colorField('paper',editSection==='hero'?'Stín fotografie':'Pozadí',t)}</div>
 ${editSection==='menu'&&t.style==='overlay'?colorField('overlayInk','Text menu na fotografii',{overlayInk:t.overlayInk||data.themes.hero.ink})+'<p class="desc">Barva textu a pozadí menu se projeví po posunutí stránky dolů.</p>':''}
 <div class="field">Barevné kombinace<div class="palette">${palettes.map(([ink,paper,font,label],i)=>`<button type="button" aria-label="${label}" title="${label}" data-palette="${i}" style="background:${paper};color:${ink};font-family:${esc(styles[font])}">Aa</button>`).join('')}</div></div>
 <div class="panel-inline">${action('font-all','Písmo pro celý web')}${action('undo-style','Obnovit vzhled sekce')}</div>
 <hr><p class="desc">${editSection==='hero'?'Pořadí úvodních fotografií a jejich popisky upravíte na kartě Obsah. První projekt se zobrazí při otevření webu.':'Na kartě Obsah můžete upravit text a další položky této sekce.'}</p>`;
}
function itemForm(isProject){
 const items=isProject?data.projects:data.services;
 const index=isProject?projectIndex:serviceIndex;
 const root=(isProject?'projects.':'services.')+index+'.';
 const item=items[index];
 const choice=selectField('item',isProject?'Vybraný projekt':'Vybraná služba',items.map((p,i)=>[String(i),`${i+1}. ${p.name}`]),String(index));
 return choice+`<div class="panel-inline">${action('previous','Posunout výš','',!index)}${action('later','Posunout níž','',index===items.length-1)}</div>`+
 (isProject?`<img class="thumb" alt="" src="${item.photo}">${uploader('photo','Nahradit fotografii')}${field(root+'name','Název projektu')}<div class="small-pair">${field(root+'place','Místo')}${field(root+'year','Rok')}</div>${field(root+'type','Druh projektu')}${field(root+'category','Kategorie ve filtru')}${field(root+'text','Popis projektu','multi')}${field(root+'alt','Popis fotografie pro čtečky','multi')}`:
 `${field(root+'name','Název služby')}${field(root+'price','Cena a jednotka')}${field(root+'text','Co služba zahrnuje','multi')}`)+
 `<div class="panel-inline">${action('new',isProject?'Přidat projekt':'Přidat službu','primary')}${action('delete','Odebrat','danger',items.length<2)}</div>`;
}
function contentForm(){
 const title=editSection==='hero'||editSection==='menu'?'':field('titles.'+editSection,'Nadpis sekce');
 switch(editSection){
 case 'menu':return field('brand','Název studia')+field('tagline','Popis webu pro vyhledávače')+uploader('logo','Nahrát vlastní logo')+`<div class="panel-inline">${action('no-logo','Bez loga')}${action('base-logo','Výchozí logo')}</div><h3>Položky menu</h3>`+Object.keys(data.labels).map(k=>field('labels.'+k,sections[k])).join('');
 case 'portfolio':case 'hero':return title+`<p class="desc">Úvod a portfolio sdílejí projekty. První projekt otevře prezentaci, ostatní jsou v galerii před ním.</p>`+itemForm(true);
 case 'services':return title+itemForm(false)+field('priceNote','Poznámka pod ceníkem','multi');
 case 'contact':return title+field('contact.intro','Úvodní text','multi')+field('contact.mail','E-mail','email')+field('contact.phone','Telefon','tel')+field('contact.address','Adresa','multi')+field('contact.hours','Otevírací doba')+field('contact.socialLabel','Název odkazu')+field('contact.social','Adresa odkazu','url','https://…');
 case 'fairs':return title+`<h3>Kalendář veletrhů</h3><p class="desc">Na mapě je nyní ${activeFairs().length} probíhajících a nadcházejících akcí. Každá má odkaz na stránky pořadatele. Po skončení akce její značka automaticky zmizí.</p><p class="desc">Na hostingu se termíny čtou ze souboru fairs.json vedle stránky. Návod k aktualizaci najdete v balíčku pro hosting v souboru VELETRHY.txt.</p>`;
 }
}
function guide(){
 return `<h3>Upravte si vlastní web</h3><p class="desc">Nahoře vyberte sekci. Na kartě Vzhled nastavíte její rozvržení, barvy a písmo. Na kartě Obsah nahradíte ukázkové projekty, texty, ceny a kontakty.</p>
 <details open><summary>Jak pokračovat v úpravách</summary><p class="desc">Tlačítko „Uložit kopii“ stáhne soubor sablona.html včetně vašich změn a editoru. Kdykoli jej můžete znovu otevřít. Zálohu si stáhněte i před změnou počítače nebo vymazáním dat prohlížeče.</p></details>
 <details open><summary>Jak stránku zveřejnit</summary><p class="desc">„Stáhnout web“ vytvoří soubor index.html pro návštěvníky. Obsahuje i vaše obrázky, mapu a písmo. Nahrajte ho do veřejné složky svého hostingu nebo do samostatné podsložky. Před nahrazením původních souborů je zálohujte.</p></details>
 <details><summary>Odkud pochází obsah</summary><p class="desc">Ateliér Linie je ukázkové studio. Projekty, ceny a kontakty jsou ilustrativní. Fotografie vznikly pomocí generování obrázků. Mapa používá data Natural Earth, termíny pocházejí od pořadatelů veletrhů.</p></details><hr>
 ${action('reset','Vrátit celou šablonu do výchozího stavu','link-button danger')}`;
}
function paintForm(preserve=false){
 const fields=$('.panel-fields',panel);if(!fields)return;
 const pos=preserve?fields.scrollTop:0;
 fields.innerHTML=editTab==='design'?designForm():editTab==='content'?contentForm():guide();fields.scrollTop=pos;
 $$('.panel-tabs button',panel).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===editTab)))
}
function paintPanel(){
 panel.innerHTML=`<div class="panel-head"><div class="panel-title"><h2>Upravit šablonu</h2>${icButton('icon','Zavřít editor','close','data-act="close"')}</div>
 <div class="section-picker">${selectBox('section','Upravovaná sekce',Object.entries(sections),editSection)}</div><div class="panel-tabs" role="group" aria-label="Možnosti sekce">${[['design','Vzhled'],['content','Obsah'],['help','Návod']].map(([key,t])=>`<button data-tab="${key}">${t}</button>`).join('')}</div></div>
 <div class="panel-fields"></div><div class="panel-end"><p id="save-state" role="status">${esc(saveMessage)}</p><div class="download-pair">${action('backup','Uložit kopii')}${action('export','Stáhnout web','primary')}</div></div>`;
 paintForm();
}
function movePreview(){
 const h={menu:'#uvod',hero:'#uvod',portfolio:'#portfolio',contact:'#kontakt',services:'#cenik',fairs:'#veletrhy'}[editSection];
 if(location.hash!==h){history.replaceState(null,'',h)}
 if(editSection==='hero')slide=projectIndex;
 route(true);
 if(editSection==='hero')showSlide(projectIndex,false);
}
function inferSection(){
 if(isFair())return 'fairs';
 if($('#contact').getBoundingClientRect().top<innerHeight*.5)return 'contact';
 if($('#services').getBoundingClientRect().top<innerHeight*.5)return 'services';
 if($('#portfolio').getBoundingClientRect().top<innerHeight*.4)return 'portfolio';
 return 'menu';
}
window.editorRoute=()=>{
 if(panel.hidden)return;
 const k=({'#veletrhy':'fairs','#portfolio':'portfolio','#cenik':'services','#kontakt':'contact','#uvod':editSection==='hero'?'hero':'menu'})[location.hash];
 if(k&&editSection!==k){editSection=k;paintPanel()}
};
window.toggleEditor=()=>{
 if(!panel.hidden){
  panel.hidden=true;document.body.classList.remove('editing');$('.edit-toggle')?.focus({preventScroll:true});
  if(editSection!=='menu')movePreview();return
 }
 editSection=inferSection();projectIndex=slide;
 panel.hidden=false;document.body.classList.add('editing');paintPanel();movePreview();
 $('[data-control=section]',panel).focus({preventScroll:true});
};
function updatePreview(){
 if(editSection==='menu'){header();contact();document.title=[data.brand,data.tagline].filter(Boolean).join(' — ');$('meta[name="description"]').content=data.tagline;activateNav()}
 else if(editSection==='services')services();
 else if(editSection==='hero'||editSection==='portfolio'){filter='';slide=projectIndex;hero();portfolio()}
 else if(editSection==='contact')contact();
 else if(isFair())$('#fairs h1').innerHTML=titleMarkup(data.titles.fairs);
 themes();scheduleSave();
}
function exportSource(editable){
 const tags=qs=>$(qs).outerHTML;
 const cfg=$('#website-data').cloneNode(false);
 cfg.textContent=JSON.stringify({id:'web-'+Date.now().toString(36),content:data,events:fairs}).replace(/</g,'\\u003c');
 return '<!doctype html>\n<html lang="cs"><head>'+['meta[charset]','meta[name=viewport]','meta[name=description]','title','link[rel=icon]','#site-styles'].map(tags).join('\n')+(editable?tags('#editor-styles'):'')+'</head><body><div id="page"></div>'+tags('noscript')+cfg.outerHTML+tags('#map-code')+tags('#app-code')+(editable?tags('#editor-code'):'')+'</body></html>';
}
function downloadWeb(editable){
 const h=exportSource(editable);
 const file=new Blob([h],{type:'text/html;charset=utf-8'});
 const link=document.createElement('a');link.download=editable?'sablona.html':'index.html';
 link.href=URL.createObjectURL(file);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
 status(editable?'Kopie s editorem · sablona.html':'Web pro návštěvníky · index.html');
}
async function optimizeImage(file,logo){
 if(!/^image\/(jpeg|webp|png|avif)$/.test(file.type))throw Error('Použijte JPG, PNG, AVIF nebo WebP.');
 if(file.size>35000000)throw Error('Vyberte obrázek menší než 35 MB.');
 const img=await createImageBitmap(file);
 const scale=Math.min(1,(logo?640:2400)/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
 const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
 const result=canvas.toDataURL(logo?'image/png':'image/webp',.88);
 if(result==='data:,')throw Error('Fotografii nelze zpracovat.');
 return result;
}
panel.addEventListener('input',e=>{
 const path=e.target.dataset.field;if(!path)return;
 writeValue(path,e.target.value);
 if(path.startsWith('themes.')){themes();e.target.nextElementSibling.textContent=e.target.value;scheduleSave();return}
 if(path.endsWith('.name')){const picker=$('[data-control=item]',panel);if(picker)picker.selectedOptions[0].textContent=(picker.selectedIndex+1)+'. '+e.target.value}
 updatePreview();
});
panel.addEventListener('change',async e=>{
 const q=e.target.dataset.control,v=e.target.value;
 if(q==='section'){editSection=v;if(editTab==='help')editTab='design';paintForm();movePreview();return}
 if(q==='font'||q==='layout'){
  data.themes[editSection][q==='font'?'font':'style']=v;themes();if(editSection==='services')services();if(q==='layout'&&editSection==='menu')paintForm(true);scheduleSave();return
 }
 if(q==='item'){if(editSection==='services')serviceIndex=Number(v);else projectIndex=Number(v);
  paintForm();if(editSection==='hero')showSlide(projectIndex);
  return
 }
 if(e.target.dataset.upload&&e.target.files[0]){
  const logo=e.target.dataset.upload==='logo',project=data.projects[projectIndex];
  status('Připravuji obrázek…');
  try{const image=await optimizeImage(e.target.files[0],logo);
   if(logo){data.logo=image;header();activateNav()}else{project.photo=image;project.alt=project.name;hero();portfolio()}
   paintForm(true);scheduleSave()
  }catch(error){status(error.name==='Error'?error.message:'Obrázek nelze otevřít. Zkuste jiný soubor.')}
 }
});
panel.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset;
 if(a.tab){editTab=a.tab;paintForm();return}
 if(a.palette!=null){
  const [ink,paper,font]=palettes[Number(a.palette)];Object.assign(data.themes[editSection],{ink,paper,font});themes();paintForm(true);scheduleSave();return
 }
 if(!a.act)return;
 const service=editSection==='services',list=service?data.services:data.projects;let i=service?serviceIndex:projectIndex;
 switch(a.act){
  case 'close':window.toggleEditor();return;
  case 'backup':downloadWeb(true);return;
  case 'export':downloadWeb(false);return;
  case 'no-logo':data.logo='none';break;
  case 'base-logo':delete data.logo;break;
  case 'font-all':Object.values(data.themes).forEach(t=>t.font=data.themes[editSection].font);break;
  case 'undo-style':data.themes[editSection]=structuredClone(original.content.themes[editSection]);break;
  case 'reset':
   if(!confirm('Obnovit texty, fotografie i vzhled z původního souboru? Neuložené změny se ztratí.'))return;
   data=structuredClone(original.content);slide=projectIndex=serviceIndex=0;filter='';history.replaceState(null,'','#uvod');editSection='menu';editTab='design';render();paintPanel();scheduleSave();return;
  case 'new':
   list.push(service?{name:'Nová služba',price:'Dle dohody',text:''}:{name:'Nový projekt',place:'',year:String(new Date().getFullYear()),category:list[i].category,type:list[i].type,photo:list[i].photo,alt:'',text:''});
   i=list.length-1;break;
  case 'delete':
   if(list.length<=1||!confirm(`Odebrat položku „${list[i].name}“?`))return;
   list.splice(i,1);i=Math.min(i,list.length-1);break;
  case 'previous':case 'later':{
   const j=i+(a.act==='previous'?-1:1);if(!list[j])return;
   [list[i],list[j]]=[list[j],list[i]];i=j;break;
  }
 }
 if(service)serviceIndex=i;else projectIndex=i;
 paintForm(!['new','delete'].includes(a.act));updatePreview();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!panel.hidden&&!$('#project-detail').open)window.toggleEditor()});
async function boot(){
 render();loadEvents();
 try{
  storeDB=await openStorage();const stored=await storeOp(false);
  if(stored?.projects?.length&&stored?.themes?.menu&&!saveSerial){
   data=stored;render();if(!panel.hidden)paintPanel();status('Načteno z tohoto prohlížeče.')
  }
 }catch{status('Pro uchování změn stáhněte kopii šablony.')}
}
boot();
