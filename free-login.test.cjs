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

function fixture(api){
 const log=[],writes=[];
 const context=vm.createContext({
  console,JSON,Date,
  api,
  transact:async(store,writer)=>{
   const ops=[];
   const kv={put:(value,key)=>ops.push(['put',key,value]),delete:key=>ops.push(['delete',key])};
   writer({objectStore:()=>kv});
   writes.push(...ops);
  },
  report:e=>log.push({type:'report',message:e?.message}),
  authScreen:()=>log.push({type:'authScreen'}),
  status:(message,kind)=>log.push({type:'status',message,kind}),
  schedule:(ms)=>log.push({type:'schedule',ms}),
  pushLog:entry=>log.push(entry)
 });
 vm.runInContext(
  `let busy=false,active=false,mode='locked',initialized=true,session,savedCode;\n`+
  `const apiBase='https://myverse-sync.example.workers.dev';\n`+
  `const document={visibilityState:'visible'};\n`+
  `async function saveSession(){pushLog({type:'saveSession',token:session?.token});}\n`+
  [grab('loginFails'),grab('freeLogin'),grab('tryFreeLogin'),grab('retryConnect'),grab('resume')].join('\n')+'\n'+
  // gate·lock는 실제 앱처럼 성공하면 앱을 열고, 실패하면 잠근다.
  `gate=async()=>{pushLog({type:'gate'});active=true;mode='app';};\n`+
  `lock=async()=>{pushLog({type:'lock'});active=false;mode='locked';session=null;};`,
  context);
 const run=expression=>vm.runInContext(expression,context);
 return {log,writes,run};
}
const types=log=>log.map(x=>x.type);
const token=()=>({token:'a'.repeat(64),expires:Math.floor(Date.now()/1000)+30*86400});

test('무비번 로그인은 빈 코드로 /login을 한 번 불러 토큰을 세션에 저장한다',async()=>{
 const calls=[];
 const {log,run}=fixture(async(p,o)=>{calls.push({path:p,body:o.body,token:o.token});return token();});
 await run(`freeLogin()`);
 assert.equal(calls.length,1);
 assert.equal(calls[0].path,'/login');
 assert.equal(calls[0].body.code,'');
 assert.equal(calls[0].token,null);
 assert.equal(run(`session.token`),'a'.repeat(64));
 assert.ok(run(`session.expires`)>=Math.floor(Date.now()/1000)+29*86400);
 assert.deepEqual(types(log),['saveSession']);
 assert.equal(log[0].token,'a'.repeat(64));
 // 빈 코드는 '이전 로그인 코드'로 남기지 않는다.
 assert.ok(!log.some(x=>x.type==='saveSession'&&x.token===''));
 assert.match(source,/await saveSession\(\);\n  return session;/);
});

test('구버전 서버가 401 invalid_credentials를 주면 로그인 화면 폴백을 위해 false',async()=>{
 const {log,run}=fixture(async()=>{throw Object.assign(Error('invalid_credentials'),{status:401});});
 assert.equal(await run(`tryFreeLogin()`),false);
 assert.equal(run(`session`),null);
 assert.deepEqual(types(log),['saveSession']);
 assert.equal(log[0].token,undefined);
});

test('구버전 서버의 503 응답도 폴백으로 처리하고 오류로 보이지 않게 함',async()=>{
 const {log,run}=fixture(async()=>{throw Object.assign(Error('owner_not_configured'),{status:503});});
 assert.equal(await run(`tryFreeLogin()`),false);
 assert.equal(run(`session`),null);
 assert.deepEqual(types(log),['saveSession']);
});

test('네트워크 오류는 상태로 알리고 자동 로그인은 실패로 남김',async()=>{
 const {log,run}=fixture(async()=>{throw Object.assign(Error('Failed to fetch'),{});});
 assert.equal(await run(`tryFreeLogin()`),false);
 assert.deepEqual(types(log),['report']);
 assert.equal(log[0].message,'Failed to fetch');
});

test('토큰이 없는 응답은 성공으로 보지 않음',async()=>{
 const {run}=fixture(async()=>({ok:true}));
 assert.equal(await run(`tryFreeLogin()`),false);
 assert.equal(run(`session`),null);
});

test('무비번 로그인이 되면 로그인 화면 없이 바로 gate로 앱을 연다',()=>{
 assert.match(source,/status\('서버에 연결하고 있습니다…','pending'\);/);
 assert.match(source,/if\(await tryFreeLogin\(\)\)\{\n        try\{await gate\(\);\}catch\(e\)\{report\(e\);authScreen\(\);return;\}\n        if\(mode==='locked'\)authScreen\(\);\n      \}else authScreen\(\);/);
 // 만료된 세션을 버릴 때도 화면을 띄우는 lock(false)을 거치지 않는다.
 assert.match(source,/if\(session\)\{session=null;try\{await saveSession\(\);\}catch\(e\)\{report\(e\);\}\}/);
});

test('다시 연결을 누르면 코드 없이 한 번 더 시도하고 성공 시 gate로 연다',async()=>{
 let ok=true;
 const {log,run}=fixture(async()=>{if(!ok)throw Object.assign(Error('invalid_credentials'),{status:401});return token();});
 await run(`retryConnect()`);
 assert.deepEqual(types(log),['status','saveSession','gate']);
 assert.equal(run(`busy`),false);
 assert.equal(run(`active`),true);
});

test('구버전 서버에서는 다시 연결이 실패해 기존 로그인 화면으로 돌아감',async()=>{
 const {log,run}=fixture(async()=>{throw Object.assign(Error('invalid_credentials'),{status:401});});
 await run(`retryConnect()`);
 assert.deepEqual(types(log),['status','saveSession','authScreen']);
 assert.equal(run(`busy`),false);
 assert.equal(run(`active`),false);
});

test('세션 만료 후 resume은 로그인 화면 대신 자동 재발급 뒤 동기화를 다시 건다',async()=>{
 const {log,run}=fixture(async()=>token());
 run(`session={token:'old',expires:1};active=true;mode='app'`);
 await run(`resume()`);
 assert.deepEqual(types(log),['saveSession','schedule']);
 assert.equal(log[1].ms,100);
 assert.equal(run(`session.token`),'a'.repeat(64));
});

test('자동 재발급도 실패하면 resume이 그때만 lock으로 넘어감',async()=>{
 const {log,run}=fixture(async()=>{throw Object.assign(Error('login_required'),{status:401});});
 run(`session={token:'old',expires:1};active=true;mode='app'`);
 await run(`resume()`);
 assert.deepEqual(types(log),['saveSession','lock']);
 assert.equal(run(`active`),false);
});

test('세션이 살아 있으면 resume은 아무 요청도 보내지 않고 동기화만 건다',async()=>{
 const calls=[];
 const {log,run}=fixture(async(p)=>{calls.push(p);return token();});
 run(`session={token:'live',expires:${Math.floor(Date.now()/1000)+3600}};active=true;mode='app'`);
 await run(`resume()`);
 assert.equal(calls.length,0);
 assert.deepEqual(types(log),['schedule']);
});

test('동기화 중 401을 만나면 lock 전에 무비번 재발급을 먼저 시도하고 바로 다시 건다',()=>{
 assert.match(source,/if\(e\.status===401\|\|e\.message==='login_required'\)\{\n      \/\/ 토큰 만료: 화면을 잠그기 전에 무비번 \/login으로 한 번 다시 받아 본다\.\n      if\(await tryFreeLogin\(\)\)\{failures=0;renewed=true;return;\}\n      await lock\(false\);return;/);
 assert.match(source,/schedule\(renewed\?150:/);
 assert.match(source,/if\(active&&!isView\(\)\)\{\n    \/\/ 토큰이 만료됐어도 로그인 화면으로 튕기지 않고 자동으로 다시 받기만 한다\.\n    if\(await tryFreeLogin\(\)\)\{schedule\(150\);return;\}\n    await lock\(false\);return;/);
});

// setup()을 실제 코드로 돌려, 세션이 없을 때 로그인 화면이 뜨는지/안 뜨는지를 본다.
function setupFixture({api,stored={},state}={}){
 const log=[];
 const context=vm.createContext({
  console,JSON,Date,Promise,
  api,
  open:async()=>({transaction:()=>({objectStore:()=>({get:key=>key})})}),
  readDb:async()=>({S:state,imgs:{}}),
  request:async key=>({session:stored.session,'last-code':stored.code,sync:stored.meta,conflicts:undefined,'reply-recovery-latest':undefined})[key],
  saveSession:async()=>log.push({type:'saveSession',token:undefined}),
  status:(message,kind)=>log.push({type:'status',message,kind}),
  connectingScreen:message=>log.push({type:'connecting',message}),
  authScreen:()=>log.push({type:'authScreen'}),
  report:e=>log.push({type:'report',message:e?.message}),
  recoverLocal:async state=>({state,repaired:false}),
  render:()=>log.push({type:'render'}),
  schedule:ms=>log.push({type:'schedule',ms}),
  transact:async()=>{}
 });
 vm.runInContext(`let busy=false,active=false,mode='locked',initialized=false,changed=0,session,savedCode,metadata,conflictHistory,recoveryBackupKey;\n`+
  `let S,IMG={};\n`+
  `const apiBase='https://myverse-sync.example.workers.dev';\n`+
  [grab('loginFails'),grab('freeLogin'),grab('tryFreeLogin'),grab('setup')].join('\n')+'\n'+
  `gate=async()=>{pushGate();active=true;mode='app';};\n`+
  `window={};`,
  Object.assign(context,{pushGate:()=>log.push({type:'gate'})}));
 const run=expression=>vm.runInContext(expression,context);
 return {log,run};
}

test('세션이 없는 첫 실행에서 무비번 로그인이 되면 로그인 화면 없이 바로 gate로 넘어간다',async()=>{
 const {log,run}=setupFixture({api:async()=>token()});
 await run(`setup()`);
 assert.deepEqual(types(log),['status','connecting','saveSession','gate']);
 assert.ok(!log.some(x=>x.type==='authScreen'));
 assert.equal(run(`initialized`),true);
 assert.equal(run(`session.token`),'a'.repeat(64));
});

test('세션이 없고 구버전 서버가 401을 주면 그때만 기존 로그인 화면으로 폴백',async()=>{
 const {log,run}=setupFixture({api:async()=>{throw Object.assign(Error('invalid_credentials'),{status:401});}});
 await run(`setup()`);
 assert.deepEqual(types(log),['status','connecting','saveSession','authScreen']);
 assert.equal(run(`session`),null);
});

test('만료된 세션은 지우고 바로 무비번 로그인으로 이어감',async()=>{
 const {log,run}=setupFixture({api:async()=>token(),stored:{session:{token:'old',expires:1},meta:{rev:3,base:[],pending:null}}});
 await run(`setup()`);
 assert.deepEqual(types(log),['saveSession','status','connecting','saveSession','gate']);
 assert.equal(log[0].token,undefined);
 assert.equal(run(`session.token`),'a'.repeat(64));
});
