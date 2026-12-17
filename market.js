/* Copper in source data; all displayed calculations use gold. No aggregate historical values. */
const ForeverMarket=(()=>{
 const SOURCE='https://public-data.tradeskillmaster.com/forever/eu/realm/normal-alliance/items.csv',DAY=86400000;
 const products=[{name:'Arcanite Bar',inputs:[[12359,1],[12363,1]],output:12360},{name:'Refined Deeprock Salt',inputs:[[8150,1]],output:15409},{name:'Mooncloth',inputs:[[14256,2]],output:14342}];
 const recipes=[
 [17187,'Arcanite',275,12360,[[12359,1],[12363,1]],47,'12958 · Pestlezugg'],
 [1317279,'Legionite',275,251290,[[251291,1],[248819,1]],47,'284871 · zone drop Mount Hyjal; toegang niet gegarandeerd op level 35'],
 [17559,'Air to Fire',275,7078,[[7082,1]],23,'13482'],[17560,'Fire to Earth',275,7076,[[7078,1]],23,'13483 · Plugger Spazzring, Blackrock Depths'],
 [17561,'Earth to Water',275,7080,[[7076,1]],23,'13484 · Meilosh, Felwood'],[17562,'Water to Air',275,7082,[[7080,1]],23,'13485 · Magnus Frostwake, Western Plaguelands'],
 [17563,'Undeath to Water',275,7080,[[12808,1]],23,'13486 · drop'],[17564,'Water to Undeath',275,12808,[[7080,1]],23,'13487 · drop'],
 [17565,'Life to Earth',275,7076,[[12803,1]],23,'13488 · drop'],[17566,'Earth to Life',275,12803,[[7076,1]],23,'13489 · drop'],
 [11479,'Iron to Gold',225,3577,[[3575,1]],1,'9304 · Alchemist Pestlezugg, Tanaris'],[11480,'Mithril to Truesilver',225,6037,[[3860,1]],1,'9305 · Alchemist Pestlezugg, Tanaris · BOP, beperkte voorraad']
 ].map(([id,name,skill,output,inputs,hours,recipe])=>({id,name,skill,output,inputs,hours,recipe}));
 const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
 function timestamp(s,now){if(typeof s!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(s)||!Number.isFinite(Date.parse(s))||Date.parse(s)>now+300000)throw Error('Ongeldige brontijd');if(new Date(s.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==s.slice(0,10))throw Error('Ongeldige kalenderdatum');return new Date(s).toISOString();}
 function snapshot(data,now=Date.now()){
  if(data?.source!==SOURCE||data.priceField!=='minBuyout'||!Array.isArray(data.items))throw Error('Ongeldige prijsbron');
  const values={},times=new Set();for(const i of data.items){if(Object.hasOwn(values,i.itemId))throw Error('Dubbele/ongeldige prijs');values[i.itemId]=valid(i.minBuyout)?i.minBuyout:null;times.add(timestamp(i.updatedAt,now));}
  if(times.size!==1)throw Error('Inconsistente brontijden');const updatedAt=[...times][0];return {values,updatedAt,fetchedAt:data.fetchedAt,stale:now-Date.parse(updatedAt)>2*DAY};
 }
 function history(data,now=Date.now()){
  if(data?.source!==SOURCE||data.priceField!=='minBuyout'||data.schemaVersion!==2||!Array.isArray(data.observations)||data.observations.length>90)throw Error('Ongeldige historie');
  const dates=new Set(),stamps=new Set();return data.observations.map(r=>{
   const time=timestamp(r.updatedAt,now),date=time.slice(0,10);
   if(r.date!==date||dates.has(date)||stamps.has(time)||!r.provenance||!r.values||!Object.keys(r.values).length||Object.entries(r.values).some(([k,v])=>!products.some(p=>p.output===+k||p.inputs.some(([id])=>id===+k))||!valid(v)))throw Error('Ongeldige/dubbele waarneming');
   dates.add(date);stamps.add(time);return {...r,updatedAt:time};
  }).filter(r=>now-Date.parse(r.updatedAt)<=90*DAY).sort((a,b)=>a.date.localeCompare(b.date));
 }
 function basket(values,inputs){let sum=0;for(const [id,n] of inputs){if(!valid(values[id]))return null;sum+=values[id]*n/10000;}return sum;}
 function compare(rows,product,fee){
  function side(sale){const points=rows.flatMap(r=>{const value=sale?(valid(r.values[product.output])?r.values[product.output]/10000*(1-fee/100):null):basket(r.values,product.inputs);return value===null?[]:[{date:r.date,value,weekday:new Date(r.updatedAt).getUTCDay()}];});
   const groups=Array.from({length:7},(_,i)=>points.filter(p=>p.weekday===i)),counts=groups.map(g=>g.length),adequate=counts.every(n=>n>=3),means=groups.map(g=>g.length?g.reduce((s,p)=>s+p.value,0)/g.length:null);
   const extreme=a=>sale?Math.max(...a):Math.min(...a),best=points.length?extreme(points.map(p=>p.value)):null;
   const bestMean=adequate?extreme(means):null,tie=(a,b)=>Math.abs(a-b)<1e-9;
   return {counts,adequate,samples:points.length,weekdays:adequate?means.flatMap((v,i)=>tie(v,bestMean)?[i]:[]):[],observed:points.filter(p=>tie(p.value,best))};
  }return {buy:side(false),sell:side(true)};
 }
 function rank(prices,known,fee){if(!Number.isFinite(fee)||fee<0||fee>100)throw Error('Ongeldige fee');return recipes.map(r=>{
  const cost=basket(prices.values,r.inputs),sale=prices.values[r.output];const profit=cost===null||!valid(sale)||prices.stale?null:sale/10000*(1-fee/100)-cost;
  return {...r,known:known.includes(r.id),profit,daily:profit===null?null:profit*24/r.hours};
 }).sort((a,b)=>Number(b.known)-Number(a.known)||(b.daily??-Infinity)-(a.daily??-Infinity)||a.id-b.id);}
 return {SOURCE,products,recipes,snapshot,history,basket,compare,rank};
})();
if(typeof module!=='undefined')module.exports=ForeverMarket;
if(typeof document!=='undefined') (async()=>{
 const root=document.getElementById('market-content');if(!root)return;
 root.innerHTML='<p>Voorlopige historische EU Normal – Alliance vergelijking op basis van TSM minBuyout (inkoop en verkoop); geen verkoopgarantie.</p><label>AH-kosten (%) <input id="market-fee" type="number" min="0" max="100" step="any" value="5" style="width:90px"></label><p id="market-status"></p><div class="scroll"><table><thead><tr><th>Product</th><th>Beste inkoopdag · volledige inputmand</th><th>Beste verkoopdag · netto</th></tr></thead><tbody id="weekday-rows"></tbody></table></div><details><summary>Historie, dekking en bron</summary><p id="history-detail"></p><p>UTC-daggroepering op de werkelijke TSM updatedAt; laatste 90 dagen, maximaal één waarneming per datum. Weekdagen vergelijken gemiddelde waarden pas bij minstens 3 verschillende datums voor ELKE weekdag, afzonderlijk per inputmand en output. Gelijke beste waarden worden samen getoond. Trends kunnen de vergelijking vertekenen. Geen teruggevulde dagen of als dagreeks gebruikte aggregate historical-waarde.</p></details><h3>Transmutes vergelijken</h3><p>Vink uitsluitend geleerde recepten aan. Alle transmutes vereisen <a href="https://www.wowhead.com/forever/item=9149">Philosopher\'s Stone</a> in je tas; wordt niet verbruikt.</p><p id="flip-best" role="status"></p><div class="scroll"><table><thead><tr><th>Geleerd</th><th>Recept / vereisten</th><th>Timer</th><th>Netto / craft</th><th>Theoretisch / 24 uur</th></tr></thead><tbody id="flip-rows"></tbody></table></div><p>Per-cooldownvergelijking, geen optelsom van concurrerende timers. 24 uur = winst × 24 / cooldownuren; bij korte timers is dit een hoogfrequente theorie die continu craften en verkopen veronderstelt. Alleen de 1-uurs lesser timers zijn volgens de <a href="https://www.wow-professions.com/forever/alchemy-leveling-guide">Alchemy-gids</a> onafhankelijk; overige timers niet in de client gevalideerd. Deposits en relistverliezen onbekend en uitgesloten. Deze vergelijking verandert de maandplanning niet.</p><p><a href="https://tradeskillmaster.com">Pricing data from TradeSkillMaster</a> · EU Normal – Alliance, niet realtime; laagste koopprijs, geen gegarandeerde verkoopprijs. Geen positieve minBuyout betekent onbekend.</p>';
 const $=id=>document.getElementById(id),days=['zo','ma','di','wo','do','vr','za'],money=v=>v===null?'Onbekend':v.toLocaleString('nl-NL',{maximumFractionDigits:2})+' gold';
 let known=[],prices=null,rows=[],historyError='',sourceError='';try{known=JSON.parse(localStorage.getItem('forever-known-transmutes')||'[]').filter(x=>ForeverMarket.recipes.some(r=>r.id===x));}catch{}
 function render(){const fee=Number($('market-fee').value);if($('market-fee').value===''||!Number.isFinite(fee)||fee<0||fee>100){$('market-status').textContent='Vul AH-kosten van 0–100% in.';return;}
  $('market-status').textContent=prices?'TSM minBuyout · TSM-brontijd: '+prices.updatedAt+' · opgehaald/verwerkt: '+prices.fetchedAt+(prices.stale?' · Verouderd (>48 uur); geen flipwinnaar.':''):'Prijsdata niet beschikbaar. '+sourceError;
  function cell(side,sale){const observed=side.observed;return (side.adequate?side.weekdays.map(i=>days[i]).join(' / '):'Onvoldoende historie')+'<br><small>'+side.samples+' datums · zo–za: '+side.counts.join('/')+'</small><br><small>'+(observed.length?(sale?'Hoogste netto output: ':'Laagste inputmand: ')+observed.map(p=>p.date+' ('+money(p.value)+')').join(', '):'Geen complete waarneming')+'</small>';}
  $('weekday-rows').innerHTML=ForeverMarket.products.map(p=>{const c=ForeverMarket.compare(rows,p,fee);return '<tr><td>'+p.name+'</td><td>'+cell(c.buy,false)+'</td><td>'+cell(c.sell,true)+'</td></tr>';}).join('');
  $('history-detail').textContent=historyError||('Venster: '+(rows.length?rows[0].date+' t/m '+rows.at(-1).date:'geen datums')+' · '+rows.length+' echte datums. Laatste brontijd: '+(rows.at(-1)?.updatedAt||'onbekend')+(rows.length&&Date.now()-Date.parse(rows.at(-1).updatedAt)>2*86400000?' · historie verouderd.':'')+' Provenance per waarneming in market-history.json.');
  const ranking=ForeverMarket.rank(prices||{values:{},stale:true},known,fee),eligible=ranking.filter(r=>r.known&&r.profit!==null&&r.profit>0),best=eligible.length?eligible.filter(r=>Math.abs(r.daily-eligible[0].daily)<1e-9):[];
  $('flip-best').textContent=!known.length?'Selecteer je geleerde recepten om de beste verkrijgbare flip te vergelijken.':!prices||prices.stale?'Geen winnaar: ontbrekende of verouderde prijsdata.':best.length?'Beste onder geselecteerde bekende recepten per 24 uur: '+best.map(r=>r.name).join(' / ')+'.':ranking.some(r=>r.known&&r.profit===null)?'Geen aantoonbaar winstgevende flip; sommige geselecteerde prijzen ontbreken.':'Geen winstgevende flip onder geselecteerde recepten.';
  // Keep checkboxes stable while fee edits recalculate their cells.
  const active=document.activeElement;
  for(const [index,r] of ranking.entries()){let tr=$('flip-'+r.id);if(!tr){tr=document.createElement('tr');tr.id='flip-'+r.id;const recipeId=r.recipe.match(/^\d+/)?.[0];tr.innerHTML='<td><input type="checkbox" aria-label="'+r.name+' geleerd"></td><td><a href="https://www.wowhead.com/forever/spell='+r.id+'">'+r.name+'</a><br><small>Alchemy '+r.skill+' · '+(recipeId?'<a href="https://www.wowhead.com/forever/item='+recipeId+'">'+r.recipe+'</a>':r.recipe)+' · Stone vereist</small></td><td>'+r.hours+' uur</td><td></td><td></td>';$('flip-rows').append(tr);tr.querySelector('input').checked=r.known;tr.querySelector('input').onchange=e=>{known=e.target.checked?[...known,r.id]:known.filter(id=>id!==r.id);try{localStorage.setItem('forever-known-transmutes',JSON.stringify(known));}catch{}render();};}tr.cells[3].textContent=money(r.profit);tr.cells[4].textContent=money(r.daily);if($('flip-rows').children[index]!==tr)$('flip-rows').insertBefore(tr,$('flip-rows').children[index]||null);}
  if(active?.isConnected&&document.activeElement!==active)active.focus({preventScroll:true});
 }
 $('market-fee').addEventListener('input',render);render();
 await Promise.allSettled([fetch('./prices.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{prices=ForeverMarket.snapshot(data);}).catch(e=>{sourceError=e.message;}),fetch('./market-history.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{rows=ForeverMarket.history(data);}).catch(e=>{historyError='Historie niet beschikbaar of ongeldig: '+e.message;})]);render();
})();
