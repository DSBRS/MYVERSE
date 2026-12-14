const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'sync.mjs'),'utf8');

// 이름으로 함수 하나를 떼어 낸다(모듈 최상위 함수는 줄 맨 앞에서 닫힌다).
function grab(name){
 const start=source.indexOf('\nasync function '+name+'(');
 assert.ok(start>=0,name+' 함수를 찾지 못했습니다');
 const end=source.indexOf('\n}\n',start);
 return source.slice(start+1,end+2);
}
const CODE='a'.repeat(64);

function fixture({login}={}){
 const log=[],writes=[];
 const context=vm.createContext({
  console,JSON,
  api:async(path,options)=>{
   log.push({type:'api',path,code:options?.body?.code,token:options?.token});
   if(login)return login(options.body.code);
   return {token:'tok',expires:Math.floor(Date.now()/1000)+3600};
  },
  transact:async(store,writer)=>{
   const ops=[];
   const kv={put:(value,key)=>ops.push(['put',key,value]),delete:key=>ops.push(['delete',key])};
   writer({objectStore:()=>kv});
   writes.push(...ops);
  },
  saveSession:async()=>log.push({type:'saveSession'}),
  pushLog:entry=>log.push(entry),
  status:(message,kind)=>log.push({type:'status',message,kind}),
  report:e=>log.push({type:'report',message:e?.message}),
  authScreen:()=>log.push({type:'authScreen'})
 });
 vm.runInContext(`let busy=false,active=false,session,savedCode,initialized=true;\n`+
  [grab('rememberCode'),grab('forgetCode'),grab('signIn'),grab('loginSaved')].join('\n')+
  // gate는 실제 앱처럼 성공하면 active를 켠다(테스트 스크립트 안에서 대입해야 스크립트 스코프 변수가 바뀐다).
  '\ngate=async()=>{pushLog({type:\'gate\'});active=true;};',context);
 const run=expression=>vm.runInContext(expression,context);
 return {log,writes,run};
}
const types=log=>log.map(x=>x.type);

test('이전 로그인 코드로 계속하기는 저장된 코드로 바로 로그인한다',async()=>{
 const {log,writes,run}=fixture();
 run(`savedCode='${CODE}'`);
 await run(`loginSaved()`);
 const call=log.find(x=>x.type==='api');
 assert.equal(call.path,'/login');
 assert.equal(call.code,CODE);
 assert.equal(run(`session.token`),'tok');
 assert.deepEqual(types(log),['status','api','saveSession','gate']);
 assert.deepEqual(writes,[['put','last-code',CODE]]);
 assert.equal(run(`busy`),false);
});

test('로그인에 성공한 코드는 이 기기에 남겨 두어 다음부터 한 번에 로그인',async()=>{
 const {writes,run}=fixture();
 run(`savedCode='${CODE}'`);
 await run(`loginSaved()`);
 assert.deepEqual(writes,[['put','last-code',CODE]]);
 assert.equal(run(`savedCode`),CODE);
});

test('저장된 코드가 서버에서 거부되면 지우고 로그인 화면으로 돌아감',async()=>{
 const {log,writes,run}=fixture({login:()=>{throw Object.assign(Error('invalid_credentials'),{status:401});}});
 run(`savedCode='${CODE}'`);
 await run(`loginSaved()`);
 assert.equal(run(`savedCode`),undefined);
 assert.deepEqual(writes,[['delete','last-code']]);
 assert.equal(run(`session`),undefined);
 assert.deepEqual(types(log),['status','api','report','authScreen']);
 assert.equal(log.find(x=>x.type==='report').message,'invalid_credentials');
});

test('저장된 코드가 없으면 아무 요청도 보내지 않음',async()=>{
 const {log,run}=fixture();
 await run(`loginSaved()`);
 assert.deepEqual(log,[]);
});

test('로그인 중에는 이전 코드 버튼이 중복 요청을 만들지 않음',async()=>{
 const {log,run}=fixture();
 run(`savedCode='${CODE}';busy=true`);
 await run(`loginSaved()`);
 assert.deepEqual(log,[]);
});

test('로그인 화면은 저장된 코드가 있을 때만 한 번에 로그인 버튼을 보여 줌',()=>{
 assert.match(source,/\$\{savedCode\?`<button class=p onclick="mv\.loginSaved\(\)"/);
 assert.match(source,/savedCode\?`<button/);
 assert.match(source,/login,loginSaved,showPanel/);
});

test('직접 로그아웃하면 저장된 코드도 지우고, 세션 만료만으로는 남겨 둠',()=>{
 assert.match(source,/if\(revoke\)savedCode=undefined;/);
 assert.match(source,/if\(revoke\)await transact\(\['kv'\],tx=>tx\.objectStore\('kv'\)\.delete\('last-code'\)\);/);
 assert.match(source,/if\(revoke&&busy\)return;/);
});

test('로그인 화면에서 저장된 세션이 살아 있으면 다시 연결 버튼을 함께 제공',()=>{
 assert.match(source,/\$\{session\?'<button onclick="mv\.retryGate\(\)">저장된 로그인으로 다시 연결<\/button>':''\}/);
});
