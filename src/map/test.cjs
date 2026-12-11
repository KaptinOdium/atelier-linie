const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.style = {};
    this.attributes = {};
    this.handlers = {};
    this.classList = {
      toggle: (c,b) => {if(b)this.classList.add(c); else this.classList.remove(c)},
      add: c=> { if (!this.className?.split(' ').includes(c)) this.className = (this.className || '') + ' ' + c },
      remove: c => { this.className = (this.className || '').split(' ').filter(s=>s!==c).join(' ') }
    };
    this.clientWidth = 820;
    this.clientHeight = 435;
    this.offsetWidth = 256;
    this.offsetHeight = 149;
  }
  append(...elements){ this.children.push(...elements); elements.forEach(item=>item.parent=this); }
  replaceChildren(...elements){ this.children=[]; this.append(...elements); }
  remove(){ this.parent.children=this.parent.children.filter(child=>this!==child); }
  setPointerCapture(){}
  focus(){}
  contains(node){ return this===node || this.children.some(el=>el.contains(node)); }
  getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0,top:0};}
  querySelector(tag){ assert.equal(tag,'path'); return this.path ||= new Element('path'); }
  setAttribute(k,v){this.attributes[k]=v}
  addEventListener(k,f){ this.handlers[k]=f; }
  dispatch(type, event){ this.handlers[type]({detail:1, target:this, type, preventDefault(){}, stopPropagation(){}, ...event}); }
  click(){this.dispatch('click',{});}
  findByClass(name){ if (this.className?.split(' ').includes(name)) return this; for (const c of this.children){ const found=c.findByClass(name); if(found)return found; } }
}
let resize;
const context = {window:{}, document:{createElement: tag=>new Element(tag)},ResizeObserver:class{constructor(f){resize=f} observe(){} disconnect(){}}, Intl};
vm.runInNewContext(fs.readFileSync(__dirname+'/map.js','utf8'),context);
const root = new Element('div');
const selected=[];
const data = [[50,14,'Praha'],[50,14,'Praha'],[48.85,2.35,'Paříž'],[31.2,121.5,'Šanghaj'],[40.71,-74,'New York']].map(([lat,lng,city],index)=>({lat,lng,city, id:index, start:'2027-02-23',end:'2027-02-25',country:'Země',name:'Veletrh '+index,url:'https://www.example.org'}));
const map = context.window.createFairMap(root,data,id=>selected.push(id));
const find=name=>root.findByClass('df-'+name);
assert.equal(find('pins').children.length,3);
assert.equal(find('group').children[0].textContent,3);
assert.match(find('plane').innerHTML,/M.+Z/);
assert(!find('plane').innerHTML.includes('NaN'));
const panel = find('pop');
find('group').click();
assert.equal(find('list').children.length,3);
find('local').click();
assert.equal(find('pins').children.length,4);
find('group').click();
assert.equal(find('list').children.length,2);
find('list').children[0].click();
assert.deepEqual(selected,[0]);
assert.equal(find('official').href,data[0].url);
assert.equal(find('heading').textContent,'Veletrh 0');
assert.equal(find('active').attributes['aria-expanded'],'true');
assert.equal(panel.hidden,false);
find('close').click();
assert.equal(panel.hidden,true);
map.select(4);
assert.equal(find('heading').textContent,'Veletrh 4');
assert.equal(find('active').hidden,false);
assert.deepEqual(selected,[0]);
const wrap = find('map');
wrap.dispatch('keydown',{key:'Home'});
assert.equal(find('pins').children.length,3);
assert.equal(panel.hidden,true);
wrap.dispatch('keydown',{key:'+'});
wrap.dispatch('keydown',{key:'ArrowDown'});
const plane = find('plane');
const transform = plane.path.attributes.transform;
plane.dispatch('pointerdown',{pointerId:3,button:0,clientX:40,clientY:50});
plane.dispatch('pointermove',{pointerId:3,clientX:300,clientY:180});
plane.dispatch('pointerup',{pointerId:3,clientX:300,clientY:180});
assert.notEqual(plane.path.attributes.transform,transform);
wrap.dispatch('keydown',{key:'Home'});
wrap.clientWidth=340;wrap.clientHeight=320;resize();
map.select(3);
assert.equal(find('heading').textContent,'Veletrh 3');
assert(Number.parseFloat(panel.style.left)+256<=340);
wrap.dispatch('keydown',{key:'Escape'});
assert.equal(panel.hidden,true);
map.destroy(); assert.equal(root.children.length,0);
const empty = context.window.createFairMap(root,[],()=>{throw new Error('Unexpected callback')});
assert.equal(find('pins').children.length,0);
empty.destroy();
console.log('All tests passed: duplicate and nearby points, marker clicks, details, zoom, pan, reset, keyboard, mobile layout, empty data, teardown.');
