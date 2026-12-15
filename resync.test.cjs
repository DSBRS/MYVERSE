const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'sync.mjs'),'utf8');

// 이름으로 함수 하나를 떼어 낸다(모듈 최상위 함수는 줄 맨 앞에서 닫힌다).
function grab(name){
 const start=source.search(new RegExp('\\n(?:async )?function '+name+'\\([^)]*\\)\\{'));
 assert.ok(start>=0,name+' 함수를 찾지 못했습니다');
 const end=source.indexOf('\n}\n',start);
 return source.slice(start+1,end+2);
}

const priorState={worlds:[{id:'w1',name:'세계관',posts:[],accounts:[],clubs:[]}],cur:'w1'};

function fixture({head={revision:7},accept=true,freeLogin=true,loggedIn=true,busy:startBusy=false}={}){
 const log=[],deleted=[],writes=[],calls=[];
 const panel={open:true,close(){log.push({type:'panelClose'});}};
 const context=vm.createContext({
  console,JSON,Date,Object,Array,Map,Set,Promise,Error,structuredClone,
  clearTimeout:()=>log.push({type:'clearTimer'}),
  api:async(p,o)=>{calls.push({path:p,token:o?.token});return head;},
  isView:()=>loggedIn,
  tryFreeLogin:async()=>{log.push({type:'freeLogin'});return freeLogin;},
  status:(message,kind)=>log.push({type:'status',message,kind}),
  report:e=>log.push({type:'report',message:e?.message}),
  authScreen:()=>log.push({type:'authScreen'}),
  render:()=>log.push({type:'render'}),
  connectingScreen:message=>log.push({type:'connecting',message}),
  showPanel:()=>log.push({type:'showPanel'}),
  transact:async(stores,writer)=>{
   const store=name=>({
    put:(value,key)=>{writes.push([name,'put',key,value]);},
    delete:key=>{deleted.push([name,key]);}
   });
   writer({objectStore:store});
  },
  acceptCloud:async()=>{log.push({type:'acceptCloud'});return accept;},
  document:{getElementById:id=>id==='mv-panel'?panel:null},
  session:{token:'T'.repeat(64),expires:Math.floor(Date.now()/1000)+86400}
 });
 vm.runInContext(
  `let busy=${startBusy},active=true,mode='app',failures=3,timer=null,conflict,choices={},conflictHistory=[],metadata;\n`+
  `let S;const IMG=Object.create(null);\n`+
  `const errorWords={login_required:'로그인이 만료됐습니다. 다시 로그인해 주세요.'};\n`+
  `function reset(){S=structuredClone(${JSON.stringify(priorState)});for(const k of Object.keys(IMG))delete IMG[k];IMG.i1='data:image/png;base64,AAA';metadata={rev:9,base:[['a','b']],pending:{id:'p'}};conflict={rev:1};choices={c:1};conflictHistory=[{rev:1}];failures=3;active=true;mode='app';busy=${startBusy};}\n`+
  [grab('staleServer'),grab('report'),grab('resyncFromCloud')].join('\n')+'\n'+
  'reset();',
  context);
 const run=expression=>vm.runInContext(expression,context);
 return {log,deleted,writes,calls,run,panel};
}
const types=log=>log.map(x=>x.type);

test('서버 데이터로 새로 받기는 이 기기 캐시를 비우고 서버 기록을 처음부터 다시 받는다',async()=>{
 const {log,deleted,run}=fixture();
 await run(`resyncFromCloud()`);
 // 서버 기록이 있다는 것을 먼저 확인하고 나서야 이 기기 기록을 지운다.
 assert.equal(deleted.filter(([store,key])=>store==='kv'&&['db','sync','conflicts'].includes(key)).length,3);
 assert.equal(run(`S`),undefined);
 assert.equal(run(`Object.keys(IMG).length`),0);
 assert.deepEqual(JSON.parse(JSON.stringify(run(`metadata`))),{rev:0,base:[],pending:null});
 assert.equal(run(`conflict`),null);
 assert.deepEqual(JSON.parse(JSON.stringify(run(`choices`))),{});
 assert.deepEqual(JSON.parse(JSON.stringify(run(`conflictHistory`))),[]);
 assert.equal(run(`failures`),0);
 // 빈 리비전에서 서버 전체를 내려받는 기존 경로를 그대로 쓴다.
 assert.deepEqual(types(log),['clearTimer','status','acceptCloud','panelClose']);
 assert.equal(log[1].message,'서버 데이터를 새로 받고 있습니다.');
 assert.equal(run(`busy`),false);
});

test('서버 데이터로 새로 받기는 캐시 키만 지우고 이미지·설정 키는 건드리지 않는다',async()=>{
 const {deleted,run}=fixture();
 await run(`resyncFromCloud()`);
 assert.deepEqual(deleted.map(([,key])=>key).sort(),['conflicts','db','sync']);
 assert.equal(run(`metadata.rev`),0);
});

test('이미 동기화 중이면 서버 데이터로 새로 받기는 아무 것도 하지 않는다',async()=>{
 const {log,calls,deleted,run}=fixture({busy:true});
 await run(`resyncFromCloud()`);
 assert.equal(calls.length,0);
 assert.equal(deleted.length,0);
 assert.equal(log.length,0);
 assert.equal(run(`S`)?.worlds[0].id,'w1');
});

test('서버에 기록이 없으면 이 기기 기록을 지우지 않고 안내만 남긴다',async()=>{
 const {log,deleted,run}=fixture({head:{revision:0}});
 await run(`resyncFromCloud()`);
 assert.equal(deleted.length,0);
 assert.equal(run(`S`)?.worlds[0].id,'w1');
 assert.equal(run(`metadata.rev`),9);
 assert.deepEqual(types(log),['clearTimer','status']);
 assert.equal(log[1].message,'서버에 아직 기록이 없습니다. 먼저 이 기기 기록을 서버로 이전해 주세요.');
 assert.equal(log[1].kind,'error');
 assert.equal(run(`busy`),false);
});

test('서버 연결이 실패하면 이 기기 기록을 그대로 되돌려 빈 화면으로 남지 않게 한다',async()=>{
 const {log,writes,run}=fixture({accept:false});
 await run(`resyncFromCloud()`);
 assert.deepEqual(types(log),['clearTimer','status','acceptCloud','render']);
 assert.equal(run(`S`)?.worlds[0].id,'w1');
 assert.equal(run(`IMG.i1`),'data:image/png;base64,AAA');
 assert.equal(run(`metadata.rev`),9);
 assert.equal(run(`conflict?.rev`),1);
 assert.deepEqual(JSON.parse(JSON.stringify(run(`conflictHistory`))),[{rev:1}]);
 assert.equal(run(`active`),true);
 // 되돌린 기록을 다시 브라우저 저장소에 넣어 둔다.
 assert.deepEqual(writes.map(([store,op,key])=>[store,op,key]),[['kv','put','db'],['kv','put','sync']]);
 assert.equal(writes[1][3].rev,9);
});

test('토큰이 만료됐으면 로그인 화면 없이 한 번 다시 받고 이어서 새로 받는다',async()=>{
 const {log,calls,run}=fixture({loggedIn:false});
 await run(`resyncFromCloud()`);
 assert.deepEqual(types(log).slice(0,3),['clearTimer','freeLogin','status']);
 assert.equal(calls[0].path,'/head');
 assert.equal(run(`busy`),false);
});

test('다시 받지도 못하면 이 기기 기록은 그대로 두고 로그인 오류만 알린다',async()=>{
 const {log,calls,deleted,run}=fixture({loggedIn:false,freeLogin:false});
 await run(`resyncFromCloud()`);
 assert.equal(calls.length,0);
 assert.equal(deleted.length,0);
 assert.deepEqual(types(log),['clearTimer','freeLogin','status']);
 assert.equal(log[2].message,'로그인이 만료됐습니다. 다시 로그인해 주세요.');
 assert.equal(run(`S`)?.worlds[0].id,'w1');
});

test('데이터 동기화 창에 서버 데이터로 새로 받기 버튼이 있다',()=>{
 assert.match(source,/onclick="mv\.resyncFromCloud\(\)">서버 데이터로 새로 받기<\/button>/);
 assert.match(source,/open,touch,writeState,writeImage,lock,login,loginSaved,showPanel,resolve,acceptCloud,resyncFromCloud,/);
});

test('서버가 이전 버전이라는 오류가 나면 동기화 창을 스스로 열어 준다',async()=>{
 const {log,run}=fixture();
 run(`report(Error('서버가 이전 버전입니다. 먼저 서버 연결 설정을 확인해 주세요.'))`);
 assert.deepEqual(types(log),['status','showPanel']);
 assert.equal(log[0].kind,'error');
});

test('서버가 이전 버전이라는 오류가 아니면 동기화 창을 열지 않는다',async()=>{
 const {log,run}=fixture();
 run(`report(Error('Failed to fetch'))`);
 assert.deepEqual(types(log),['status']);
});

test('동기화 창을 열지 않는 상태(잠김)에서는 오류가 나도 창을 열지 않는다',async()=>{
 const {log,run}=fixture();
 run(`active=false;report(Error('서버가 이전 버전입니다. 먼저 서버 연결 설정을 확인해 주세요.'))`);
 assert.deepEqual(types(log),['status']);
});

test('pull이 던지는 문구와 새로 받기 안내가 같은 문구를 가리킨다',async()=>{
 // pull은 '서버가 이전 버전입니다...'를 그대로 던지고, staleServer가 같은 문구로 판별한다.
 const thrown=/if\(revision<since\)throw Error\('([^']+)'\)/.exec(source);
 assert.ok(thrown,'pull의 이전 버전 오류 문구를 찾지 못했습니다');
 const {run}=fixture();
 assert.equal(run(`staleServer(Error(${JSON.stringify(thrown[1])}))`),true);
});
