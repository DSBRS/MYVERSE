const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function fixture(){
 const listeners={},frames=new Map(),timers=new Map();let counter=0,timerId=0,resize;
 let clock=1000;const context={console,Date:class extends Date{static now(){return clock}},setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)};
 const win={scrollY:0,addEventListener:(type,fn)=>(listeners[type]??=[]).push(fn),scrollTo:({top})=>win.scrollY=Math.max(0,top)};
 const node=(id,top,height=100)=>({dataset:{scrollKey:id},position:top,height,closest:()=>null,getBoundingClientRect(){return {top:this.position-win.scrollY,bottom:this.position+this.height-win.scrollY,height:this.height}},matches:()=>false,querySelector:()=>null,querySelectorAll:()=>[]});
 const root={querySelector:()=>null,children:[],forms:[],images:[],querySelectorAll(selector){if(selector==='[data-scroll-key]')return this.children;if(selector==='[data-composer-key]')return this.forms;if(selector==='img')return this.images;return []}};
 const history={state:null,scrollRestoration:'auto',entries:[],index:-1,
 replaceState(state){this.state=state;if(this.index<0)this.index=0;this.entries[this.index]=state;},
 pushState(state){this.state=state;this.entries.splice(++this.index);this.entries[this.index]=state;},
 back(){if(this.index>0){this.state=this.entries[--this.index];for(const fn of listeners.popstate||[])fn({state:this.state});}}
 };
 Object.assign(context,{window:win,history,document:{getElementById:id=>id==='app'?root:null,querySelector:()=>null},ResizeObserver:class{constructor(fn){resize=fn}observe(){}disconnect(){}},requestAnimationFrame:fn=>{frames.set(++counter,fn);return counter},cancelAnimationFrame:id=>frames.delete(id)});
 vm.createContext(context);vm.runInContext(`const S={cur:'A',worlds:[{id:'A',posts:['one','other','video','tweet','article'].map(id=>({id}))},{id:'B',posts:[]}]};const ui={tab:'cm',view:null};const hash=s=>s;`,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 const nodes=new Map();
 function screen(){const k=run('JSON.stringify([S.cur,ui.tab,ui.view?.id||null])');if(!nodes.has(k))nodes.set(k,[node('post1',0),node('post2',400),node('post3',800)]);return nodes.get(k)}
 context.render=()=>{const old=run('viewState.before()');root.children=screen();win.scrollY=Math.min(win.scrollY,100);context.old=old;run('viewState.after(old)')};
 context.render();
 return {run,win,root,history,node,advance:ms=>clock+=ms,render:context.render,event:(t)=>{for(const fn of listeners[t]||[])fn({})},resize:()=>resize(),
  key:()=>run('JSON.stringify([S.cur,ui.tab,ui.view?.id||null])'),
  setScreen(k,children){nodes.set(k,children)},
  flush(){const f=Array.from(frames.values());frames.clear();for(const fn of f)fn()},
  timers(){const f=Array.from(timers.values());timers.clear();for(const fn of f)fn()}};
}
test('목록 → 상세는 최상단, 뒤로 가기는 기존 목록의 정확한 위치',()=>{
 const f=fixture();f.win.scrollY=850;f.run('ui.view={id:"one"}');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=480;f.run('viewState.back()');assert.equal(f.win.scrollY,850);
 f.run('ui.view={id:"other"}');f.render();assert.equal(f.win.scrollY,0);
});
test('같은 상세 화면을 다시 그려도 댓글 위치 유지',()=>{
 const f=fixture();f.run('ui.view={id:"one"}');f.render();f.win.scrollY=450;f.render();f.flush();assert.equal(f.win.scrollY,450);
});
test('viewState.top()은 맨 위로 가고 다시 그리거나 이미지가 늦게 로드돼도 맨 위 유지',()=>{
 const f=fixture();f.run('ui.tab="ad"');f.render();f.win.scrollY=860;f.event('touchstart');
 f.render();f.flush();assert.equal(f.win.scrollY,860);
 f.run('viewState.top()');assert.equal(f.win.scrollY,0);
 f.render();f.flush();assert.equal(f.win.scrollY,0);
 f.root.children[1].position+=300;f.resize();f.flush();assert.equal(f.win.scrollY,0);
});
test('탭과 세계관별 위치 분리',()=>{
 const f=fixture();f.win.scrollY=820;f.run('ui.tab="ig"');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=420;f.run('S.cur="B"');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=50;f.run('S.cur="A"');f.render();assert.equal(f.win.scrollY,420);
 f.run('ui.tab="cm"');f.render();assert.equal(f.win.scrollY,820);
});
test('이미지 로딩으로 앞쪽 높이가 바뀌면 같은 게시물의 화면 위치 유지',()=>{
 const f=fixture();f.win.scrollY=420;f.render();f.flush();assert.equal(f.win.scrollY,420);
 f.root.children[1].position+=300;f.resize();f.flush();assert.equal(f.win.scrollY,720);
 assert.equal(f.root.children[1].getBoundingClientRect().top,-20);
});
test('사용자가 스크롤을 시작하면 자동 보정 중단',()=>{
 const f=fixture();f.win.scrollY=450;f.render();f.event('touchstart');f.win.scrollY=700;
 f.root.children[1].position+=300;f.resize();f.flush();assert.equal(f.win.scrollY,700);
});
test('목록뿐 아니라 채널에서 열었던 영상도 뒤로 가기로 원위치',()=>{
 const f=fixture();f.run('ui.tab="yt";ui.view={t:"ch",id:"channel"};ui.ct="vids"');f.render();f.win.scrollY=850;
 f.run('ui.view={t:"vid",id:"video"}');f.render();assert.equal(f.win.scrollY,0);
 f.run('viewState.back()');assert.equal(f.win.scrollY,850);assert.equal(f.run('ui.view.id'),'channel');assert.equal(f.run('ui.ct'),'vids');
});
test('M SPORTS 인용 기사에서 원래 SNS 상세 위치로 복귀',()=>{
 const f=fixture();f.run('ui.tab="x";ui.view={t:"post",id:"tweet"}');f.render();f.win.scrollY=450;
 f.run('ui.tab="ms";ui.view={t:"ms",id:"article"}');f.render();assert.equal(f.win.scrollY,0);
 f.run('viewState.back()');assert.equal(f.run('ui.tab'),'x');assert.equal(f.win.scrollY,450);
});
test('스크롤 및 화면 이동이 저장된 세계관·게시물을 수정하지 않음',()=>{
 const f=fixture(),before=f.run('JSON.stringify(S.worlds)');f.win.scrollY=800;f.run('ui.tab="ms"');f.render();f.run('viewState.back()');assert.equal(f.run('JSON.stringify(S.worlds)'),before);
});
// Real production renderers, no edit mode, with a small isolated world.
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function comments(){
 const elements={};const c=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},document:{getElementById:id=>elements[id]||null},viewState:{clearComposer(){},focusReply(){},reveal(id){this.revealed=id}}});
 vm.runInContext(app,c);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),c);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),c);const run=s=>vm.runInContext(s,c);
 run(`const world=mkWorld('test');S={cur:world.id,worlds:[world]};world.accounts=[{id:'alice',nick:'앨리스'},{id:'bob',nick:'밥'}];const ch=getCh(world,'channel');world.posts=[{id:'p',ch:ch.id,platform:'cm',comments:[{a:'alice',t:'parent',re:-1,time:1},{a:'bob',t:'reply',re:0,time:2}],body:'body',imgs:[],msComments:true}];save=()=>{};render=()=>{};`);
 return {run,elements};
}
for(const mode of ['ig','x','cm','yt'])test(`${mode}: 편집 모드 없이 댓글·답글 및 대댓글 작성 가능`,()=>{
 const {run,elements}=comments();
 assert.ok(run(`(${JSON.stringify(mode)}==='yt'?cmpzY(FP('p'),W()):cmpz(FP('p'),W(),${JSON.stringify(mode)})).includes('id=cx_t')`));
 run('ui.rt={pid:"p",i:1}');assert.ok(run(`replyBox(FP('p'),W(),1,${JSON.stringify(mode)}).includes('id=cx_t')`));
 assert.equal(run(`(${JSON.stringify(mode)}==='yt'?cmpzY(FP('p'),W()):cmpz(FP('p'),W(),${JSON.stringify(mode)}))`),'');
 for(const [id,value] of Object.entries({cx_t:'new reply',cx_nick:'앨리스',cx_club:'',cx_new:'',cx_acc:'alice',yn:'',ya:'alice'}))elements[id]={value};
 run(mode==='yt'?"sendYt('p')":`sendCm('p',${JSON.stringify(mode)})`);
 assert.equal(run("FP('p').comments.length"),3);assert.equal(run("FP('p').comments[2].re"),1);assert.equal(run("FP('p').comments[2].t"),'new reply');assert.equal(run('ui.edit'),undefined);
});
test('M SPORTS: 일반 상태에서 계정 선택·대댓글 작성창 표시',()=>{
 const {run}=comments();run('ui.msReply=1');const markup=run("msComments(FP('p'),W())");
 assert.match(markup,/name=account/);assert.match(markup,/앨리스/);assert.equal((markup.match(/id=ms-comment /g)||[]).length,1);assert.match(markup,/bob님에게 답글/);
});

test('읽는 중 스크롤이 끝난 뒤 늦게 로딩된 이미지도 보정',()=>{
 const f=fixture();f.event('touchstart');f.win.scrollY=420;f.event('scroll');f.flush();
 f.advance(300);f.root.children[1].position+=250;f.resize();f.flush();assert.equal(f.win.scrollY,670);
});
test('좋아요로 다시 렌더링해도 작성 중인 댓글과 선택 계정 보존',()=>{
 const f=fixture();
 const controls=[{id:'cx_t',name:'',value:'작성 중인 답글',tagName:'TEXTAREA'},{id:'cx_acc',name:'',value:'bob',tagName:'SELECT',options:[{value:'alice'},{value:'bob'}]}];
 f.root.forms=[{dataset:{composerKey:'post:reply1'},querySelectorAll:()=>controls}];
 f.run('viewState.before()');controls[0].value='';controls[1].value='alice';f.run('viewState.after()');
 assert.equal(controls[0].value,'작성 중인 답글');assert.equal(controls[1].value,'bob');
});
test('삭제된 게시물로 브라우저 뒤로 가기 시 목록으로 복귀',()=>{
 const f=fixture();f.run('ui.view={id:"one"}');f.render();f.run('S.worlds[0].posts=[];ui.view=null');f.render();f.run('viewState.back()');assert.equal(f.run('ui.view'),null);
});

test('유튜브 타임라인 클릭은 장면만 변경하고 스크롤 이동을 요청하지 않음',()=>{
 const {run}=comments();
 run(`FP('p').platform='yt';FP('p').title='영상';FP('p').len='2:00';FP('p').tl=[{t:'00:00',title:'시작',desc:'첫 장면',lines:[],ix:[]},{t:'01:00',title:'다음 장면',desc:'두 번째 장면',lines:[],ix:[]}];ui.tab='yt';ui.view={t:'vid',id:'p'};ui.tl=0;let renders=0;render=()=>renders++;`);
 const markup=run(`vidView(W(),FP('p'))`);
 const handler=markup.match(/onclick="(selectYtScene\([^"]*,1\))"/)[1];
 run(handler);
 assert.equal(run('viewState.revealed'),undefined);assert.equal(run('ui.tl'),1);assert.equal(run('renders'),1);assert.equal(run('ui.view.id'),'p');
 assert.match(run(`vidView(W(),FP('p'))`),/두 번째 장면/);
});
test('같은 영상의 타임라인을 선택하고 이미지 높이가 바뀌어도 위치 보존',()=>{
 const f=fixture();f.run('ui.tab="yt";ui.view={t:"vid",id:"video"}');f.render();
 f.win.scrollY=420;f.run('ui.tl=1');f.render();assert.equal(f.win.scrollY,420);
 f.root.children[1].position+=180;f.resize();f.flush();assert.equal(f.win.scrollY,600);
});

test('챕터를 화면 상단 아래로 이동하고 이미지 지연 로딩에도 고정',()=>{
 const f=fixture();f.win.scrollY=120;f.run('viewState.reveal("post3")');assert.equal(f.win.scrollY,748);
 f.root.children[2].position+=200;f.resize();f.flush();assert.equal(f.win.scrollY,948);
});
test('이야기 읽기에서 커뮤니티 게시글로 갔다가 뒤로 가면 에피소드와 스크롤 위치 복원',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1",no:"01",title:"첫 이야기"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');f.render();
 f.win.scrollY=900;
 f.run('ui.tab="cm";ui.view={id:"one"}');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=300;
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep1');assert.equal(f.win.scrollY,900);
});
test('삭제된 에피소드의 화면으로는 뒤로 가기 복원하지 않음',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');f.render();
 f.run('ui.tab="cm";ui.view={id:"one"}');f.render();
 f.run('S.worlds[0].episodes=[]');f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view'),null);
});
test('이야기에서 유튜브 영상으로 갔다가 뒤로 가면 에피소드와 스크롤 위치 복원',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1",no:"01",title:"첫 이야기"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');f.render();
 f.win.scrollY=900;
 f.run('ui.tab="yt";ui.view={t:"vid",id:"video"}');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=200;
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep1');assert.equal(f.win.scrollY,900);
});
test('이야기에서 유튜브 커뮤니티 글로 갔다가 뒤로 가면 에피소드와 스크롤 위치 복원',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep2",no:"02",title:"둘째 이야기"}];ui.tab="story";ui.view={t:"ep",id:"ep2"}');f.render();
 f.win.scrollY=760;
 f.run('ui.tab="yt";ui.view={t:"ytc",id:"article"}');f.render();assert.equal(f.win.scrollY,0);
 f.win.scrollY=120;
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep2');assert.equal(f.win.scrollY,760);
});
test('이야기에서 인스타 게시물 상세로 갔다가 뒤로 가면 에피소드와 스크롤 위치 복원',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1",no:"01",title:"첫 이야기"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');f.render();
 f.win.scrollY=900;
 f.run('ui.epBack={ep:"ep1",card:"one"};ui.tab="ig";ui.view={t:"igpost",id:"one"}');f.render();assert.equal(f.win.scrollY,0);
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep1');assert.equal(f.win.scrollY,900);
 assert.equal(f.run('ui.epBack'),null);
});
test('인스타 상세에서 프로필로 갔다가 뒤로 가면 상세 화면으로 복귀',()=>{
 const f=fixture();
 f.run('ui.tab="ig";ui.view={t:"igpost",id:"one"}');f.render();
 f.win.scrollY=400;
 f.run('ui.view={t:"prof",id:"alice"}');f.render();assert.equal(f.win.scrollY,0);
 f.run('viewState.back()');
 assert.equal(f.run('ui.view.t'),'igpost');assert.equal(f.run('ui.view.id'),'one');assert.equal(f.win.scrollY,400);
});
test('브라우저 기록이 없어도 읽던 이야기의 카드 위치로 돌아감',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1",no:"01"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');
 f.setScreen(f.key(),[f.node('epcard:one',0,60),f.node('epcard:other',1200,400)]);
 f.render();
 f.win.scrollY=700;
 f.run('ui.epBack={ep:"ep1",card:"other"};ui.tab="ig";ui.view={t:"igpost",id:"one"}');f.render();
 f.run('history.state=null');
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep1');
 assert.equal(Math.round(f.root.children[1].getBoundingClientRect().top),52);
 assert.equal(f.run('ui.epBack'),null);
});
test('브라우저 뒤로 가기가 응답하지 않아도 잠시 뒤 이야기로 복귀',()=>{
 const f=fixture();
 f.run('S.worlds[0].episodes=[{id:"ep1"}];ui.tab="story";ui.view={t:"ep",id:"ep1"}');f.render();
 f.run('ui.epBack={ep:"ep1",card:"post2"};ui.tab="ig";ui.view={t:"igpost",id:"one"}');f.render();
 f.history.back=()=>{};
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'ig');
 f.timers();
 assert.equal(f.run('ui.tab'),'story');assert.equal(f.run('ui.view.id'),'ep1');
 assert.equal(f.run('ui.epBack'),null);
});
test('이야기가 사라졌으면 이야기 복귀 폴백을 쓰지 않음',()=>{
 const f=fixture();
 f.run('ui.epBack={ep:"gone",card:"post1"};ui.tab="ig";ui.view={t:"igpost",id:"one"}');f.render();
 f.run('history.state=null');
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'ig');assert.equal(f.run('ui.view'),null);
});
