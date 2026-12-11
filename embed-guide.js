(() => {
 // Secondary control shared by embedded and standalone views.
 const reserve=document.querySelector('[data-field="reserve"]');
 if(reserve){const details=document.createElement('details');details.innerHTML='<summary>Geavanceerd · extra inkoopreserve</summary>';reserve.closest('.prep-fields').after(details);details.append(reserve.closest('label'));}
 if(new URLSearchParams(location.search).get('embed')!=='1'||parent===window)return;
 const alts=document.querySelector('[data-field="alts"]');if(alts&&document.title.toLowerCase().includes('tailoring')){alts.closest('label').hidden=true;addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='guide-alts')return;const value=Number(e.data.value);if(Number.isInteger(value)&&value>=1&&value<=50&&alts.value!==String(value)){alts.value=String(value);alts.dispatchEvent(new Event('input',{bubbles:true}));}});}
 const style=document.createElement('style');style.textContent='html,body{background:transparent;overflow:hidden}main{padding:0;max-width:none}main>header,#prepare-panel>p:first-child{display:none}section{margin-top:16px}';document.head.append(style);
 let previous=0,pending=false;
 const measure=()=>{pending=false;const height=Math.ceil(document.querySelector('main').getBoundingClientRect().height);if(height>0&&height!==previous){previous=height;parent.postMessage({type:'guide-height',height},location.origin);}};
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(measure);}};
 new ResizeObserver(schedule).observe(document.querySelector('main'));addEventListener('load',schedule);schedule();
})();
