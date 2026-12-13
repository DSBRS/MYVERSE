const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const file=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=file.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function harness(){
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const document={getElementById:id=>id==='app'?app:null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){},classList:{toggle(){}}}};
 const context=vm.createContext({console,structuredClone,Date,setTimeout:()=>0,clearTimeout:()=>{},ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},alert(){},navigator:{},document});
 const mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async()=>{}};
 context.window.mv=mv;context.mv=mv;context.viewState={before:()=>[],after(){},back(){}};
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`const world=mkWorld('테스트');S={cur:world.id,worlds:[world]};world.posts=[];world.uploads=[];world.hashes=[];world.liked={};world.episodes=[];world.accounts=[];save=async()=>{}`);
 return {app,run};
}
test('동기화 배지는 관리 탭에서만 떠서 다른 화면의 버튼을 가리지 않음',()=>{
 const {app,run}=harness();
 for(const tab of ['ig','x','cm','eta','yt','ms','story']){
  run(`ui.tab='${tab}';ui.view=null;ui.story=null;render()`);
  assert.match(app.innerHTML,/<nav>/,tab);
  assert.doesNotMatch(app.innerHTML,/mv-dock/,tab);
  assert.doesNotMatch(app.innerHTML,/id=mv-dot/,tab);
 }
 run(`ui.tab='ad';ui.view=null;render()`);
 assert.match(app.innerHTML,/class=mv-dock/);
 assert.match(app.innerHTML,/id=mv-dot/);
 // 다른 탭으로 돌아가면 즉시 사라진다.
 run(`ui.tab='ig';render()`);
 assert.doesNotMatch(app.innerHTML,/mv-dock/);
 // 그리는 조건과 CSS는 그대로 두고 관리 탭에서만 그린다.
 assert.match(file,/ui\.tab=='ad'\?`<div class=mv-dock>\$\{mv\.badge\(\)\}<\/div>`:''/);
});
