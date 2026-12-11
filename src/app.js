'use strict';
const $ = (q,scope=document)=>scope.querySelector(q);
const $$ = (q,scope=document)=>Array.from(scope.querySelectorAll(q));
const esc = (v='')=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const page=$('#page'), editorEnabled=!!$('#editor-styles');
const original=JSON.parse($('#website-data').textContent);
let data=structuredClone(original.content);
let slide=0, projectView=0, filter='', map, currentFair='', fairs=original.events, region='', month='', touchX=null, touchY=0, ignoreUntil=0;
const styles={'instrument':'"Instrument Serif",Georgia,serif','dm':'"DM Sans", Arial, sans-serif','serif':'Georgia, "Times New Roman", serif','arial':'Arial, Helvetica, sans-serif','mono':'"Courier New", monospace','classic':'"Palatino Linotype", Palatino, Georgia, serif'};
const marks={
 logo:'<svg class="mark" viewBox="0 0 42 39" fill="none" aria-hidden="true"><path d="M1.5 37 18.5 2v35h-17Zm9 0 17-35v35h13" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
 menu:'<path d="M2 8h20M2 16h20"/>',close:'<path d="m5 5 14 14M5 19 19 5"/>',
 edit:'<path d="M2 7h5m4 0h11M2 17h11m4 0h5"/><circle cx="9" cy="7" r="2.4"/><circle cx="15" cy="17" r="2.4"/>',
 next:'<path d="m9.5 5 7 7-7 7"/>',prev:'<path d="m14.5 5-7 7 7 7"/>'
};
function icon(name,size=23){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" aria-hidden="true">${marks[name]}</svg>`}
const formatNumber=n=>String(n).padStart(2,'0');
function metadata(p){return `<div class="hero-meta">${[p.type,p.place,p.year].filter(Boolean).map(v=>`<span>${esc(v)}</span>`).join('')}</div>`}
function icButton(css,label,ic,att=''){return `<button type="button" class="${css}" aria-label="${label}" title="${label}" ${att}>${icon(ic,ic==='edit'?24:23)}</button>`}
function applyTheme(key,el){
 const t=data.themes[key];if(!el||!t)return;
 el.style.setProperty('--family',t.font==='instrument'?styles.dm:styles[t.font]||styles.dm);
 el.style.setProperty('--display',styles[t.font]||styles.dm);
 el.dataset.font=t.font; el.style.setProperty('--ink',t.ink); el.style.setProperty('--paper',t.paper);
 el.dataset.style=t.style;
}
function themes(){
 for(const key of Object.keys(data.themes))applyTheme(key,$('#'+key));
 applyTheme('portfolio',$('#project-detail'));
 $('#menu').style.setProperty('--overlay-ink',data.themes.menu.overlayInk||data.themes.hero.ink);
}
function header(){
 $('#menu').innerHTML=`<a class="brand" href="#uvod" aria-label="${esc(data.brand)} – úvod">${data.logo==='none'?'':data.logo?'<img class="own-logo" alt="" src="'+data.logo+'">':marks.logo}<em>${esc(data.brand)}</em></a>
 <div class="nav-end"><nav class="navlinks" id="primary" aria-label="Hlavní nabídka">${Object.entries(data.labels).map(([k,v])=>`<a data-nav="${k}" href="#${({portfolio:'portfolio',services:'cenik',fairs:'veletrhy',contact:'kontakt'})[k]}">${esc(v)}</a>`).join('')}</nav>
 <div class="navtools">${editorEnabled?icButton('icon edit-toggle','Upravit šablonu','edit','aria-controls="settings"'):''}${icButton('icon menu-toggle','Otevřít menu','menu','aria-controls="primary" aria-expanded="false"')}</div></div>`;
}
function toggleMenu(open){
 const b=$('.menu-toggle');if(!b)return;
 $('#primary').classList.toggle('open',open);b.setAttribute('aria-expanded',String(open));b.innerHTML=icon(open?'close':'menu');
 b.title=open?'Zavřít menu':'Otevřít menu';b.setAttribute('aria-label',b.title)
}
function activateNav(){
 const intro=!isFair()&&window.scrollY<32;
 $('#menu').classList.toggle('at-top',intro);
 const bottom=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-6;
 const priceTop=$('#services').getBoundingClientRect().top;
 const showingPrices=location.hash==='#cenik'&&priceTop>=-12&&priceTop<innerHeight*.5;
 const match=intro?'':isFair()?'fairs':showingPrices?'services':bottom||$('#contact').getBoundingClientRect().top<innerHeight*.38?'contact':priceTop<innerHeight*.4?'services':'portfolio';
 for(const link of $$('.navlinks a')){if(link.dataset.nav===match)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')}
}
function titleMarkup(name){
 const words=String(name||'').trim().split(/\s+/);
 if(words.length<2)return esc(name);
 const end=words.pop();
 if(words.length>1&&/^[vskuzoai]$/i.test(words.at(-1)))return `${esc(words.slice(0,-1).join(' '))} <em>${esc(words.at(-1))}&nbsp;${esc(end)}</em>`;
 return `${esc(words.join(' '))} <em>${esc(end)}</em>`;
}
function hero(){
 $('#hero').innerHTML=`<div class="shade"></div><button class="hero-open" type="button"></button>
 <div class="hero-copy" aria-live="polite" aria-atomic="true"></div>
 <div class="slide-nav" ${data.projects.length<2?'hidden':''}>
 <div class="slide-buttons">${icButton('round','Předchozí projekt','prev','data-step="-1"')}${icButton('round','Další projekt','next','data-step="1"')}</div>
 <div class="pager" aria-hidden="true"><span class="current"></span><div class="rail"><i></i></div><span>${formatNumber(data.projects.length)}</span></div>
 <div class="thumbnails" role="group" aria-label="Výběr úvodní fotografie">${data.projects.map((p,i)=>`<button class="hero-thumb" type="button" aria-label="${esc(p.name)}" data-slide="${i}"><img src="${p.photo}" alt=""></button>`).join('')}</div>
 </div>`;
 showSlide(slide,false);
}
function showSlide(i,animate=true){
 slide=(i+data.projects.length)%data.projects.length;
 const p=data.projects[slide], container=$('#hero'), old=$$('.hero-img',container);
 const photo=new Image();photo.className='hero-img';photo.alt=p.alt||p.name;photo.fetchPriority='high';photo.src=p.photo;
 container.insertBefore(photo,$('.shade'));
 if(animate){photo.classList.add('reveal');setTimeout(()=>old.forEach(img=>img.remove()),590)}
 else old.forEach(img=>img.remove());
 $('.hero-copy').innerHTML=`${metadata(p)}<h1 class="${p.name.length>26?'long-name':''}">${titleMarkup(p.name)}</h1><span class="explore" aria-hidden="true">Detail projektu <i class="plus"></i></span>`;
 $('.hero-open').setAttribute('aria-label','Detail projektu '+p.name);
 $('.current',container).textContent=formatNumber(slide+1);$('.rail i').style.width=(100*(slide+1)/data.projects.length)+'%';
 const strip=$('.thumbnails');
 $$('.hero-thumb',strip).forEach((el,k)=>el.setAttribute('aria-pressed',String(k===slide)));
 const active=strip.children[slide];
 if(active&&strip.clientWidth)strip.scrollLeft+=active.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-active.offsetWidth)/2;
}
function portfolio(){
 const cats=[...new Set(data.projects.map(p=>p.category).filter(Boolean))];
 if(!cats.includes(filter))filter='';
 $('#portfolio').innerHTML=`<div class="section-bar"><h2>${titleMarkup(data.titles.portfolio)}</h2>
 ${cats.length>1?`<div class="filters" role="group" aria-label="Filtrovat projekty">${['',...cats].map(c=>`<button type="button" data-filter="${esc(c)}">${esc(c||'Vše')}</button>`).join('')}</div>`:''}</div>
 <div class="project-grid" aria-live="polite"></div>`;
 gallery();
}
function gallery(){
 const projects=data.projects.map((p,i)=>({...p,i}));
 if(projects.length>1)projects.push(projects.shift());
 $$('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
 $('.project-grid').innerHTML=projects.filter(p=>!filter||p.category===filter).map(p=>`<button type="button" class="project" data-project="${p.i}" aria-label="${esc(p.name)} – detail projektu">
 <span class="project-img"><img src="${p.photo}" alt="${esc(p.alt||p.name)}" loading="lazy"></span>
 <span class="project-info"><strong>${esc(p.name)}</strong><span class="project-year">${esc(p.year)}</span></span>
 <span class="project-kind">${esc([p.type,p.place].filter(Boolean).join(' · '))}</span></button>`).join('');
}
function detail(i){
 const d=$('#project-detail'),n=data.projects.length;
 projectView=(i+n)%n;
 const p=data.projects[projectView];
 const last=d.querySelector(':focus')?.dataset.detailstep;
 d.innerHTML=`<div class="detail-frame"><img src="${p.photo}" alt="${esc(p.alt||p.name)}">${n>1?icButton('round detail-prev','Předchozí projekt','prev','data-detailstep="-1"')+icButton('round detail-next','Další projekt','next','data-detailstep="1"'):''}
 ${icButton('icon detail-close','Zavřít detail','close','autofocus')}</div>
 <div class="detail-body"><div><h2 id="detail-name">${titleMarkup(p.name)}</h2>${metadata(p)}</div><p>${esc(p.text)}</p></div>`;
 if(!d.open)d.showModal();
 if(last)$(`[data-detailstep="${last}"]`,d)?.focus({preventScroll:true});
 d.scrollTop=0;
}
function services(){
 const fixed=data.themes.services.style==='open';
 $('#services').innerHTML=`<h2>${titleMarkup(data.titles.services)}</h2><div class="service-list">${data.services.map(p=>`<details ${fixed?'open':''}><summary ${fixed?'tabindex="-1"':''}><strong>${esc(p.name)}</strong><span>${esc(p.price)}</span><i class="plus" aria-hidden="true"></i></summary><p>${esc(p.text)}</p></details>`).join('')}<p class="note">${esc(data.priceNote)}</p></div>`;
}
function contact(){
 const c=data.contact;
 const phone=c.phone.replace(/[^+\d]/g,'');
 const social=/^https?:\/\/[^/]/i.test(c.social)?`<a href="${esc(c.social)}" rel="noopener noreferrer" target="_blank">${esc(c.socialLabel||'Sociální síť')}</a>`:'';
 $('#contact').innerHTML=`<div class="contact-main"><div><h2>${titleMarkup(data.titles.contact)}</h2><p class="contact-intro">${esc(c.intro)}</p></div>
 <div class="contact-info">${c.mail?`<a class="contact-large" href="mailto:${esc(c.mail)}">${esc(c.mail)}</a>`:''}${c.phone?`<a class="contact-large" href="tel:${phone}">${esc(c.phone)}</a>`:''}
 <div class="address">${[c.address,c.hours].filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join('')}${social}</div></div></div>
 <div class="footer-end"><span>© ${new Date().getFullYear()} ${esc(data.brand)}</span><a href="#uvod">Zpět nahoru</a></div>`;
}
const dateCZ=new Intl.DateTimeFormat('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'});
const monthCZ=new Intl.DateTimeFormat('cs-CZ',{month:'long',year:'numeric',timeZone:'UTC'});
function dayIn(timeZone,now=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone}).format(now)
}
function validateEvent(e){
 try{
  return ['name','city','country','region','id','zone','start','end'].every(k=>typeof e[k]==='string'&&e[k].length>0)&&/^https:\/\//.test(e.url)&&Number.isFinite(e.lat)&&Math.abs(e.lat)<=90&&Number.isFinite(e.lng)&&Math.abs(e.lng)<=180&&[e.start,e.end].every(v=>new Date(v).toISOString().slice(0,10)===v)&&e.start<=e.end&&!!dayIn(e.zone)
 }catch{return false}
}
function activeFairs(){
 return fairs.filter(e=>e.end>=dayIn(e.zone)).sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name,'cs'))
}
function selectBox(key,label,choices,value){
 return `<span class="select-box"><select aria-label="${esc(label)}" data-control="${esc(key)}">${choices.map(([id,name])=>`<option value="${esc(id)}"${id===value?' selected':''}>${esc(name)}</option>`).join('')}</select></span>`
}
function showFairs(){
 const all=activeFairs();
 const regions=[...new Set(all.map(e=>e.region))].sort((a,b)=>a.localeCompare(b,'cs'));
 const months=[...new Set(all.flatMap(e=>[e.start.slice(0,7),e.end.slice(0,7)]))].sort();
 if(!regions.includes(region))region='';
 if(!months.includes(month))month='';
 $('#fairs').innerHTML=`<div class="section-bar"><h1>${titleMarkup(data.titles.fairs)}</h1><div class="fair-filters">${selectBox('region','Oblast',[['','Celý svět'],...regions.map(r=>[r,r])],region)}${selectBox('month','Měsíc',[['','Všechny měsíce'],...months.map(m=>[m,monthCZ.format(new Date(m+'-01'))])],month)}</div></div>
 <div class="fair-count" aria-live="polite"></div><div class="map-layout"><div class="map-root"></div><div class="fair-list" role="region" aria-label="Přehled veletrhů" tabindex="0"></div></div>`;
 fairResults();
}
function selectFair(id,fromMap){
 currentFair=id;
 const list=$('.fair-list');
 for(const row of $$('.fair-entry',list)){
  const selected=row.dataset.event===id;
  row.classList.toggle('selected',selected);
  $('button',row).setAttribute('aria-pressed',String(selected));
  if(selected&&fromMap&&list.scrollHeight>list.clientHeight)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top;
 }
 if(!fromMap){
  map?.select(id);
  const frame=$('.map-root').getBoundingClientRect();
  if(frame.bottom<innerHeight*.5||frame.top<0)$('.map-root').scrollIntoView({block:'center'});
 }
}
function fairResults(){
 const target=$('.map-root'); if(!target)return;
 const events=activeFairs().filter(e=>(!region||e.region===region)&&(!month||(e.start.slice(0,7)<=month&&e.end.slice(0,7)>=month)));
 $('.fair-count').textContent=`Probíhající a nadcházející veletrhy (${events.length})`;
 const eventMarkup=e=>`<article class="fair-entry" data-event="${esc(e.id)}"><button type="button" data-find="${esc(e.id)}" aria-pressed="false" title="Ukázat na mapě"><span class="when">${e.start<=dayIn(e.zone)?'Právě probíhá · ':''}${dateCZ.formatRange(new Date(e.start),new Date(e.end))}</span><strong>${esc(e.name)}</strong><span>${esc(e.city)}, ${esc(e.country)}</span></button><a class="fair-link" href="${esc(e.url)}" rel="noopener noreferrer" target="_blank">Web veletrhu</a></article>`;
 const list=$('.fair-list');list.innerHTML=events.length?events.map(eventMarkup).join(''):(month||region?'<p>Pro tento výběr jsme nenašli žádný veletrh.</p><button class="clear-link" type="button" data-clear>Vymazat filtry</button>':'<p>Další potvrzené termíny zatím nejsou k dispozici.</p>');
 list.scrollTop=0;
 map?.destroy();map=window.createFairMap(target,events,id=>selectFair(id,true));currentFair='';
}
async function loadEvents(){
 if(!/^https?:$/.test(location.protocol))return;
 try{
  const r=await fetch(new URL('fairs.json',document.baseURI),{cache:'no-cache',signal:AbortSignal.timeout(8000)});
  if(!r.ok)return;
  const v=await r.json();
  if(!Array.isArray(v)||!v.length||!v.every(validateEvent)||new Set(v.map(e=>e.id)).size!==v.length)return;
  if(JSON.stringify(fairs)!==JSON.stringify(v)){fairs=v;if(isFair())showFairs()}
 }catch{/* The embedded calendar remains usable when the server is offline. */}
}
function isFair(){return location.hash==='#veletrhy'}
function scrollToPart(id){
 const el=$('#'+id);if(!el)return;
 const offset=el.getBoundingClientRect().top+window.scrollY-$('#menu').getBoundingClientRect().height;
 window.scrollTo({top:Math.max(0,offset),behavior:'instant'});
}
function route(scroll=true){
 toggleMenu(false);
 const show=isFair();
 $('#home').hidden=show;$('#fairs').hidden=!show;
 if(show){showFairs()}else{map?.destroy();map=null;$('#fairs').replaceChildren()}
 if(scroll){
  const section=({'#portfolio':'portfolio','#kontakt':'contact','#cenik':'services'})[location.hash];
  if(section)scrollToPart(section);else window.scrollTo({top:0,behavior:'instant'});
 }
 activateNav();
 if(typeof window.editorRoute==='function')window.editorRoute();
}
function render(){
 document.title=[data.brand,data.tagline].filter(Boolean).join(' — ');
 $('meta[name="description"]').content=data.tagline;
 page.innerHTML=`<header id="menu" class="navbar themed"></header><main id="home"><section id="hero" class="hero themed" aria-label="Projekty" aria-roledescription="Prezentace"></section><section id="portfolio" class="block themed"></section><section id="services" class="block themed"></section></main>
 <main hidden id="fairs" class="block themed"></main><footer id="contact" class="block themed"></footer><dialog class="themed" id="project-detail" aria-labelledby="detail-name"></dialog>`;
 header();hero();portfolio();services();contact();themes();route(true);
}
page.addEventListener('click',e=>{
 const target=e.target.closest('a,button,dialog');
 if(!target)return;
 const a=target.dataset;
 if(target.matches('a[href^="#"]')){
  toggleMenu(false);
  if(location.hash===target.hash){e.preventDefault();route()}
 }else if(target.matches('.menu-toggle'))toggleMenu(!$('#primary').classList.contains('open'));
 else if(target.matches('.edit-toggle'))window.toggleEditor?.();
 else if('slide' in a&&Date.now()>ignoreUntil)showSlide(Number(a.slide));
 else if('step' in a)showSlide(slide+Number(a.step));
 else if('detailstep' in a)detail(projectView+Number(a.detailstep));
 else if(target.matches('.hero-open')&&Date.now()>ignoreUntil)detail(slide);
 else if('project' in a)detail(Number(a.project));
 else if('filter' in a){filter=a.filter;gallery()}
 else if(target.matches('.detail-close'))$('#project-detail').close();
 else if(target===e.target&&target.matches('dialog')){const r=target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)target.close()}
 else if('find' in a)selectFair(a.find,false);
 else if('clear' in a){region=month='';showFairs()}
});
page.addEventListener('change',e=>{
 if(e.target.matches('[data-control=region]')){region=e.target.value;fairResults()}
 if(e.target.matches('[data-control=month]')){month=e.target.value;fairResults()}
});
page.addEventListener('touchstart',e=>{
 if(!e.target.closest('.thumbnails')&&e.target.closest('.hero,.detail-frame')&&e.touches.length===1){touchX=e.touches[0].clientX;touchY=e.touches[0].clientY}else touchX=null;
},{passive:true});
page.addEventListener('touchend',e=>{
 if(touchX===null)return;
 const x=e.changedTouches[0].clientX-touchX,y=e.changedTouches[0].clientY-touchY;touchX=null;
 if(Math.abs(x)>50&&Math.abs(x)>Math.abs(y)*1.5){ignoreUntil=Date.now()+450;const dir=x<0?1:-1;$('#project-detail').open?detail(projectView+dir):showSlide(slide+dir)}
},{passive:true});
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable],#settings,.df-map'))return;
 if(e.key==='Escape'&&$('#primary')?.classList.contains('open')){toggleMenu(false);$('.menu-toggle').focus();return}
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 const step=e.key==='ArrowLeft'?-1:1;
 if($('#project-detail')?.open)detail(projectView+step);
 else if(!isFair()&&$('#hero').getBoundingClientRect().bottom>innerHeight*.3)showSlide(slide+step);
});
document.addEventListener('click',e=>{if(!e.composedPath().includes($('#menu'))&&$('#primary')?.classList.contains('open'))toggleMenu(false)});
window.addEventListener('hashchange',()=>route());
window.addEventListener('scroll',()=>{if($('#menu'))activateNav()},{passive:true});
let lastDayCheck=Date.now();
setInterval(()=>{
 if(isFair()&&document.visibilityState==='visible'&&Date.now()-lastDayCheck>3_600_000){lastDayCheck=Date.now();showFairs();loadEvents()}
},60000);
if(!editorEnabled){render();loadEvents()}
