import {recoverReplies} from './reply-recovery.mjs';
import {assetTypes,bytesOf,counts,dataUrl,decode,delta,describeImages,encode,fragments,hash,join,mergeDocs,stable} from './codec.mjs';

const syncStatus={message:'로그인 필요',kind:'idle'};
const dbVersion=2;
const io=new TextEncoder();
let database, session, savedCode, metadata={rev:0,base:[],pending:null}, legacy, migrationFile;
let active=false, busy=false, changed=0, timer, failures=0, conflict, choices={}, backedUp=false, manualSync=false;
let mode='locked', initialized=false, migrationReport;
let conflictHistory=[],recoveryBackupKey;
const app=()=>document.getElementById('app');
const apiBase=String(window.MYVERSE_API||'').replace(/\/+$/,'');
const fieldNames={world:'세계관',worlds:'세계관 목록',posts:'게시물',accounts:'계정',comments:'댓글',title:'제목',body:'본문',image:'이미지',views:'조회수',authors:'작성자',vdate:'가상 시각',root:'앱 설정'};
const errorWords={login_required:'로그인이 만료됐습니다. 다시 로그인해 주세요.',invalid_credentials:'로그인 코드를 확인해 주세요.',owner_not_configured:'Worker의 로그인 설정을 완료해 주세요.',storage_error:'서버 저장소에 연결할 수 없습니다.',image_missing:'서버에서 이미지 파일을 찾지 못했습니다.',request_too_large:'파일 크기가 서버 제한을 초과했습니다.',staged_value_changed:'이전 데이터가 달라졌습니다. 동일한 백업으로 다시 시도해 주세요.'};
const isView=()=>active&&session?.expires*1000>Date.now();
// 구버전 서버(로그인 검사 있음)가 빈 코드를 거절할 때만 로그인 화면으로 돌아간다.
function loginFails(e){
  return e?.status===401||e?.status===503||['invalid_credentials','login_required','owner_not_configured'].includes(e?.message);
}
const currentToken=()=>session?.token;
const mapBase=()=>new Map(metadata.base);
const countText=c=>`세계관 ${c.worlds} · 구단 ${c.clubs} · 계정 ${c.accounts} · 게시물 ${c.posts} · 댓글 ${c.comments} · 이미지 ${c.images}`;

function obtain(name,legacyRead=false){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,dbVersion);
    req.onupgradeneeded=()=>{
      if(legacyRead){req.transaction.abort();return;}
      for(const store of ['kv','img'])if(!req.result.objectStoreNames.contains(store))req.result.createObjectStore(store);
    };
    req.onerror=()=>legacyRead&&req.error?.name==='AbortError'?resolve(null):reject(req.error);
    req.onsuccess=()=>resolve(req.result);
    req.onblocked=()=>reject(Error('다른 브라우저 탭을 닫고 다시 열어 주세요.'));
  });
}

const open=()=>database??=(obtain('myverse-cloud-cache-v1'));
const request=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
const done=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('브라우저 저장이 취소됐습니다.'));});
async function readDb(db){
  const tx=db.transaction(['kv','img']),kv=tx.objectStore('kv'),img=tx.objectStore('img');
  const [state,keys,values]=await Promise.all([request(kv.get('db')),request(img.getAllKeys()),request(img.getAll())]);
  return {S:state,imgs:Object.fromEntries(keys.map((id,i)=>[id,values[i]]))};
}
async function source(){
  const db=await obtain('vsns',true);
  if(!db)return null;
  try{return (await readDb(db));}
  finally{db.close();}
}

async function transact(stores,writer){
  const tx=(await open()).transaction(stores,'readwrite'),finished=done(tx);
  writer(tx);
  await finished;
}
const saveMeta=()=>transact(['kv'],tx=>tx.objectStore('kv').put(metadata,'sync'));
const saveSession=()=>transact(['kv'],tx=>{const kv=tx.objectStore('kv');if(session)kv.put(session,'session');else kv.delete('session');});

function status(message,kind='idle'){
  syncStatus.message=message;syncStatus.kind=kind;
  const label=document.getElementById('mv-status'), indicator=document.getElementById('mv-dot');
  if(label){label.textContent=message;label.dataset.kind=kind}
  if(indicator){indicator.title=message;indicator.dataset.kind=kind}
}
function report(e){
  const message=errorWords[e.message]||e.message||'동기화 오류';
  status(message,'error');
  const info=document.getElementById('mv-message');
  if(info)info.textContent=message;
  // 서버가 이전 버전이면 복구 버튼이 있는 동기화 창을 자동으로 열어 그 자리에서 새로 받게 한다.
  if(active&&staleServer(e))showPanel();
}
// 이 기기가 서버보다 앞선 리비전을 들고 있으면 동기화가 여기서 멈춘다. 이때는 새로 받기로만 풀린다.
function staleServer(e){
  return e?.message==='서버가 이전 버전입니다. 먼저 서버 연결 설정을 확인해 주세요.';
}
function schedule(ms=1000){
  clearTimeout(timer);
  if(isView())timer=setTimeout(()=>sync(),ms);
}
function touch(){
  changed++;
  status(navigator.onLine?'변경 사항 저장 중':'오프라인 · 변경 대기','pending');
  schedule();
}
async function writeState(snapshot){
  changed++;
  status(navigator.onLine?'동기화 대기':'오프라인 · 변경 대기','pending');
  try{
    await transact(['kv'],tx=>tx.objectStore('kv').put(snapshot,'db'));
    schedule();
  }catch(e){report(e);throw e;}
}
async function writeImage(id,data){
  try{
    await transact(['img'],tx=>{
      const img=tx.objectStore('img');
      if(data===null)img.delete(id);
      else img.put(data,id);
    });
    touch();
  }catch(e){report(e);throw e;}
}

function validateBackup(value){
  const state=value?.worlds?value:value?.S, images=value?.imgs||{};
  if(!Array.isArray(state?.worlds)||!state.worlds.length||state.worlds.some(w=>!w||!Array.isArray(w.posts)||!Array.isArray(w.accounts)||!Array.isArray(w.clubs)))
    throw Error('MYVERSE JSON 백업을 선택해 주세요.');
  if(!images||typeof images!=='object'||Array.isArray(images))throw Error('백업의 사진 목록을 확인할 수 없습니다.');
  return {S:state,imgs:images};
}

function downloadJson(data,prefix){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;a.download=prefix+'-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4500);
}
const download=data=>downloadJson({v:2,...data},'myverse-backup');

async function api(path,{method='GET',body,token=currentToken(),raw=false,type='application/json'}={}){
  if(!apiBase)throw Error('먼저 배포한 Worker 주소를 sync-config.js에 설정해 주세요.');
  const url=new URL(apiBase);
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))throw Error('Worker는 HTTPS 주소여야 합니다.');
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']=type;
  const result=await fetch(apiBase+path,{method,headers,body:body===undefined?undefined:(type==='application/json'?JSON.stringify(body):body),
    credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000)});
  if(!result.ok){
    const data=await result.json().catch(()=>({}));
    throw Object.assign(Error(data.error||`서버 응답 ${result.status}`),{status:result.status});
  }
  return raw?result:result.json();
}
async function pages(path,apply){
  let after='';
  do{
    const page=await api(path+(path.includes('?')?'&':'?')+'after='+encodeURIComponent(after));
    for(const row of page.rows)apply(row);
    after=page.next;
  }while(after);
}
async function pull(have=mapBase(),since=metadata.rev){
  for(let attempt=0;attempt<4;attempt++){
    const {revision}=await api('/head');
    if(revision<since)throw Error('서버가 이전 버전입니다. 먼저 서버 연결 설정을 확인해 주세요.');
    if(revision===since)return {revision,rows:have};
    const rows=new Map(have);
    await pages(`/changes?since=${since}&until=${revision}`,row=>row.v===null?rows.delete(row.k):rows.set(row.k,row.v));
    if((await api('/head')).revision===revision)return {revision,rows};
  }
  throw Error('다른 기기에서 수정 중입니다. 잠시 후 다시 동기화합니다.');
}

function rowGroups(rows){
  const groups=[];
  let current=[],size=0;
  for(const row of rows){
    const next=io.encode(JSON.stringify(row)).byteLength;
    if(current.length===40||size+next>440000){groups.push(current);current=[];size=0;}
    current.push(row);size+=next;
  }
  if(current.length)groups.push(current);
  return groups;
}
async function postStage(pending){
  const batches=rowGroups(pending.rows);
  for(let i=0;i<batches.length;i++){
    const result=await api('/stage',{method:'POST',body:{id:pending.id,rows:batches[i]}});
    if(result.committed!==null)return result.committed;
    if(pending.base===0)status(`데이터 이전 중 · ${i+1}/${batches.length}`,'pending');
  }
  return null;
}
async function commit(pending){
  const {id,base,rows}=pending;
  const result=await api('/commit',{method:'POST',body:{id,base,count:rows.length}});
  return result.revision;
}
async function confirmAssets(next,previous,localData,verify=false){
  const checked=new Set();
  const stored=new Set([...previous.values()].map(x=>x.sha));
  const entries=[...next];
  for(let i=0;i<entries.length;i++){
    const [id,desc]=entries[i];
    if(!desc||!assetTypes.test(desc.mime)||!Number.isInteger(desc.size)||desc.size<=0||!/^[a-f0-9]{64}$/.test(desc.sha))throw Error('사진 정보가 손상됐습니다.');
    if(checked.has(desc.sha)||(!verify&&stored.has(desc.sha)))continue;
    checked.add(desc.sha);
    const path='/assets/'+desc.sha;
    if(verify)status(`이미지 이전 중 · ${i+1}/${entries.length}`,'pending');
    const data=Object.hasOwn(localData,id)?localData[id]:null;
    // Upload only local bytes that match the selected photo. A remote selection is already in R2.
    if(data){
      const bytes=bytesOf(data);
      if(await hash(bytes)===desc.sha){
        const saved=await api(path,{method:'PUT',type:desc.mime,body:bytes});
        if(saved.sha!==desc.sha||saved.size!==desc.size)throw Error('업로드한 사진이 일치하지 않습니다.');
      }
    }
    if(verify){
      const head=await api(path,{method:'HEAD',raw:true});
      if(Number(head.headers.get('Content-Length'))!==desc.size)throw Error('서버에 저장한 사진 크기가 일치하지 않습니다.');
    }
  }
}

async function localImages(images,available){
  const next=Object.create(null), byHash=new Map([...available].map(([id,desc])=>[desc.sha,IMG[id]]));
  for(const [id,desc] of images){
    if(available.get(id)?.sha===desc.sha&&IMG[id]){next[id]=IMG[id];continue;}
    if(byHash.has(desc.sha)){next[id]=byHash.get(desc.sha);continue;}
    const response=await api('/assets/'+desc.sha,{raw:true});
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(!assetTypes.test(desc.mime)||bytes.byteLength!==desc.size||await hash(bytes)!==desc.sha)throw Error('다운로드한 이미지가 서버 정보와 일치하지 않습니다.');
    next[id]=dataUrl(bytes,desc.mime);
    byHash.set(desc.sha,next[id]);
  }
  return next;
}

function hasDraft(){
  const focused=document.activeElement;
  if(focused?.matches('#app input:not([type=checkbox]),#app textarea,#app select,[contenteditable=true]'))return true;
  if(ui.np||ui.yp||ui.ed||ui.ech||ui.eda||ui.lkl||ui.ce||ui.msDraft||ui.msDirectory||ui.pv||ui.story||ui.msDeleting)return true;
  return ['ut','cx_t','wn','at','ct'].some(id=>document.getElementById(id)?.value.trim())||
    Boolean(document.querySelector('#ms-comment textarea')?.value.trim());
}

async function recoverLocal(state,images){
  return recoverReplies(state,images,{
    repair:w=>replyTools.repairWorld(w,{commentTime:ct,ensureAccount:ensure,identity:cmIdentity}),
    key:'reply-recovery-v1:'+crypto.randomUUID(),
    save:async(key,snapshot)=>{await transact(['kv'],tx=>{const kv=tx.objectStore('kv');kv.put(snapshot,key);kv.put(key,'reply-recovery-latest');});recoveryBackupKey=key;},
    read:async key=>request((await open()).transaction('kv').objectStore('kv').get(key))
  });
}

async function applyRemote(nextState,nextImages,nextMeta,canApply){
  if(!canApply())return false;
  const recovered=await recoverLocal(nextState,nextImages);
  nextState=recovered.state;
  const db=await open();
  if(!canApply())return false;
  const tx=db.transaction(['kv','img'],'readwrite'),finished=done(tx);
  const kv=tx.objectStore('kv'),files=tx.objectStore('img');
  // Schedule writes and switch the in-memory view without yielding to another UI event.
  kv.put(nextState,'db');kv.put(nextMeta,'sync');
  for(const id of Object.keys(IMG))if(!Object.hasOwn(nextImages,id))files.delete(id);
  for(const [id,value] of Object.entries(nextImages))if(IMG[id]!==value)files.put(value,id);
  const prior={state:S,images:{...IMG},meta:metadata};
  const previousWorld=S?.cur;
  S=nextState;
  for(const id of Object.keys(IMG))delete IMG[id];
  Object.assign(IMG,nextImages);
  metadata=nextMeta;
  try{await finished;}
  catch(e){
    S=prior.state;
    for(const id of Object.keys(IMG))delete IMG[id];
    Object.assign(IMG,prior.images);metadata=prior.meta;
    throw e;
  }
  if(recovered.repaired)changed++;
  if(previousWorld!==S.cur||ui.view?.id&&(ui.tab==='cm'||['post','vid','ytc','ms'].includes(ui.view.t))&&!FP(ui.view.id))ui.view=null;
  return true;
}

const canApply=(v,t)=>active&&isView()&&t===currentToken()&&v===changed&&!hasDraft();

async function sync(){
  if(busy)return;
  if(active&&!isView()){
    // 토큰이 만료됐어도 로그인 화면으로 튕기지 않고 자동으로 다시 받기만 한다.
    if(await tryFreeLogin()){schedule(150);return;}
    await lock(false);return;
  }
  if(!isView())return;
  if(!navigator.onLine){manualSync=false;status('오프라인 · 기기에 저장됨','pending');return;}
  if(hasDraft()){schedule(3200);return;}
  busy=true;
  const started=changed, manual=manualSync;
  let renewed=false;
  manualSync=false;
  status('동기화 중','pending');
  const token=currentToken();
  try{
    // Acknowledgements are durable. Replaying a lost response never commits twice.
    if(metadata.pending){
      const pending=metadata.pending;
      let receipt;
      try{await postStage(pending);receipt=await commit(pending);}
      catch(e){
        if(e.status!==409)throw e;
        await api('/stage/drop',{method:'POST',body:{id:pending.id}});
        metadata.pending=null;
        try{await saveMeta();}catch(error){metadata.pending=pending;throw error;}
      }
      if(receipt){
        const version=changed, capture=structuredClone(S), available=await describeImages({...IMG});
        if(!canApply(version,token))return;
        const committed=new Map(pending.target), nowLocal=encode(capture,available);
        const conflictKey='receipt:'+pending.id;
        const rebased=mergeDocs(join(new Map(pending.local)),nowLocal,join(committed),conflict?.rev===conflictKey?choices:{});
        if(rebased.conflicts.length){setConflicts(conflictKey,rebased.conflicts,manual);return;}
        const state=decode(rebased.docs), images=await localImages(state.images,available);
        if(!await applyRemote(state.state,images,{rev:receipt,base:[...committed],pending:null},()=>canApply(version,token)))return;
        if(!sameMap(fragments(nowLocal),fragments(rebased.docs)))render();
        conflict=null;choices={};
      }
    }
    const base=mapBase(), remote=await pull(base), version=changed;
    if(!remote.revision)throw Error('서버에 초기 데이터가 없습니다. 이전 화면에서 다시 연결하세요.');
    if(!canApply(version,token))return;
    const captured=structuredClone(S),imgData={...IMG},available=await describeImages(imgData);
    const local=encode(captured,available);
    const before=join(base),incoming=join(remote.rows);
    const merged=mergeDocs(before,local,incoming,conflict?.rev===remote.revision?choices:{});
    if(merged.conflicts.length){
      setConflicts(remote.revision,merged.conflicts,manual);
      return;
    }
    const target=decode(merged.docs), targetRows=fragments(merged.docs);
    const rows=delta(remote.rows,targetRows);
    if(!rows.length&&remote.revision===metadata.rev&&sameMap(fragments(local),targetRows)){
      failures=0;status('동기화 완료 · '+new Date().toLocaleTimeString('ko',{hour:'2-digit',minute:'2-digit'}),'ok');return;
    }
    const previous=decode(incoming).images;
    if(!canApply(version,token))return;
    await confirmAssets(target.images,previous,imgData);
    const nextImages=await localImages(target.images,available);
    if(!canApply(version,token))return;
    if(rows.length){
      metadata.pending={id:crypto.randomUUID(),base:remote.revision,rows,local:[...fragments(local)],target:[...targetRows]};
      await saveMeta();
      try{await postStage(metadata.pending);await commit(metadata.pending);}
      catch(e){
        if(e.status!==409)throw e;
        await api('/stage/drop',{method:'POST',body:{id:metadata.pending.id}});
        metadata.pending=null;await saveMeta();
        schedule(300);return;
      }
    }
    // Keep the old merge base if the user edited while the network request was in flight.
    // The receipt allows the next run to distinguish a successful commit from a retry.
    if(!canApply(version,token))return;
    await applyRemote(target.state,nextImages,{rev:remote.revision+(rows.length?1:0),base:[...targetRows],pending:null},()=>canApply(version,token));
    conflict=null;choices={};failures=0;
    if(canApply(version,token)){
      status('동기화 완료 · '+new Date().toLocaleTimeString('ko',{hour:'2-digit',minute:'2-digit'}),'ok');
      if(!sameMap(fragments(local),targetRows))render();
    }
  }catch(e){
    if(e.status===401||e.message==='login_required'){
      // 토큰 만료: 화면을 잠그기 전에 무비번 /login으로 한 번 다시 받아 본다.
      if(await tryFreeLogin()){failures=0;renewed=true;return;}
      await lock(false);return;
    }
    failures++;
    report(e);
  }finally{
    busy=false;
    if(isView()&&!conflict)schedule(renewed?150:failures?Math.min(90000,4000*2**Math.min(failures,5)):metadata.pending||changed!==started?800:45000);
  }
}

function sameMap(a,b){return a.size===b.size&&[...a].every(([k,v])=>b.get(k)===v);}
function setConflicts(rev,items,open){
  conflict={rev,items};choices={};status('충돌 확인 필요','error');
  // 직접 누른 동기화라면 창을 닫아 둔 상태여도 충돌 항목을 바로 보여 준다.
  if(open||document.getElementById('mv-panel')?.open)showPanel();
}

function prepareState(source){
  const state=structuredClone(source);
  for(const w of state.worlds){
    w.liked ||= {};w.channels ||= [];w.subs ||= [];w.pv ||= {};
    w.uploads ||= [];w.hashes ||= [];
    seqFix(w);
    for(const post of w.posts){post.imgs ||= [];post.comments ||= [];}
  }
  return state;
}

async function migrate(){
  if(busy||!backedUp||!document.getElementById('mv-backup-check')?.checked)return;
  const sourceData=migrationFile||legacy;
  if(!sourceData?.S)return;
  busy=true;
  authScreen();
  try{
    const data=validateBackup(sourceData), images=await describeImages(data.imgs);
    const state=prepareState(data.S), docs=encode(state,images), snapshot=fragments(docs);
    const hydrated=decode(join(snapshot));
    if(stable(hydrated.state)!==stable(state))throw Error('기존 게시물과 세계관을 그대로 변환할 수 없습니다.');
    const checksum=await hash(io.encode(stable([...snapshot].sort(([a],[b])=>a.localeCompare(b)))));
    const id=checksum.slice(0,8)+'-'+checksum.slice(8,12)+'-'+checksum.slice(12,16)+'-'+checksum.slice(16,20)+'-'+checksum.slice(20,32);
    const current=await api('/head');
    if(current.revision>0){
      const existing=await pull(new Map(),0);
      if(!sameMap(snapshot,existing.rows)){
        throw Error('서버에 이미 다른 데이터가 있습니다. 이 백업은 기존 서버 데이터를 덮어쓰지 않았습니다.');
      }
    }else{
      await confirmAssets(images,new Map(),data.imgs,true);
      const staged={id,base:0,rows:delta(new Map(),snapshot)};
      if((await postStage(staged))===null){
        const server=new Map();
        await pages('/stage/'+id,row=>server.set(row.k,row.v));
        if(!sameMap(snapshot,server))throw Error('이전 검증에 실패했습니다. 같은 백업으로 다시 시도해 주세요.');
        const observed=decode(join(server));
        if(stable(counts(state,images))!==stable(counts(observed.state,observed.images)))throw Error('기록 또는 이미지 개수가 다릅니다.');
        await commit(staged);
      }
    }
    const result=await pull(new Map(),0);
    if(result.revision!==1||!sameMap(snapshot,result.rows)){
      throw Error('이전 직후 서버 데이터가 변경됐습니다. 백업을 보관하고 다시 로그인해 주세요.');
    }
    await applyRemote(state,data.imgs,{rev:1,base:[...result.rows],pending:null},()=>Boolean(session));
    migrationReport=countText(counts(state,images));
    active=true;mode='app';render();status('이전 및 검증 완료','ok');showPanel();schedule(45000);
  }catch(e){report(e);}
  finally{busy=false;if(!active)authScreen();}
}

async function acceptCloud(){
  if(busy)return false;
  busy=true;authScreen();
  try{
    const cloud=await pull(new Map(),0);
    if(!cloud.revision){mode='migration';return false;}
    const target=decode(join(cloud.rows)),available=await describeImages(IMG);
    const images=await localImages(target.images,available);
    await applyRemote(target.state,images,{rev:cloud.revision,base:[...cloud.rows],pending:null},()=>Boolean(session));
    active=true;mode='app';render();status('서버에서 불러왔습니다.','ok');schedule();
    return true;
  }catch(e){report(e);return false;}
  finally{busy=false;if(!active)authScreen();}
}

// 서버가 이전 버전이라는 오류로 이 기기가 멈췄을 때: 이 기기 캐시를 비우고 서버 기록을 처음부터 다시 받는다.
async function resyncFromCloud(){
  if(busy)return;
  busy=true;
  clearTimeout(timer);
  const prior={state:S,images:{...IMG},meta:metadata,conflict,choices,history:conflictHistory};
  try{
    // 토큰이 만료됐으면 로그인 화면 없이 한 번 다시 받아 둔다.
    if(!isView()&&!(await tryFreeLogin()))throw Object.assign(Error('login_required'),{status:401});
    const {revision}=await api('/head');
    if(!revision)throw Error('서버에 아직 기록이 없습니다. 먼저 이 기기 기록을 서버로 이전해 주세요.');
    await transact(['kv'],tx=>{const kv=tx.objectStore('kv');kv.delete('db');kv.delete('sync');kv.delete('conflicts');});
  }catch(e){busy=false;report(e);return;}
  S=undefined;
  for(const id of Object.keys(IMG))delete IMG[id];
  metadata={rev:0,base:[],pending:null};
  conflict=null;choices={};conflictHistory=[];failures=0;
  status('서버 데이터를 새로 받고 있습니다.','pending');
  busy=false;
  // acceptCloud가 빈 rev에서 서버 기록 전체를 내려받아 저장하고 다시 그린다.
  if(await acceptCloud()){document.getElementById('mv-panel')?.close();return;}
  // 내려받지 못했으면 이 기기 기록을 되돌려 빈 화면에 남지 않게 한다.
  S=prior.state;
  for(const id of Object.keys(IMG))delete IMG[id];
  Object.assign(IMG,prior.images);
  metadata=prior.meta;conflict=prior.conflict;choices=prior.choices;conflictHistory=prior.history;
  if(!S){authScreen();return;}
  active=true;mode='app';render();
  try{await transact(['kv'],tx=>{const kv=tx.objectStore('kv');kv.put(S,'db');kv.put(metadata,'sync');});}catch(e){report(e);}
}

async function gate(){
  const {revision}=await api('/head');
  if(revision===0){
    legacy=await source();
    if(!legacy?.S&&S)legacy={S,imgs:{...IMG}};
    mode='migration';
    backedUp=false;authScreen();return;
  }
  // Never replace an existing device's pending cloud edits during sign-in.
  if(S&&metadata.rev){active=true;mode='app';render();schedule(100);return;}
  legacy=await source();
  mode=legacy?.S?'adopt':'loading';
  if(mode==='adopt')authScreen();
  else await acceptCloud();
}

// Remember the code that just worked so this device can sign in again in one tap.
async function rememberCode(code){
  savedCode=code;
  try{await transact(['kv'],tx=>tx.objectStore('kv').put(code,'last-code'));}catch(e){report(e);}
}
async function forgetCode(){
  savedCode=undefined;
  try{await transact(['kv'],tx=>tx.objectStore('kv').delete('last-code'));}catch(e){report(e);}
}
// 로그인 화면 없이 연결: 서버가 로그인 검사를 하지 않으면 빈 코드 한 번으로 토큰을 받는다.
async function freeLogin(){
  if(!apiBase)throw Object.assign(Error('login_required'),{status:401});
  const next=await api('/login',{method:'POST',body:{code:''},token:null});
  if(!next?.token)throw Object.assign(Error('invalid_credentials'),{status:401});
  session={token:next.token,expires:Number(next.expires)||Math.floor(Date.now()/1000)+30*86400};
  await saveSession();
  return session;
}
// 성공하면 true, 구버전 서버(401·503)면 false를 돌려 기존 로그인 화면으로 폴백한다.
async function tryFreeLogin(){
  try{await freeLogin();return true;}
  catch(e){
    if(loginFails(e)){session=null;try{await saveSession();}catch(error){report(error);}}
    else report(e);
    return false;
  }
}
async function signIn(code){
  session=await api('/login',{method:'POST',body:{code},token:null});
  await saveSession();
  await rememberCode(code);
  busy=false;
  await gate();
}
async function login(event){
  event.preventDefault();
  if(busy||!initialized)return;
  const form=event.currentTarget,code=form.elements.code.value.trim().toLowerCase();
  busy=true;
  status('로그인 중','pending');
  try{
    await signIn(code);
    form.reset();
  }catch(e){
    if(e.message==='invalid_credentials'&&savedCode===code)await forgetCode();
    report(e);
  }
  finally{busy=false;if(!active)authScreen();}
}
async function loginSaved(event){
  event?.preventDefault?.();
  if(busy||!initialized||!savedCode)return;
  const code=savedCode;
  busy=true;
  status('로그인 중','pending');
  try{await signIn(code);}
  catch(e){
    if(e.message==='invalid_credentials'||e.status===401)await forgetCode();
    report(e);
  }
  finally{busy=false;if(!active)authScreen();}
}
// 로그인 화면에서 다시 연결을 눌렀을 때: 코드 없이 한 번 더 시도하고, 안 되면 그대로 둔다.
async function retryConnect(){
  if(busy||!initialized)return;
  busy=true;
  status('서버 연결 중','pending');
  const connected=await tryFreeLogin();
  busy=false;
  if(!connected){authScreen();return;}
  try{await gate();}catch(e){report(e);authScreen();return;}
  if(mode==='locked')authScreen();
}
async function lock(revoke=true){
  if(revoke&&busy)return;
  const token=currentToken();
  // Hide private content synchronously, including the session-expiry path.
  active=false;mode='locked';clearTimeout(timer);session=null;
  // An explicit logout also forgets the saved code; a mere expiry keeps it for one-tap sign-in.
  if(revoke)savedCode=undefined;
  document.getElementById('mv-panel')?.remove();
  document.getElementById('mv-photo')?.remove();
  ui={tab:'home',view:null,cf:'all',sort:'new',q:'',story:null,pv:null,msg:'',arm:''};
  status('로그인 필요');
  authScreen();
  try{
    await saveSession();
    if(revoke)await transact(['kv'],tx=>tx.objectStore('kv').delete('last-code'));
    if(revoke&&token&&navigator.onLine)await api('/logout',{method:'POST',token});
  }catch(e){report(e);}
}

async function loadFile(input){
  if(busy)return;
  try{const file=input.files[0];if(!file)return;migrationFile=validateBackup(JSON.parse(await file.text()));backedUp=false;status('백업을 읽었습니다.');authScreen();}
  catch(e){report(e);}
}
function backupForMigration(){
  if(busy)return;
  const data=migrationFile||legacy;
  if(!data?.S)return;
  download(data);backedUp=true;authScreen();
}
function emptyWorld(){
  if(busy)return;
  seed();
  migrationFile={S:structuredClone(S),imgs:{}};
  S=undefined;backedUp=false;authScreen();
}
// 서버에 연결하는 동안 빈 화면 대신 짧은 안내만 보여 준다(로그인 코드 입력 없음).
function connectingScreen(message){
  if(active)return;
  app().innerHTML=`<main class=mv-auth><div class=mv-brand>MYVERSE</div><h1>연결 중</h1><p id=mv-message role=status>${esc(message||syncStatus.message)}</p></main>`;
}
function authScreen(){
  if(active)return;
  const data=migrationFile||legacy;
  const count=data?.S?counts(data.S,new Map(Object.entries(data.imgs))):null;
  const banner='<div class=mv-brand>MYVERSE</div>';
  const info=`<p id=mv-message role=status>${esc(syncStatus.message)}</p>`;
  const exit='<button type=button onclick="mv.lock()">로그아웃</button>';
  const backup=count?`<p>${esc(countText(count))}</p><button onclick="mv.backupForMigration()">전체 JSON 백업 다운로드</button>`:'';
  let content;
  if(mode==='migration')content=`<h1>처음 데이터 이전</h1><p>이전할 데이터가 있는 브라우저에서 시작하세요. 기존 IndexedDB를 읽어 서버에 복사합니다.</p>
    <label>또는 MYVERSE JSON 백업 선택<input type=file accept=".json,.txt,application/json" onchange="mv.loadFile(this)" ${busy?'disabled':''}></label>
    ${count?backup:'<p>이전할 기존 데이터가 감지되지 않았습니다.</p><button onclick="mv.emptyWorld()">예시 세계관으로 시작</button>'}
    ${count?`<label class=mv-check><input id=mv-backup-check type=checkbox ${backedUp&&!busy?'':'disabled'}> 다운로드한 백업을 확인했습니다.</label>
    <button class=p onclick="mv.migrate()" ${backedUp&&!busy?'':'disabled'}>이전 및 검증 시작</button>`:''}${exit}`;
  else if(mode==='adopt')content=`<h1>서버 데이터 연결</h1><p>이 브라우저에도 기존 기록이 있습니다. 서버 기록을 열기 전에 아래에서 기존 기록을 백업할 수 있습니다.</p>${backup}
    <button class=p onclick="mv.acceptCloud()" ${busy?'disabled':''}>서버 데이터 열기</button>${exit}`;
  else if(mode==='loading')content='<h1>서버 데이터 불러오는 중</h1><button onclick="mv.acceptCloud()" '+(busy?'disabled':'')+'>다시 시도</button>'+exit;
  else content=`<h1>서버 연결</h1><p>서버에 자동으로 연결하지 못했습니다. 다시 연결하거나 개인 로그인 코드로 연결해 주세요.</p>
      <button class=p onclick="mv.retryConnect()" ${busy?'disabled':''}>다시 연결</button>
      <form class=mv-form onsubmit="mv.login(event)">
      <label>개인 로그인 코드<input name=code type=password autocomplete=current-password required minlength=64 maxlength=64></label>
      <button class=p ${busy?'disabled':''}>로그인</button></form>
      ${savedCode?`<button class=p onclick="mv.loginSaved()" ${busy?'disabled':''}>이전 로그인 코드로 계속하기</button>`:''}
      ${!apiBase?'<p>Worker 주소를 설정하면 로그인할 수 있습니다.</p>':''}
      ${session?'<button onclick="mv.retryGate()">저장된 로그인으로 다시 연결</button>':''}`;
  app().innerHTML=`<main class=mv-auth>${banner}${content}${info}</main>`;
}

function preview(value){
  if(value===undefined)return '(삭제)';
  const text=typeof value==='string'?value:JSON.stringify(value,null,2);
  return text;
}
function showPanel(){
  let panel=document.getElementById('mv-panel');
  if(!panel){
    panel=document.createElement('dialog');panel.id='mv-panel';document.body.append(panel);
  }
  panel.innerHTML=`<div class=mv-panel-head><h2>데이터 동기화</h2><button onclick="document.getElementById('mv-panel').close()">닫기</button></div>
    <p id=mv-status role=status data-kind="${esc(syncStatus.kind)}">${esc(syncStatus.message)}</p>
    ${migrationReport?`<p>이전 검증 결과 · ${esc(migrationReport)}</p>`:''}
    <div class=mv-buttons><button class=p onclick="mv.manual()">지금 동기화</button><button onclick="mv.resyncFromCloud()">서버 데이터로 새로 받기</button><button onclick="mv.backup()">전체 백업</button>
    ${recoveryBackupKey?'<button onclick="mv.backupRecovery()">답글 복구 전 백업</button>':''}<button onclick="mv.backupLegacy()">이전 IndexedDB 백업</button>${conflictHistory.length?'<button onclick="mv.exportConflicts()">충돌 기록 다운로드</button>':''}<button onclick="mv.lock()">로그아웃</button></div>
    <p>서버가 이전 버전이라고 나오면 <b>서버 데이터로 새로 받기</b>를 누르세요. 이 기기 기록을 비우고 서버 기록을 처음부터 새로 받아 옵니다.</p>
    ${conflict?`<form onsubmit="mv.resolve(event)"><h3>동시에 수정한 항목</h3>
    <p>두 버전 중 동기화할 내용을 고르세요. 선택하기 전까지 이 기기의 변경은 안전하게 보관됩니다.</p>
    ${conflict.items.map((c,i)=>`<fieldset><legend>${esc(c.path.map(x=>fieldNames[x]||x).join(' / '))}</legend>
      <details><summary>이 기기 내용</summary><pre>${esc(preview(c.local))}</pre></details>
      <details><summary>서버 내용</summary><pre>${esc(preview(c.remote))}</pre></details>
      <label><input type=radio name=c${i} value=local required> 이 기기</label>
      <label><input type=radio name=c${i} value=remote required> 서버</label></fieldset>`).join('')}
    <button class=p>선택한 내용 동기화</button></form>`:''}`;
  if(!panel.open)panel.showModal();
}
async function resolve(event){
  event.preventDefault();
  if(busy)return;
  const selected=conflict;
  const data=new FormData(event.currentTarget);
  const next=Object.fromEntries(selected.items.map((c,i)=>[c.id,data.get('c'+i)]));
  try{
    const history=[...conflictHistory,{time:new Date().toISOString(),revision:selected.rev,items:selected.items,choices:next}].slice(-30);
    await transact(['kv'],tx=>tx.objectStore('kv').put(history,'conflicts'));
    conflictHistory=history;
    if(conflict!==selected||!isView())return;
    choices=next;
    document.getElementById('mv-panel').close();
    schedule(0);
  }catch(e){report(e);}
}

async function setup(){
  try{
    const db=await open();
    const data=await readDb(db);
    S=data.S;Object.assign(IMG,data.imgs);
    const tx=db.transaction('kv'),kv=tx.objectStore('kv');
    [session,savedCode,metadata,conflictHistory,recoveryBackupKey]=await Promise.all([request(kv.get('session')),request(kv.get('last-code')),request(kv.get('sync')),request(kv.get('conflicts')),request(kv.get('reply-recovery-latest'))]);
    conflictHistory ||= [];
    metadata ||= {rev:0,base:[],pending:null};
    initialized=true;
    if(session?.expires*1000>Date.now()){
      if(S&&metadata.rev){
        let recoveryError;
        try{
          const recovered=await recoverLocal(S,IMG);
          if(recovered.repaired){await transact(['kv'],tx=>tx.objectStore('kv').put(recovered.state,'db'));S=recovered.state;changed++;}
        }catch(e){recoveryError=e;}
        active=true;mode='app';render();
        if(recoveryError)report(recoveryError);else schedule(100);
      }else{
        try{await gate();}catch(e){report(e);authScreen();}
      }
    }else{
      // 세션이 없거나 만료됐어도 로그인 화면을 먼저 띄우지 않고, 무비번 /login으로 바로 연결을 시도한다.
      if(session){session=null;try{await saveSession();}catch(e){report(e);}}
      status('서버에 연결하고 있습니다…','pending');
      connectingScreen('서버에 연결하고 있습니다…');
      if(await tryFreeLogin()){
        try{await gate();}catch(e){report(e);authScreen();return;}
        if(mode==='locked')authScreen();
      }else authScreen();
    }
  }catch(e){report(e);authScreen();}
}
async function resume(){
  if(!initialized||document.visibilityState==='hidden')return;
  if(session&&session.expires*1000<=Date.now()){
    // 만료돼도 로그인 화면으로 튕기지 않고 자동으로 다시 받은 뒤 이어서 연다.
    if(!await tryFreeLogin()){await lock(false);return;}
    if(active){schedule(100);return;}
    try{await gate();}catch(e){report(e);authScreen();}
    return;
  }
  schedule(100);
}

function bindPhotos(){
  if(ui.edit)return;
  for(const image of document.querySelectorAll('#app .slot img,#app .ms-figure img,#app .bd img,#app .ep-media img')){
    if(image.closest('.ov2'))continue;
    image.tabIndex=0;
    image.setAttribute('role','button');
    image.setAttribute('aria-label',image.alt?'사진 확대 · '+image.alt:'사진 확대');
    const openPhoto=event=>{
      if(!isView()||document.getElementById('mv-photo'))return;
      event.stopPropagation();event.preventDefault();
      const dialog=document.createElement('dialog');dialog.id='mv-photo';
      const close=document.createElement('button');close.textContent='사진 닫기';
      close.onclick=()=>dialog.close();
      const photo=image.cloneNode();photo.removeAttribute('style');photo.removeAttribute('tabindex');
      photo.removeAttribute('role');photo.removeAttribute('aria-label');
      dialog.append(close,photo);document.body.append(dialog);
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
    };
    image.onclick=openPhoto;
    image.onkeydown=event=>{if(event.key==='Enter'||event.key===' ')openPhoto(event);};
  }
}

window.mv={
  open,touch,writeState,writeImage,lock,login,loginSaved,showPanel,resolve,acceptCloud,resyncFromCloud,migrate,loadFile,emptyWorld,backupForMigration,retryConnect,
  canRender:isView,
  bindPhotos,
  manual(){
    if(hasDraft()){status('작성 중인 내용을 저장하거나 닫으면 동기화합니다.','pending');return;}
    manualSync=true;
    document.getElementById('mv-panel')?.close();schedule(0);
  },
  badge(){return `<button class=mv-sync id=mv-dot title="${esc(syncStatus.message)}" data-kind="${esc(syncStatus.kind)}" onclick="mv.showPanel()" aria-label="데이터 동기화">동기화</button>`;},
  backup(){if(isView())download({S,imgs:IMG});},
  async backupRecovery(){try{if(!isView())return;const kv=(await open()).transaction('kv').objectStore('kv'),key=await request(kv.get('reply-recovery-latest'));if(!key)throw Error('이 기기에서 복구한 답글이 없습니다.');const snapshot=await request((await open()).transaction('kv').objectStore('kv').get(key));downloadJson(snapshot,'myverse-before-reply-recovery');}catch(e){report(e);}},
  exportConflicts(){if(isView())downloadJson(conflictHistory,'myverse-conflicts');},
  async backupLegacy(){try{const old=await source();if(!old?.S)throw Error('이 브라우저에 이전 IndexedDB 데이터가 없습니다.');download(old);}catch(e){report(e);}},
  async retryGate(){try{await gate();}catch(e){report(e);}},
  async restore(value){
    if(!isView())return;
    try{
      const data=validateBackup(value);
      await describeImages(data.imgs);
      if(!confirm('현재 세계관을 이 백업으로 교체합니다. 교체한 내용은 다른 기기에도 동기화됩니다. 계속할까요?'))return;
      const version=++changed;
      const applied=await applyRemote(prepareState(data.S),data.imgs,metadata,()=>isView()&&changed===version&&!busy);
      if(!applied)throw Error('동기화 중입니다. 잠시 후 복원해 주세요.');
      ui.view=null;render();touch();
    }catch(e){report(e);}
  }
};

document.addEventListener('visibilitychange',resume);
window.addEventListener('pageshow',resume);
window.addEventListener('focus',resume);
window.addEventListener('online',resume);
window.addEventListener('offline',()=>{if(active)status('오프라인 · 기기에 저장됨','pending');});
const viewport=window.visualViewport;
function keyboard(){
  if(!viewport)return;
  const keyboardOpen=viewport.scale===1&&innerHeight-viewport.height>125;
  const root=document.documentElement;
  root.classList.toggle('mv-keyboard',keyboardOpen);
  root.style.setProperty('--mv-screen',Math.round(viewport.height)+'px');
  const focus=document.activeElement;
  if(keyboardOpen&&focus?.matches('input,textarea')){
    const rect=focus.getBoundingClientRect();
    if(rect.bottom>viewport.height+viewport.offsetTop-15)focus.scrollIntoView({block:'center',behavior:'instant'});
  }
}
viewport?.addEventListener('resize',keyboard);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

/* writer-lock:start · 중복 탭 잠금은 편집 충돌을 줄이는 보조 장치일 뿐, 화면을 막지 않는다. */
const writerLockName='myverse-cloud-writer';
let writerHeld=false, releaseWriter=null;
// 한 번의 비차단 시도: 잡히면 이 탭이 잠금을 계속 쥐고, 다른 탭이 쥐고 있으면 false.
function claimWriterLock(){
  return new Promise(resolve=>{
    let settled=false;
    const settle=value=>{if(!settled){settled=true;resolve(value);}};
    let request;
    try{
      request=navigator.locks.request(writerLockName,{ifAvailable:true},lock=>{
        if(!lock){settle(false);return;}
        writerHeld=true;settle(true);
        return new Promise(done=>{releaseWriter=done;});
      });
    }catch(e){settle(false);return;}
    try{request?.catch?.(()=>settle(false));}catch(e){settle(false);}
  });
}
// 새로고침 직후 이전 페이지가 아직 놓지 않은 잠금은 잠시 기다리면 풀린다.
async function acquireWriterLock(wait=1500,step=250){
  const deadline=Date.now()+wait;
  for(;;){
    if(await claimWriterLock())return true;
    if(Date.now()>=deadline)return false;
    await new Promise(done=>setTimeout(done,Math.min(step,Math.max(20,deadline-Date.now()))));
  }
}
// 다른 탭이 열려 있어도, 그 탭이 닫히면 이 탭이 조용히 바통을 이어받는다.
function queueWriterLock(){
  if(writerHeld)return;
  try{
    navigator.locks.request(writerLockName,lock=>{
      if(!lock)return;
      writerHeld=true;
      return new Promise(done=>{releaseWriter=done;});
    })?.catch?.(()=>{});
  }catch(e){}
}
async function start(wait){
  if(!navigator.locks){await setup();return;}
  const exclusive=await acquireWriterLock(wait);
  if(!exclusive){
    // 두 번째 탭이거나, 새로고침 전 페이지가 잠금을 놓는 중이다. 로그인 화면으로 튕기지 않고 그대로 연다.
    status('다른 MYVERSE 탭도 열려 있습니다. 이 탭에서도 그대로 사용할 수 있습니다.','idle');
    queueWriterLock();
  }
  await setup();
}
// 진짜로 닫히는 페이지는 잠금을 바로 놓아 다음 탭·새로고침이 기다리지 않게 한다(뒤로 가기 캐시는 유지).
addEventListener('pagehide',event=>{if(event?.persisted)return;try{releaseWriter?.();}catch(e){}});
/* writer-lock:end */
start().catch(e=>{report(e);authScreen();});
