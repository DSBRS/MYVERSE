const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'sync.mjs'),'utf8');
const block=source.match(/\/\* writer-lock:start[^\n]*\n([\s\S]*?)\/\* writer-lock:end \*\//)[1];
const auto=source.slice(source.indexOf('/* writer-lock:end */')+'/* writer-lock:end */'.length).trim();

// Web Locks 최소 구현: 잡혀 있으면 ifAvailable은 null을 주고, 일반 요청은 큐에서 기다린다.
function lockManager(){
 const s={holder:false,granted:0,denied:0,queue:[]};
 const lock={name:'myverse-cloud-writer'};
 const drain=()=>{
  if(s.holder||!s.queue.length)return;
  const next=s.queue.shift();s.granted++;
  run(next.cb).then(next.resolve,next.reject);
 };
 const run=cb=>{
  s.holder=true;
  let result;
  try{result=cb(lock);}
  catch(e){s.holder=false;drain();return Promise.reject(e);}
  return Promise.resolve(result).then(value=>{s.holder=false;drain();return value;},error=>{s.holder=false;drain();throw error;});
 };
 const locks={
  request(name,options,callback){
   const cb=typeof options==='function'?options:callback;
   const opts=typeof options==='function'?{}:(options||{});
   if(!s.holder){s.granted++;return run(cb);}
   if(opts.ifAvailable){s.denied++;return Promise.resolve().then(()=>cb(null));}
   return new Promise((resolve,reject)=>s.queue.push({cb,resolve,reject}));
  }
 };
 return {locks,state:s,hold(){s.holder=true;},drop(){s.holder=false;drain();}};
}

function fixture({locks=true,held=false,setupError=false,run=false}={}){
 const manager=locks?lockManager():null;
 if(held)manager.hold();
 const log=[],listeners={};
 const status=(message,kind)=>log.push({type:'status',message,kind});
 const context=vm.createContext({
  console,setTimeout,clearTimeout,Date,Promise,JSON,
  navigator:locks?{locks:manager.locks}:{},
  status,report:e=>log.push({type:'report',message:e?.message}),
  authScreen:()=>log.push({type:'authScreen'}),
  setup:async()=>{if(setupError)throw Error('저장소를 열 수 없습니다');log.push({type:'setup'});},
  addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn)}
 });
 vm.runInContext(block,context);
 const scope=name=>vm.runInContext(name,context);
 const fire=(type,event={})=>{for(const fn of listeners[type]||[])fn(event);};
 if(run)vm.runInContext(auto,context);
 return {manager,log,scope,fire,start:wait=>vm.runInContext(`start(${wait===undefined?'undefined':wait})`,context)};
}
const types=log=>log.map(x=>x.type);
const wait=ms=>new Promise(done=>setTimeout(done,ms));

test('잠금이 비어 있으면 바로 잡아 두고 setup을 한 번 실행',async()=>{
 const {manager,log,start}=fixture();
 await start(300);
 assert.deepEqual(types(log),['setup']);
 assert.equal(manager.state.holder,true);
 assert.equal(manager.state.denied,0);
});

test('다른 탭이 잠금을 쥐고 있어도 로그인 화면으로 튕기지 않고 setup을 실행',async()=>{
 const {log,start}=fixture({held:true});
 await start(150);
 assert.deepEqual(types(log),['status','setup']);
 assert.equal(log[0].message,'다른 MYVERSE 탭도 열려 있습니다. 이 탭에서도 그대로 사용할 수 있습니다.');
 assert.equal(log[0].kind,'idle');
});

test('새로고침 직전 페이지가 잠금을 놓으면 재시도로 잡아내고 안내 문구를 띄우지 않음',async()=>{
 const {manager,log,start}=fixture({held:true});
 const pending=start(600);
 setTimeout(()=>manager.drop(),120);
 await pending;
 assert.deepEqual(types(log),['setup']);
 assert.equal(manager.state.holder,true);
 assert.ok(manager.state.denied>=1);
});

test('기다려도 잠금이 풀리지 않으면 정해진 시간 안에 보기 모드로 넘어감',async()=>{
 const {log,start}=fixture({held:true});
 const before=Date.now();
 await start(200);
 const elapsed=Date.now()-before;
 assert.ok(elapsed>=150&&elapsed<1500,`대기 시간 ${elapsed}ms`);
 assert.deepEqual(types(log),['status','setup']);
});

test('다른 탭이 닫히면 기다리던 이 탭이 잠금을 이어받음',async()=>{
 const {manager,log,start}=fixture({held:true});
 await start(100);
 assert.equal(manager.state.holder,true);
 manager.drop();
 await wait(30);
 assert.equal(manager.state.holder,true);
 assert.equal(types(log).filter(t=>t==='setup').length,1);
});

test('pagehide에서 잠금을 놓아 다음 탭·새로고침이 기다리지 않게 함',async()=>{
 const {manager,start,fire}=fixture();
 await start(200);
 assert.equal(manager.state.holder,true);
 fire('pagehide',{persisted:false});
 await wait(20);
 assert.equal(manager.state.holder,false);
});

test('뒤로 가기 캐시로 잠시 떠날 때는 잠금을 그대로 쥐고 있음',async()=>{
 const {manager,start,fire}=fixture();
 await start(200);
 fire('pagehide',{persisted:true});
 await wait(20);
 assert.equal(manager.state.holder,true);
});

test('Web Locks가 없는 브라우저에서도 로그인 화면으로 막지 않고 엶',async()=>{
 const {log,start}=fixture({locks:false});
 await start(100);
 assert.deepEqual(types(log),['setup']);
});

test('setup이 실패하면 오류를 알리고 로그인 화면을 보여 줌',async()=>{
 const {log,manager}=fixture({setupError:true,run:true});
 await wait(20);
 assert.deepEqual(types(log),['report','authScreen']);
 assert.equal(log[0].message,'저장소를 열 수 없습니다');
 assert.equal(manager.state.holder,true);
});
