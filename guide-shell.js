/* Same-origin guide composition; calculators retain their own storage and DOM. */
(() => {
 const panel=document.getElementById('prepare-panel');
 const native=document.createElement('div');native.id='native-guide';
 while(panel.firstChild)native.append(panel.firstChild);panel.append(native);
 const nav=document.createElement('div');nav.className='top-tabs';nav.setAttribute('role','group');nav.setAttribute('aria-label','Profession kiezen');
 const frame=document.createElement('iframe');frame.id='tailoring-frame';frame.title='Tailoring gids';frame.src='tailoring.html?embed=1';frame.hidden=true;panel.prepend(nav);panel.append(frame);
 const common=document.createElement('div');common.className='prep-fields';common.append(document.getElementById('prep-alts').closest('label'));nav.after(common);
 const style=document.createElement('style');style.textContent='iframe{width:100%;border:0;display:block;height:800px;background:transparent}.top-tabs{flex-wrap:wrap}.top-tabs button[aria-pressed=true]{border-color:var(--gold);color:var(--gold)}.prep-totals{grid-template-columns:1fr}';document.head.append(style);
 const advanced=document.createElement('details');advanced.innerHTML='<summary>Geavanceerd · doel, reserve en Alchemy 300</summary>';document.getElementById('prep-buffer').closest('.prep-fields').after(advanced);
 for(const id of ['prep-target','prep-buffer','prep-route'])advanced.append(document.getElementById(id).closest('label'));
 const routes={};for(const key of ['alchemy','leather']){
  const old=document.getElementById(key+'-steps').closest('details');const box=document.createElement('div');box.id=key+'-route';const summary=old.querySelector('summary');const h=document.createElement('h3');h.id=key+'-route-title';h.textContent=summary.textContent;summary.remove();box.append(h,...old.childNodes);old.replaceWith(box);routes[key]=box;
 }
 // Keep optional context and source methodology available without crowding the plan.
 for(const section of [native.querySelector('.prep-sources'),document.getElementById('prep-study-title').closest('section')]){
  const heading=section.querySelector('h2'),details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=heading.textContent;heading.remove();details.append(summary,...section.childNodes);section.append(details);
 }
 const assumption=native.querySelector('[aria-labelledby="prep-plan-title"] > p.note');
 const stockDetails=document.createElement('details');stockDetails.innerHTML='<summary>Voorraadaanname · eerdere stappen en KEEP</summary>';assumption.before(stockDetails);stockDetails.append(assumption);
 const comparison=document.getElementById('prep-comparison').closest('details');
 const intro=native.querySelector('.prep-intro');intro.querySelector('.milestones').remove();intro.querySelector('.prep-lead').textContent='Kies je profession, vul je huidige skill in en koop de resterende materialen in etappes.';
 function select(name,hash=true){
  if(name!=='tailoring')selectedProfession=name;
  native.hidden=name==='tailoring';frame.hidden=name!=='tailoring';
  native.querySelector('.prep-intro h2').textContent=(name==='alchemy'?'Alchemy':'Leatherworking')+' voorbereiden';
  for(const key of ['alchemy','leather']){
   document.getElementById('prep-'+key+'-current').closest('label').hidden=key!==name;
   document.getElementById('prep-'+key+'-target').parentElement.hidden=key!==name;
   routes[key].hidden=key!==name;
  }
  comparison.hidden=name!=='alchemy';
  document.getElementById('prep-route').closest('label').hidden=name!=='alchemy';
  advanced.querySelector('summary').textContent=name==='alchemy'?'Geavanceerd · doel, reserve en Alchemy 300':'Geavanceerd · doel en reserve';
  const target=document.getElementById('prep-target');target.options[0].textContent=name==='alchemy'?'Productie · 275':'Productie · 250';target.options[1].textContent='Skill 300';
  for(const li of document.querySelectorAll('#prep-ready-title + ul > li')){const text=li.textContent;li.hidden=(text.startsWith('Alchemy')&&name!=='alchemy')||(text.startsWith('Leatherworking')&&name!=='leather');}
  frame.contentWindow?.postMessage({type:'guide-alts',value:document.getElementById('prep-alts').value},location.origin);
  nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.profession===name)));
  if(name!=='tailoring')renderPreparation();
  if(hash)history.replaceState(null,'','#prepare-'+(name==='leather'?'leatherworking':name));
 }
 ['Alchemy','Leatherworking','Tailoring'].forEach((label,i)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.profession=['alchemy','leather','tailoring'][i];b.onclick=()=>select(b.dataset.profession);b.onkeydown=e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;nav.children[n].focus();nav.children[n].click();}};nav.append(b);});
 function deepLink(){const name=location.hash.slice(1);if(name.startsWith('prepare-')){selectSiteTab(1);select(name==='prepare-tailoring'?'tailoring':name==='prepare-leatherworking'?'leather':'alchemy',false);}else if(name==='other-blacksmithing')selectSiteTab(2);}
 select('alchemy',false);deepLink();addEventListener('hashchange',deepLink);
 document.getElementById('other-tab').addEventListener('click',()=>history.replaceState(null,'','#other-blacksmithing'));
 document.getElementById('goldfarm-tab').addEventListener('click',()=>history.replaceState(null,'',location.pathname));
 document.getElementById('prepare-tab').addEventListener('click',()=>{const name=nav.querySelector('[aria-pressed="true"]').dataset.profession;history.replaceState(null,'','#prepare-'+(name==='leather'?'leatherworking':name));});
 document.getElementById('prep-alts').addEventListener('input',()=>frame.contentWindow?.postMessage({type:'guide-alts',value:document.getElementById('prep-alts').value},location.origin));
 frame.addEventListener('load',()=>frame.contentWindow.postMessage({type:'guide-alts',value:document.getElementById('prep-alts').value},location.origin));
 addEventListener('message',e=>{if(e.origin!==location.origin||e.data?.type!=='guide-height')return;for(const f of [frame,document.getElementById('blacksmithing-frame')])if(e.source===f.contentWindow&&Number.isFinite(e.data.height)&&e.data.height>0&&e.data.height<100000){const height=Math.ceil(e.data.height);if(f.style.height!==height+'px')f.style.height=height+'px';}});
})();
