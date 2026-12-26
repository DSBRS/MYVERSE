/* Ephemeral navigation/viewport state. No changes to world or post storage. */
const viewState=(()=>{
 const positions=new Map(),drafts=new Map();
 const session=Math.random().toString(36).slice(2);
 let current=null,currentRoute=null,restoring=null,frame=0,observer=null,fromHistory=false,depth=0,recordFrame=0,lastInput=0,backTimer=0;
 const root=()=>document.getElementById('app');
 const route=()=>({world:S.cur,tab:ui.tab,view:ui.view?{...ui.view}:null,ct:ui.view?.t==='ch'?ui.ct||'home':null});
 const key=r=>JSON.stringify([r.world,r.tab,r.view?.t||'',r.view?.id||'',r.ct]);
 const y=()=>Math.max(0,window.scrollY||document.scrollingElement?.scrollTop||0);
 const anchors=()=>Array.from(root()?.querySelectorAll('[data-scroll-key]')||[]).filter(el=>!el.closest('.top,.ov,.ov2,nav'));
 function snapshot(){
  const top=y();let anchor=null;
  if(top>0)for(const el of anchors()){
   const rect=el.getBoundingClientRect();
   if(rect.height>0&&rect.top<=64&&rect.bottom>64&&(!anchor||rect.top>=anchor.offset))anchor={id:el.dataset.scrollKey,offset:rect.top};
  }
  return {y:top,anchor};
 }
 function remember(){if(current)positions.set(current,snapshot());}
 function stop(){restoring=null;cancelAnimationFrame(frame);frame=0;}
 function controls(form){return Array.from(form.querySelectorAll('input,textarea,select')).filter(el=>el.type!=='submit');}
 function rememberDrafts(){
  for(const form of root()?.querySelectorAll('[data-composer-key]')||[]){
   drafts.set(JSON.stringify([currentRoute?.world,form.dataset.composerKey]),controls(form).map(el=>({id:el.id,name:el.name,value:el.value})));
  }
 }
 function restoreDrafts(){
  for(const form of root().querySelectorAll('[data-composer-key]')){
   const values=drafts.get(JSON.stringify([S.cur,form.dataset.composerKey]));
   for(const el of controls(form)){
    const value=values?.find(v=>el.id?v.id===el.id:v.name===el.name);
    if(value&&(!(el.tagName==='SELECT')||Array.from(el.options).some(o=>o.value===value.value)))el.value=value.value;
   }
  }
 }
 function decorate(){
  // Stable content anchors survive re-rendering and changes in image height.
  Array.from(root().children).forEach((el,i)=>{if(!el.dataset.scrollKey&&!el.matches('.ov,.ov2,nav,.fab,.mv-dock'))el.dataset.scrollKey='section:'+i;});
  const counts=new Map();
  for(const el of root().querySelectorAll('.pw,.cap,.ms-figure, [data-composer-key]')){
   if(el.dataset.scrollKey||el.closest('.ov,.ov2'))continue;
   const parent=el.parentElement.closest('[data-scroll-key]');
   const base=(parent?.dataset.scrollKey||'screen')+':'+(el.dataset.composerKey||hash(el.textContent));
   const index=counts.get(base)||0;counts.set(base,index+1);el.dataset.scrollKey=base+':'+index;
  }
 }
 function apply(){
  frame=0;if(!restoring||current!==restoring.key)return;
  const saved=restoring.saved;
  const anchor=saved.anchor&&anchors().find(el=>el.dataset.scrollKey===saved.anchor.id);
  const target=anchor?y()+anchor.getBoundingClientRect().top-saved.anchor.offset:saved.y;
  if(Math.abs(y()-Math.max(0,target))>.5)window.scrollTo({top:Math.max(0,target),left:0,behavior:'instant'});
 }
 function schedule(){if(restoring&&!frame)frame=requestAnimationFrame(apply);}
 function layoutChanged(){
  // Continue anchoring delayed images while reading, but never fight a gesture.
  if(!restoring){
   if(Date.now()-lastInput<180)return;
   const saved=positions.get(current);if(!saved)return;
   restoring={key:current,saved};
  }
  schedule();
 }
 function restore(saved){
  stop();observer?.disconnect();restoring={key:current,saved};apply();schedule();
  observer=new ResizeObserver(layoutChanged);observer.observe(root());
  // Safari may finish layout or decode images after the first animation frame.
  for(const img of root().querySelectorAll('img'))if(!img.complete){img.addEventListener('load',layoutChanged,{once:true});img.addEventListener('error',layoutChanged,{once:true});}
  document.fonts?.ready.then(layoutChanged);
 }
 function before(){
  cancelAnimationFrame(recordFrame);recordFrame=0;remember();rememberDrafts();stop();observer?.disconnect();
  if(current&&key(route())!==current){ui.rt=null;ui.msReply=null;ui.ce=null;ui.bc=null;ui.dmEd=null;ui.igc=null;ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkMsg='';}
  return Array.from(root()?.querySelectorAll('.ov2')||[],el=>({top:el.scrollTop,id:el.querySelector('input,textarea,form')?.id||''}));
 }
 function after(overlays=[]){
  const next=route(),nextKey=key(next),same=current===nextKey;
  const saved=same?positions.get(current):(!next.view||fromHistory)?positions.get(nextKey):null;
  current=nextKey;currentRoute=next;
  if(!fromHistory){
   // v87: 그 기록이 '모아보기에서 연 화면'인지(fromAll: 탭|뷰 키)를 history 항목에 함께 적어 둔다 — 뒤로 가기로 돌아와도 돌아가기 버튼이 맞게 살아난다.
   const fa=typeof ui!=='undefined'&&typeof ui.fromAll==='string'?ui.fromAll:null;
   if(!history.state?.mvViewport||history.state.mvViewport.session!==session){depth=0;history.replaceState({...history.state,mvViewport:{session,depth,route:next,fromAll:fa}},'');}
   else if(!same){depth++;history.pushState({mvViewport:{session,depth,route:next,fromAll:fa}},'');}
  }
  fromHistory=false;decorate();restoreDrafts();if(typeof cmIdentity!=='undefined')cmIdentity.refreshComposers();restore(saved||{y:0,anchor:null});
  for(const el of root().querySelectorAll('.ov2')){
   const old=overlays.find(item=>item.id===(el.querySelector('input,textarea,form')?.id||''));if(old)el.scrollTop=old.top;
  }
 }
 function back(){
  if(depth>0&&history.state?.mvViewport?.session===session){
   history.back();
   // Some standalone web apps never deliver popstate; fall back to the story we came from.
   clearTimeout(backTimer);backTimer=setTimeout(()=>{if(ui.epBack&&ui.tab!=='story')epFallback()},800);
   return;
  }
  if(epFallback())return;
  ui.view=null;ui.dmEd=null;render();
 }
 // Reading a story is never lost: with no browser history to return to, reopen the
 // episode and put its card back under the top bar.
 function epFallback(){
  const target=ui.epBack;
  if(!target||!target.ep)return false;
  const world=S.worlds.find(w=>w.id===S.cur),ep=world&&(world.episodes||[]).find(e=>e.id===target.ep);
  if(!ep)return false;
  ui.epBack=null;ui.tab='story';ui.view={t:'ep',id:ep.id};
  ui.story=null;ui.ed=null;ui.np=null;ui.yp=null;ui.ech=null;ui.eda=null;ui.lkl=null;ui.igc=null;ui.msDraft=null;ui.bc=null;ui.dmEd=null;
  render();
  if(target.card)reveal('epcard:'+target.card);
  return true;
 }
 function pop(event){
  const saved=event.state?.mvViewport;if(saved?.session!==session)return;
  const r=saved.route,w=S.worlds.find(w=>w.id===r.world);if(!w)return;
  const episode=r.view?.t==='ep'&&(w.episodes||[]).some(e=>e.id===r.view.id);
  const hasPost=!!r.view&&w.posts.some(p=>p.id===r.view.id);
  let keep=false;
  if(r.view){
   if(r.view.t==='prof'||r.view.t==='ch')keep=true;
   else if(r.view.t==='dm')keep=!r.view.id||(w.dms||[]).some(t=>t.id===r.view.id);
   else if(r.view.t==='ep')keep=episode;
   else if(r.view.t==='bankacc')keep=!!(w.bank&&Array.isArray(w.bank.accounts)&&w.bank.accounts.some(a=>a.id===r.view.id));
   else keep=hasPost;
  }
  const view=keep?r.view:null;
  fromHistory=true;depth=saved.depth;S.cur=r.world;ui.tab=r.tab;ui.view=view;ui.ct=r.ct;ui.fromAll=saved.fromAll??null;ui.epBack=null;
  ui.story=null;ui.ed=null;ui.np=null;ui.yp=null;ui.ech=null;ui.eda=null;ui.lkl=null;ui.igc=null;ui.msDraft=null;ui.msDirectory=false;ui.msBack=null;ui.epDraft=null;ui.epPicker=false;ui.epPreview=false;
  ui.dmNew=0;ui.dmDel=0;ui.dmEd=null;ui.dmDraft='';ui.dmP1='';ui.dmP2='';ui.dmMsg='';ui.bc=null;ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkMsg='';
  render();
 }
 function clearComposer(){
  const form=root()?.querySelector('[data-composer-key]');if(!form)return;
  drafts.delete(JSON.stringify([S.cur,form.dataset.composerKey]));
  for(const el of form.querySelectorAll('#cx_t,textarea[name=body]'))el.value='';
 }
 function focusReply(id='cx_t'){
  const input=document.getElementById(id)||document.querySelector('#ms-comment textarea');
  if(!input)return;
  // Keep focus from scrolling the whole document to a distant composer.
  input.focus({preventScroll:true});
 }
 for(const name of ['touchstart','touchmove','wheel','pointerdown','keydown'])window.addEventListener(name,()=>{lastInput=Date.now();stop();remember();},{passive:true});
 window.addEventListener('scroll',()=>{
  if(!restoring&&!recordFrame)recordFrame=requestAnimationFrame(()=>{recordFrame=0;remember();});
 },{passive:true});
 window.addEventListener('resize',layoutChanged,{passive:true});
 window.addEventListener('popstate',pop);
 window.addEventListener('pagehide',remember);
 if('scrollRestoration' in history)history.scrollRestoration='manual';
 function reveal(id){
  const element=anchors().find(el=>el.dataset.scrollKey===id);if(!element)return;
  // v88: 노치 있는 화면(홈 화면 앱)에서는 고정 헤더가 안전 영역 아래에서 시작하므로 그만큼 더 내려 카드가 헤더에 가리지 않게 한다.
  let safe=0;try{if(typeof getComputedStyle==='function'&&document.documentElement)safe=parseFloat(getComputedStyle(document.documentElement).paddingTop)||0}catch(e){}
  const offset=(root().querySelector('.top')?.getBoundingClientRect().height||44)+safe+8;
  restore({y:Math.max(0,y()+element.getBoundingClientRect().top-offset),anchor:{id,offset}});
 }
 return {before,after,back,clearComposer,focusReply,reveal,top(){positions.set(current,{y:0,anchor:null});restore({y:0,anchor:null});}};
})();
