const {test}=require('node:test'),a=require('node:assert/strict'),c=require('../cooking.js'),m=require('../market.js');
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-10,`${x} != ${y}`);
test('rank 0/5, AH fee, expected extra output never guaranteed',()=>{
 let r=c.calculate(.01,.03,.016,100,0,5);near(r.expected,.0025);a.equal(r.expectedOutput,100);a.equal(r.noProcOutput,100);
 r=c.calculate(.01,.03,.016,100,5,5);near(r.expected,.01675);a.equal(r.expectedOutput,150);a.equal(r.noProcOutput,100);near(r.noProc,.0025);near(r.budget,2.6);
 const egg=c.calculate(.014,.015,.004,100,5,0);near(egg.expected,.0045);near(egg.noProc,-.003);near(egg.threshold,.0185);
});
test('threshold after spice/fee, zero, negatives and batch linearity',()=>{
 const r=c.calculate(.5,1,.1,1,5,5),b=c.calculate(.5,1,.1,100,5,5);near(c.calculate(r.threshold,1,.1,1,5,5).expected,0);near(b.expectedBatch,r.expected*100);near(b.budget,r.budget*100);near(b.noProcBatch,r.noProc*100);
 a.equal(c.calculate(0,0,0,1,0,0).expected,0);a.ok(c.calculate(0,0,.004,1,5,0).expected<0);a.ok(c.calculate(0,0,.004,1,5,0).threshold<0);
 for(const args of [[0,0,0,0,0,0],[0,0,0,1,6,0],[0,0,0,1,0,101],[0,0,-1,1,0,0]])a.throws(()=>c.calculate(...args));
});
test('unknown/stale automatic values never turn into zero; manual offline and reset',()=>{
 const feed={stale:false,values:{13754:123}};a.equal(c.resolve('',13754,feed),.0123);a.equal(c.resolve('',13927,feed),null);a.equal(c.resolve('',13754,{...feed,stale:true}),null);a.equal(c.resolve(0,13754,null),0);a.equal(c.resolve(.02,13927,null),.02);
 a.equal(c.calculate(null,.015,.004,100,0,0).expected,null);a.equal(c.calculate(0,null,.016,100,0,5).expected,null);a.equal(c.resolve(c.defaults().fishRaw,13754,null),null);
 const r=c.calculate(c.resolve(.01,13754,null),c.resolve(.03,13927,null),.016,100,5,5);a.ok(r.expected>0);
});
test('independent settings persist valid zero, safely restore corrupt fields and defaults',()=>{
 const s={...c.defaults(),batch:42,rank:5,fishRaw:0,fishSale:.03,eggSpice:0};a.deepEqual(c.settings(JSON.parse(JSON.stringify(s))),s);a.deepEqual(c.settings(null),c.defaults());a.deepEqual(c.settings({batch:0,rank:6,fee:101,fishRaw:-1,eggSpice:null}),c.defaults());a.equal(c.settings({batch:1.5}).batch,100);a.notEqual(c.KEY,'forever-known-transmutes');
});
test('tiny signed margins remain visible',()=>{a.match(c.money(.0001),/0,0001/);a.match(c.money(-.0001),/-0,0001/);a.notEqual(c.money(.000001),c.money(0));a.match(c.money(-.000001),/-/);a.equal(c.money(null),'Onbekend');});
test('real optional cooking subset, source and timestamps validate',()=>{const data=require('../prices.json'),feed=m.snapshot(data,Date.parse(data.items[0].updatedAt)+1000);a.equal(data.subsetVersion,9);for(const id of [13754,13927,3685,3665])a.ok(data.requestedItemIds.includes(id));a.equal(c.resolve('',999999,feed),null);});
function dom(storage=new Map(),online=null,hash=''){
 const vm=require('node:vm'),fs=require('node:fs'),elements=new Map(),handlers={};let focused=null,selected=null;
 const element=id=>({id,value:'',dataset:{},listeners:{},attributes:{},hidden:false,innerHTML:'',textContent:'',addEventListener(t,fn){this.listeners[t]=fn;},setAttribute(k,v){this.attributes[k]=String(v);},focus(){focused=this;}});
 const root=element('cooking-content');elements.set(root.id,root);
 root.querySelectorAll=()=>['batch','rank','fee','fishRaw','fishSale','eggRaw','fishSpice','eggSpice'].map(k=>{const el=element('cooking-'+k);el.dataset.cooking=k;elements.set(el.id,el);return el;});
 const document={getElementById(id){if(!elements.has(id))elements.set(id,element(id));return elements.get(id);},get activeElement(){return focused;}};
 const location={hash};
 const context=vm.createContext({document,location,history:{replaceState(a,b,value){location.hash=value;}},selectSiteTab(i){selected=i;},addEventListener(k,fn){handlers[k]=fn;},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},fetch:async()=>{if(!online)throw Error('offline');return {ok:true,json:async()=>online};},ForeverMarket:m,Date});
 context.window=context;
 vm.runInContext(fs.readFileSync('cooking.js','utf8'),context);
 return {elements,storage,document,location,get selected(){return selected;},set(k,v){const el=elements.get('cooking-'+k);el.value=String(v);el.listeners.input();},mode(name){elements.get('cooking-'+name).onclick();},hash(value){location.hash=value;handlers.hashchange();},reset(){elements.get('cooking-reset').onclick();}};
}
test('actual handlers: stable focused price editor, persistence, invalid blocking, offline reset',async()=>{
 const app=dom();await new Promise(r=>setImmediate(r));const editor=app.elements.get('cooking-fishRaw');editor.focus();
 app.set('fishRaw',.01);app.set('fishSale',.03);app.set('eggRaw',.014);app.set('batch',200);app.set('rank',5);
 a.equal(app.document.activeElement,editor);a.equal(app.elements.get(editor.id),editor);a.match(app.elements.get('cooking-fish-results').innerHTML,/300/);a.match(app.elements.get('cooking-egg-results').innerHTML,/zonder procs verlies/i);
 const loaded=dom(app.storage);a.equal(loaded.elements.get('cooking-rank').value,5);a.equal(loaded.elements.get('cooking-batch').value,200);
 app.set('fishSale',0);a.equal(JSON.parse(app.storage.get(c.KEY)).fishSale,0);a.match(app.elements.get('cooking-fish-results').innerHTML,/Verlies/);
 app.set('batch',0);a.match(app.elements.get('cooking-fish-results').innerHTML,/geblokkeerd/);a.equal(JSON.parse(app.storage.get(c.KEY)).batch,200);
 app.reset();a.equal(app.elements.get('cooking-fishRaw').value,'');a.equal(app.elements.get('cooking-fishSpice').value,.016);a.equal(app.elements.get('cooking-eggSpice').value,.004);a.match(app.elements.get('cooking-fish-results').innerHTML,/Onbekend/);a.equal(app.storage.has(c.KEY),false);a.equal(app.elements.get(editor.id),editor);
 a.equal(dom(new Map([[c.KEY,'{corrupt']])).elements.get('cooking-rank').value,0);
});
test('actual same-origin source handler fills current values without replacing controls',async()=>{
 const app=dom(new Map(),require('../prices.json')),editor=app.elements.get('cooking-fishRaw');editor.focus();await new Promise(r=>setImmediate(r));a.match(app.elements.get('cooking-status').textContent,/EU Normal/);a.match(app.elements.get('cooking-timestamps').textContent,/brontijd/);a.equal(app.document.activeElement,editor);a.doesNotMatch(app.elements.get('cooking-fish-prices').textContent,/Onbekend/);
});
test('approved two-flow view preserves selection and routes legacy/new share hashes',()=>{
 const app=dom();a.equal(app.elements.get('cooking-egg-flow').hidden,false);a.equal(app.elements.get('cooking-fish-flow').hidden,true);
 a.match(app.elements.get('cooking-content').innerHTML,/Buy → Craft → Vendor/);a.match(app.elements.get('cooking-content').innerHTML,/Buy → Craft → Post/);
 app.mode('post');a.equal(app.location.hash,'#crafting-flips-post');a.equal(app.elements.get('cooking-egg-flow').hidden,true);a.equal(app.elements.get('cooking-fish-flow').hidden,false);
 const restored=dom(app.storage);a.equal(restored.elements.get('cooking-fish-flow').hidden,false);
 app.hash('#cooking');a.equal(app.selected,3);app.hash('#crafting-flips-vendor');a.equal(app.elements.get('cooking-egg-flow').hidden,false);a.equal(app.elements.get('cooking-vendor').attributes['aria-pressed'],'true');
});
test('three stages reconcile vendor cost/output/profit and normalize coin boundaries',()=>{
 const app=dom();app.set('batch',100);app.set('rank',5);app.set('eggRaw',.014);
 const html=app.elements.get('cooking-egg-results').innerHTML;
 a.equal((html.match(/data-stage=/g)||[]).length,3);a.equal((html.match(/class="cooking-outcome"/g)||[]).length,1);
 a.match(html,/100 × Raptor Egg/);a.match(html,/100 × Hot Spices/);a.match(html,/150 × Curiously Tasty Omelet/);
 a.match(html,/1g 80s/);a.match(html,/2g 25s/);a.match(html,/45s/);a.doesNotMatch(html,/100c/);
 a.match(app.elements.get('cooking-egg-advanced').textContent,/Zonder proc/);app.set('fee',100);a.match(app.elements.get('cooking-egg-results').innerHTML,/45s/);
 app.set('eggRaw',.1);a.match(app.elements.get('cooking-egg-results').innerHTML,/−/);
});
