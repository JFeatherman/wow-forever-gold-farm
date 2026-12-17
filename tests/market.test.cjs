const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),m=require('../market.js');
const real=JSON.parse(fs.readFileSync('prices.json')),hist=JSON.parse(fs.readFileSync('market-history.json'));
const now=Date.parse(real.items[0].updatedAt)+1000, historyNow=Math.max(now,Date.now());
const observation=(day,values)=>({date:day,updatedAt:day+'T00:00:00Z',values,provenance:'git:test'});
test('real source validates, snapshot has required new optional subset and no aggregate history',()=>{const p=m.snapshot(real,now);assert.equal(p.stale,false);for(const r of m.recipes)assert.ok(Object.hasOwn(p.values,r.output));assert.ok(!JSON.stringify(hist).includes('historical'));});
test('history uses UTC source days, rejects bad/duplicate/negative/nonfinite/future/wrong-scope observations',()=>{
 assert.ok(m.history(hist,historyNow).length>=1);const a=observation('2026-12-01',{'12360':0});
 for(const row of [{...a,date:'2026-12-02'},{...a,updatedAt:new Date(now+86400000).toISOString()},{...a,values:{12360:-1}},{...a,values:{12360:Infinity}},{...a,provenance:''}])assert.throws(()=>m.history({...hist,observations:[row]},now));
 assert.throws(()=>m.history({...hist,observations:[a,a]},now));assert.throws(()=>m.snapshot({...real,source:'realm'},now));
 const bad=structuredClone(real);bad.items.push(bad.items[0]);assert.throws(()=>m.snapshot(bad,now));
});
test('coverage requires 3 dates for EACH weekday, not aggregate samples; complete basket only',()=>{
 const p=m.products[0],rows=[];for(let i=1;i<=21;i++)rows.push(observation('2026-11-'+String(i).padStart(2,'0'),{12359:10000,12363:20000,12360:50000}));
 let c=m.compare(rows.slice(1),p,5);assert.equal(c.buy.adequate,false);assert.equal(c.sell.adequate,false);
 c=m.compare(rows,p,5);assert.equal(c.buy.adequate,true);assert.equal(c.buy.weekdays.length,7);assert.equal(c.sell.weekdays.length,7);assert.equal(c.buy.observed.length,21);assert.equal(c.sell.observed[0].value,4.75);
 delete rows[0].values[12363];c=m.compare(rows,p,5);assert.equal(c.buy.adequate,false);assert.equal(c.sell.adequate,true);assert.equal(c.buy.samples,20);
});
test('observed min basket and max net output dates include ties',()=>{
 const rows=[observation('2026-12-01',{14256:500,14342:100000}),observation('2026-12-02',{14256:10000,14342:200000}),observation('2026-12-03',{14256:500,14342:200000})];
 const c=m.compare(rows,m.products[2],5);assert.deepEqual(c.buy.observed.map(x=>x.date),['2026-12-01','2026-12-03']);assert.equal(c.sell.observed[0].value,19);assert.equal(c.buy.weekdays.length,0);
});
test('source verified direct reagent recipes, fees and theoretical per-cooldown ranking',()=>{
 assert.equal(m.recipes.length,12);assert.match(m.recipes.find(r=>r.id===11479).recipe,/9304.*Pestlezugg/);assert.match(m.recipes.find(r=>r.id===11480).recipe,/9305.*BOP.*voorraad/);const p={stale:false,values:{12359:10000,12363:20000,12360:100000,3575:10000,3577:20000}};
 const rows=m.rank(p,[17187,11479],5),a=rows.find(r=>r.id===17187),iron=rows.find(r=>r.id===11479);
 assert.equal(a.profit,6.5);assert.equal(a.daily,6.5*24/47);assert.ok(Math.abs(iron.profit-.9)<1e-10);assert.equal(rows[0].id,11479);
 assert.equal(m.recipes.find(r=>r.id===1317279).hours,47);assert.equal(m.recipes.find(r=>r.id===17560).inputs[0][0],7078);
 assert.ok(m.rank(p,[],5).every(r=>!r.known));assert.throws(()=>m.rank(p,[],101));
});
test('missing, stale and all negative never supply a profitable eligible winner',()=>{
 const p={stale:false,values:{3575:20000,3577:10000}};
 assert.equal(m.rank(p,[11479],5).find(r=>r.id===11479).profit,-1.05);
 assert.ok(!m.rank(p,[11479],5).some(r=>r.known&&r.profit>0));assert.ok(m.rank({...p,stale:true},[11479],5).every(r=>r.profit===null));
 assert.equal(m.rank({values:{3577:1},stale:false},[11479],5).find(r=>r.id===11479).profit,null);
});
test('all material tables omit reserve column, keep unit editors and total quantities',()=>{
 for(const file of ['index.html','tailoring.html','blacksmithing.html']){const html=fs.readFileSync(file,'utf8');assert.doesNotMatch(html,/<th>Reserve \/ alt<\/th>|data-reserve=/);assert.match(html,/<th>Nodig \/ alt incl\. reserve<\/th>/);assert.match(html,/Gold \/ item/);}
 const shell=fs.readFileSync('guide-shell.js','utf8');assert.match(shell,/renderPreparation\(\)/);assert.match(shell,/prepare-tailoring/);assert.match(shell,/e.source===f.contentWindow/);
 for(const file of ['tailoring.html','blacksmithing.html']){const html=fs.readFileSync(file,'utf8');assert.match(html,/class="selected-route"/);assert.match(html,/embed-guide.js/);}
});

test('Alliance scope guard rejects regional and Horde prices and histories',()=>{for(const source of [real.source.replace('realm/normal-alliance','region'),real.source.replace('normal-alliance','normal-horde')]){assert.throws(()=>m.snapshot({...real,source},now));assert.throws(()=>m.history({...hist,source},now));}assert.ok(m.history(hist,historyNow).length>=1);for(const product of m.products){const result=m.compare(m.history(hist,historyNow),product,5);assert.equal(result.buy.adequate,result.buy.counts.every(n=>n>=3));assert.equal(result.sell.adequate,result.sell.counts.every(n=>n>=3));}});
test('legacy history and snapshots are rejected, invalid listings never use marketValue',()=>{
 const legacy=require('../docs/data/market-history-alliance-marketValue-archive.json');
 assert.throws(()=>m.history(legacy,historyNow));
 assert.throws(()=>m.history({...hist,priceField:'marketValue'},historyNow));
 assert.throws(()=>m.snapshot({...real,priceField:undefined},now));
 for(const minBuyout of [0,null,undefined,-1,Infinity,'10']){
  for(const itemId of [12359,12360]){
   const data=structuredClone(real);
   Object.assign(data.items.find(i=>i.itemId===itemId),{minBuyout,marketValue:99999});
   const feed=m.snapshot(data,now);
   assert.equal(m.rank(feed,[17187],5).find(r=>r.id===17187).profit,null);
  }
 }
});
