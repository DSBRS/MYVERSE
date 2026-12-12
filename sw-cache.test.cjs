const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const scope='https://dsbrs.github.io/MYVERSE/';
function fixture({stored={},keys=['myverse-cloud-shell-v1','myverse-cloud-shell-other','other-app'],online=true}={}){
 const listeners={},calls={addAll:[],put:[],deleted:[],claimed:0,skipWaiting:0,fetch:[]};
 const cache=name=>({
  async addAll(reqs){calls.addAll.push(...reqs.map(r=>({url:r.url,cache:r.cache})))},
  async put(req,res){calls.put.push(String(req.url??req));if(name)stored[`${name} ${String(req.url??req)}`]=res},
  async match(req){return stored[`${name} ${String(req.url??req)}`]}
 });
 const context={
  console,URL,Request:class{constructor(url,init){this.url=new URL(url,scope).href;this.cache=init?.cache}},
  Response:{error:()=>({error:true,ok:false})},
  caches:{async open(name){return cache(name)},async keys(){return keys},async delete(name){calls.deleted.push(name);return true}},
  async fetch(request,init){calls.fetch.push({url:request.url,method:request.method,mode:request.mode,cache:init?.cache});
   if(!online)throw new TypeError('Failed to fetch');
   return {ok:true,url:request.url,clone(){return this}}},
  self:{registration:{scope},clients:{async claim(){calls.claimed++}},async skipWaiting(){calls.skipWaiting++},
   addEventListener(type,fn){(listeners[type]??=[]).push(fn)}}
 };
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8'),context);
 const fire=async(type,event)=>{for(const fn of listeners[type]||[])fn(event);if(event.promise)await event.promise;return event};
 const request=(url,mode='navigate',method='GET')=>({url:new URL(url,scope).href,mode,method});
 return {calls,stored,fire,request,run:s=>vm.runInContext(s,context)};
}
const install=async w=>w.fire('install',{waitUntil(p){this.promise=p}});
const activate=async w=>w.fire('activate',{waitUntil(p){this.promise=p}});
const fetchShell=async(w,req)=>{let response;await w.fire('fetch',{request:req,respondWith(p){response=p}});return response&&await response};
test('설치하면 새 버전이 대기하지 않고 바로 넘어가고 쉘은 HTTP 캐시를 건너뛰고 받아 둠',async()=>{
 const w=fixture();await install(w);
 assert.equal(w.calls.skipWaiting,1);
 assert.ok(w.calls.addAll.length>=12);
 assert.ok(w.calls.addAll.every(r=>r.cache==='reload'));
});
test('쉘 요청은 10분 HTTP 캐시를 우회해 서버에 재검증하고 응답을 캐시에 갱신',async()=>{
 const w=fixture();const res=await fetchShell(w,w.request('index.html'));
 assert.equal(res.ok,true);
 assert.deepEqual(w.calls.fetch.map(c=>[c.url,c.cache]),[[scope+'index.html','no-cache']]);
 assert.deepEqual(w.calls.put,[scope+'index.html']);
});
test('이동 요청도 같은 규칙으로 재검증',async()=>{
 const w=fixture();await fetchShell(w,w.request('./','navigate'));
 assert.deepEqual(w.calls.fetch.map(c=>c.cache),['no-cache']);
});
test('네트워크가 실패하면 받아 둔 쉘로 응답',async()=>{
 const w=fixture({online:false});
 w.stored[`${w.run('cacheName')} ${scope}index.html`]={ok:true,fromCache:true};
 const res=await fetchShell(w,w.request('index.html'));
 assert.equal(res.fromCache,true);
});
test('쉘 목록 밖 요청과 GET이 아닌 요청은 가로채지 않음',async()=>{
 const w=fixture();let handled=false;
 await w.fire('fetch',{request:w.request('api/story.json'),respondWith(){handled=true}});
 await w.fire('fetch',{request:w.request('index.html','cors','POST'),respondWith(){handled=true}});
 assert.equal(handled,false);assert.equal(w.calls.fetch.length,0);
});
test('활성화하면 이전 버전 캐시만 지우고 현재 버전은 남긴 뒤 제어를 넘겨받음',async()=>{
 const w=fixture();await activate(w);
 assert.deepEqual(w.calls.deleted,['myverse-cloud-shell-v1','myverse-cloud-shell-other']);
 assert.equal(w.calls.claimed,1);assert.match(w.run('cacheName'),/^myverse-cloud-shell-v\d+$/);
});
test('캐시 버전은 v12',()=>{
 assert.equal(fixture().run('cacheName'),'myverse-cloud-shell-v12');
});
