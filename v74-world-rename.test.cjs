const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v74 — 세계관 이름 수정 (홈 세계관 시트 · 관리 탭)
// 이름만 바꾼다: w.id와 게시글·계정·DM·이야기·은행·구단·읽음 표시는 그대로 두고 save() → mv.writeState로 저장·동기화한다.
function fixture(){
 const store=new Map(),elements={},alerts=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage,alert:m=>alerts.push(m),navigator:{},document,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){},before:()=>[],after:()=>{}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 // 진짜 save()가 mv.writeState로 넘기는 스냅샷을 saved에 모은다(동기화 경로까지 확인).
 run(`saved=[];S={cur:'w',worlds:[{id:'w',name:'루나 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}]};
 mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
 ui.tab='home';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';`);
 const field=(id,value)=>{elements[id]={id,value:String(value),checked:false,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements,alerts,context,app};
}
const W=run=>JSON.parse(run('JSON.stringify(W())'));

test('홈 세계관 시트: 세계관마다 이름 수정 연필 버튼이 있고, 누르면 같은 시트가 이름 입력 폼으로 바뀐다',()=>{
 const {run,app}=fixture();
 run(`S.worlds.push({id:'w2',name:'두 번째 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]});render()`);
 // 홈 위젯의 세계관 알약을 누르면 세계관 시트가 열린다
 assert.ok(app.innerHTML.includes('onclick="homeWorldOpen()"'));
 run('homeWorldOpen()');
 assert.equal(run('ui.hws'),true);
 let h=app.innerHTML;
 assert.match(h,/role=dialog aria-modal=true aria-label="세계관 전환"/);
 assert.ok(h.includes('aria-label="루나 세계관 이름 수정"'));
 assert.ok(h.includes('aria-label="두 번째 세계관 이름 수정"'));
 assert.ok(h.includes(`worldRenameStart('w','home')`));
 assert.ok(h.includes(`worldRenameStart('w2','home')`));
 assert.ok(h.includes('class="hmw-pen"'));
 assert.ok(h.includes('class="hmw-row on"'));
 assert.ok(h.includes('homeSetWorld(\'w\')')&&h.includes('homeSetWorld(\'w2\')'));
 // 연필 → 같은 시트가 이름 수정 폼으로 바뀐다(prompt() 사용 안 함)
 run(`worldRenameStart('w','home')`);
 h=app.innerHTML;
 assert.match(h,/role=dialog aria-modal=true aria-label="세계관 이름 수정"/);
 assert.ok(h.includes('id="wr_name"'));
 assert.ok(h.includes('value="루나 세계관"'));
 assert.ok(h.includes('onsubmit="event.preventDefault();worldRenameSave()"'));
 assert.ok(h.includes('worldRenameCancel()'));
 assert.equal(run('ui.hws'),true);
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.wr)')),{id:'w',scope:'home',val:'루나 세계관'});
 // 취소하면 목록으로 돌아가고 이름은 그대로다
 run('worldRenameCancel()');
 h=app.innerHTML;
 assert.match(h,/aria-label="세계관 전환"/);
 assert.equal(run('ui.wr'),null);
 assert.equal(W(run).name,'루나 세계관');
});

test('세계관 이름 저장: 앞뒤·연속 공백을 정리해 w.name만 바꾸고 id·게시글·계정·DM·이야기·은행·구단·읽음 상태는 그대로 두며 save()로 저장한다',()=>{
 const {run,field,app}=fixture();
 run(`W().posts=[{id:'p1',platform:'ig',author:'hanyuna',body:'안녕',time:1,comments:[]}];
  W().accounts=[{id:'hanyuna',nick:'한유나'},{id:'seol',nick:'이설'}];
  W().episodes=[{id:'ep1',no:'01',title:'1화',body:'x',createdAt:1,updatedAt:1}];
  W().seen={ig:{hanyuna:1}};W().clubs[0].color='#123456';
  W().bank={accounts:[{id:'a1',name:'생활비 통장',baseBalance:1000}],txns:[{id:'t1',accountId:'a1',amount:-500,title:'커피',time:5}]};
  W().dms=[{id:'d1',members:['hanyuna','seol'],msgs:[]}];`);
 const before=W(run);
 run(`homeWorldOpen();worldRenameStart('w','home');render()`);
 field('wr_name','   새   루나   세계관  ');
 run('worldRenameSave()');
 const after=W(run);
 assert.equal(after.name,'새 루나 세계관');
 assert.equal(after.id,before.id);
 assert.equal(after.id,'w');
 assert.deepEqual(after.posts,before.posts);
 assert.deepEqual(after.accounts,before.accounts);
 assert.deepEqual(after.episodes,before.episodes);
 assert.deepEqual(after.seen,before.seen);
 assert.deepEqual(after.bank,before.bank);
 assert.deepEqual(after.clubs,before.clubs);
 assert.deepEqual(after.dms,before.dms);
 // save() → mv.writeState 로 새 이름이 넘어간다
 assert.equal(run('saved.length'),1);
 assert.equal(run('saved[0].worlds[0].name'),'새 루나 세계관');
 assert.equal(run('saved[0].worlds[0].id'),'w');
 // 저장 뒤 시트는 목록으로 돌아가고 새 이름과 완료 안내를 보여 준다
 assert.equal(run('ui.wr'),null);
 assert.equal(run('ui.wrDone'),'새 루나 세계관');
 assert.equal(run('ui.hws'),true);
 const h=app.innerHTML;
 assert.ok(h.includes('<span class="hmw-name">새 루나 세계관</span>'));
 assert.ok(h.includes('이름을 ‘새 루나 세계관’(으)로 바꿨어요'));
 // 홈 위젯의 세계관 알약도 즉시 새 이름이다
 assert.ok(h.includes('aria-label="세계관 전환"'));
 assert.ok(h.includes('새 루나 세계관'));
 // 시트를 닫으면 완료 안내도 정리된다
 run('homeWorldClose()');
 assert.equal(run('ui.hws'),false);
 assert.equal(run('ui.wrDone'),'');
 assert.ok(app.innerHTML.includes('<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">새 루나 세계관</span>'));
});

test('세계관 이름이 비어 있으면(공백만) 저장하지 않고 안내를 띄우며 입력값과 편집 상태를 유지한다',()=>{
 const {run,field,app}=fixture();
 run(`homeWorldOpen();worldRenameStart('w','home');render()`);
 field('wr_name','   ');
 run('worldRenameSave()');
 assert.equal(W(run).name,'루나 세계관');
 assert.ok(run('ui.wrMsg').includes('이름'));
 assert.equal(run('ui.wr.id'),'w');
 assert.equal(run('ui.wr.val'),'   ');
 assert.equal(run('saved.length'),0,'빈 이름은 저장하지 않는다');
 assert.ok(app.innerHTML.includes('role=alert'));
 assert.ok(app.innerHTML.includes('class="hmw-err"'));
 assert.match(app.innerHTML,/role=dialog aria-modal=true aria-label="세계관 이름 수정"/);
 assert.ok(app.innerHTML.includes('value="   "'),'잘못 입력한 값이 남아 있다');
 // 같은 편집 상태에서 제대로 된 이름을 넣으면 저장된다
 field('wr_name','  제대로 된 이름 ');
 run('worldRenameSave()');
 assert.equal(W(run).name,'제대로 된 이름');
 assert.equal(run('ui.wr'),null);
 assert.equal(run('ui.wrMsg'),'');
 assert.equal(run('saved.length'),1);
});

test('홈 세계관 시트에서 다른 세계관으로 전환하거나 닫으면 이름 수정 상태가 정리되고, 없는 세계관은 바꾸지 않는다',()=>{
 const {run}=fixture();
 run(`S.worlds.push({id:'w2',name:'두 번째 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]});
  homeWorldOpen();worldRenameStart('w','home');render()`);
 run(`homeSetWorld('w2')`);
 assert.equal(run('S.cur'),'w2');
 assert.equal(run('ui.hws'),false);
 assert.equal(run('ui.wr'),null);
 assert.equal(run('ui.wrDone'),'');
 // 없는 세계관 id는 무시
 run(`worldRenameStart('nope','home')`);
 assert.equal(run('ui.wr'),null);
 const n0=run('saved.length');
 run(`ui.wr={id:'nope',scope:'home',val:'x'};worldRenameSave()`);
 assert.equal(run('ui.wr'),null);
 assert.equal(W(run).name,'두 번째 세계관');
 assert.equal(run('saved.length'),n0,'없는 세계관은 저장하지 않는다');
});

test('관리 탭 세계관 영역: 이름 수정 버튼으로 현재 세계관 이름을 인라인에서 바꾸고, 빈 이름은 거부한다',()=>{
 const {run,field,app}=fixture();
 run(`ui.tab='ad';render()`);
 let h=app.innerHTML;
 assert.ok(h.includes('현재: 루나 세계관'));
 assert.ok(h.includes(`worldRenameStart('w','admin')`));
 assert.ok(h.includes('aria-label="현재 세계관 이름 수정"'));
 assert.ok(h.includes('>이름 수정</button>'));
 assert.equal(h.includes('id="wr_a_name"'),false);
 // 세계관 이름 수정 → 인라인 입력 행
 run(`worldRenameStart('w','admin')`);
 h=app.innerHTML;
 assert.ok(h.includes('id="wr_a_name"'));
 assert.ok(h.includes('value="루나 세계관"'));
 assert.ok(h.includes('onsubmit="event.preventDefault();worldRenameSave()"'));
 assert.equal(run('ui.wr.scope'),'admin');
 // 빈 이름 거부: 이름 유지·안내·입력값 유지
 field('wr_a_name','   ');
 run('worldRenameSave()');
 assert.equal(W(run).name,'루나 세계관');
 assert.ok(run('ui.wrMsg').includes('이름'));
 assert.ok(app.innerHTML.includes('class=wr-err'));
 assert.equal(run('saved.length'),0);
 assert.ok(app.innerHTML.includes('value="   "'));
 // 정상 저장 → 관리 탭의 현재 이름·선택 목록·홈 위젯이 모두 새 이름
 field('wr_a_name',' 루나 래빗츠 ');
 run('worldRenameSave()');
 assert.equal(W(run).name,'루나 래빗츠');
 assert.equal(W(run).id,'w');
 assert.equal(run('ui.wr'),null);
 h=app.innerHTML;
 assert.ok(h.includes('현재: 루나 래빗츠'));
 assert.ok(h.includes('selected>루나 래빗츠</option>'));
 assert.ok(h.includes('이름을 ‘루나 래빗츠’(으)로 바꿨어요'));
 assert.equal(run('saved.length'),1);
 assert.equal(run('saved[0].worlds[0].name'),'루나 래빗츠');
 // 버튼을 다시 누르면 편집 취소
 run(`worldRenameStart('w','admin')`);
 assert.equal(run('ui.wr.scope'),'admin');
 run(`worldRenameStart('w','admin')`);
 assert.equal(run('ui.wr'),null);
 // 세계관을 바꾸면 이름 수정 상태가 정리된다
 run(`worldRenameStart('w','admin');S.worlds.push({id:'w2',name:'둘째',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]});render()`);
 assert.equal(run('ui.wr.scope'),'admin');
 run(`ui.wr=null;ui.wrMsg='';ui.wrDone='';S.cur='w2';ui.view=null;render()`);
 assert.ok(app.innerHTML.includes('현재: 둘째'));
});

test('view-state는 화면을 옮길 때 세계관 이름 수정 상태를 정리한다',()=>{
 const vs=fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8');
 assert.ok(vs.includes("ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone=''"));
 assert.ok(vs.includes("ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null"));
 const src=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.ok(src.includes('function homeWorldOpen(){ui.hws=true;ui.wr=null;ui.wrMsg=\'\';ui.wrDone=\'\';render()}'));
 assert.equal(src.includes('window.prompt'),false,'이름 수정에 window.prompt()를 쓰지 않는다');
 assert.equal(/prompt\s*\(\s*['"`]/.test(src),false,'prompt() 대신 페이지 안 입력을 쓴다');
});
