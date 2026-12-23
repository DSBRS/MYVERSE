const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X 게시 상세 답글 입력창·댓글 일괄 추가 숨김 — v66
// 보기 모드(ui.edit=false)에서는 게시물과 실제 답글만 깔끔하게 보이고,
// 수정(편집) 모드(ui.edit=true, 연필 버튼)에서만 답글 입력창과 댓글 일괄 추가가 나타난다.

function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
IMG.ph='data:image/png;base64,AA';
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'gomdori',nick:'도리',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'luna_fan',nick:'루나팬',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{};
ui.tab='x';ui.view=null;ui.rt=null;ui.edit=false;`);
 return {run,elements};
}

const T=run=>run(`new Date(2026,10,21,13,30,0,0).getTime()`);
const post=(run,imgs)=>({id:'p1',platform:'x',author:'gomdori',body:'궁금해하시는 분들이 많아서... ㅎㅎ\n\n저 결혼해요 🤍',time:T(run),
 comments:[{a:'gomdori',t:'축하해요',re:-1,time:T(run)+90000},{a:'luna_fan',t:'너무 예뻐요',re:-1,time:T(run)+180000}],
 imgs,likes:68426,views:2846240,rt:28642});

test('보기 모드(ui.edit=false)의 X 게시 상세에는 답글 입력창과 댓글 일괄 추가가 없고 실제 답글이 바로 이어진다',()=>{
 const f=fixture();
 const p=post(f.run,[{n:1,desc:'사진 1',img:null},{n:2,desc:'사진 2',img:null},{n:3,desc:'사진 3',img:null}]);
 const detail=f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.edit=false;ui.view={t:'post',id:'p1'};return xView(W())})()`);
 // 게시물과 상세 메타 줄은 그대로
 assert.ok(detail.includes('class="xp xp-dt"'));
 assert.ok(detail.includes('class="xp-meta"'));
 assert.ok(detail.includes('저 결혼해요'));
 // 답글 입력창(컴포저)이 통째로 숨는다
 assert.ok(!detail.includes('id=cx_t'));
 assert.ok(!detail.includes('id=cx_new'));
 assert.ok(!detail.includes('id=cx_newnick'));
 assert.ok(!detail.includes('id=cx_acc'));
 assert.ok(!detail.includes(`sendCm('p1','x')`));
 assert.ok(!detail.includes('data-composer-key'));
 assert.ok(!detail.includes('답글 게시하기'));
 assert.ok(!detail.includes('class=cpz'));
 // 댓글 일괄 추가 버튼도 숨는다
 assert.ok(!detail.includes('댓글 일괄 추가'));
 assert.ok(!detail.includes(`bcOpen('p1')`));
 assert.ok(!detail.includes('class=bc-bar'));
 // 실제 답글 두 개가 게시물 상세 메타 줄 바로 아래에 나란히 보인다
 const meta=detail.indexOf('class="xp-meta"'),r1=detail.indexOf('축하해요'),r2=detail.indexOf('너무 예뻐요');
 assert.ok(meta>=0&&r1>meta&&r2>r1,'답글은 게시물 아래에 바로 이어져야 해요');
 assert.ok(!detail.slice(meta,r1).includes('bc-bar'));
});

test('수정(편집) 모드(ui.edit=true)의 X 게시 상세에는 전체 답글 입력창과 댓글 일괄 추가가 보인다',()=>{
 const f=fixture();
 const p=post(f.run,[]);
 const edit=f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.edit=true;ui.view={t:'post',id:'p1'};return xView(W())})()`);
 // 전체 컴포저: 계정 선택·새 아이디(선택)·닉네임(선택)·입력창·멘션 칩·답글 버튼
 assert.ok(edit.includes('class=cpz'));
 assert.ok(edit.includes('data-composer-key="p1:-1"'));
 assert.ok(edit.includes('id=cx_acc'));
 assert.ok(edit.includes('id=cx_new placeholder="새 아이디(선택)"'));
 assert.ok(edit.includes('id=cx_newnick placeholder="닉네임(선택)"'));
 assert.match(edit,/<textarea id=cx_t[^>]*placeholder="답글 게시하기"/);
 assert.ok(edit.includes(`sendCm('p1','x')`));
 assert.ok(edit.includes('class=mn')||edit.includes(`ins('@gomdori ')`),'멘션 칩이 있어야 해요');
 assert.ok(edit.includes(`ins('@gomdori ')`));
 assert.ok(edit.includes(`ins('@luna_fan ')`));
 assert.ok(edit.includes('>답글</button>'));
 // 댓글 일괄 추가 버튼도 함께 보인다
 assert.ok(edit.includes('class=bc-bar'));
 assert.ok(edit.includes('댓글 일괄 추가'));
 assert.ok(edit.includes(`bcOpen('p1')`));
 // 게시물 → 입력창 → 댓글 일괄 추가 → 실제 답글 순서
 const comp=edit.indexOf('class=cpz'),bar=edit.indexOf('class=bc-bar'),reply=edit.indexOf('축하해요');
 assert.ok(comp>0&&bar>comp&&reply>bar,'편집 모드에서는 게시물 아래 입력창·댓글 일괄 추가·답글이 순서대로 이어져야 해요');
 // 다시 보기 모드로 돌리면 두 요소가 모두 사라진다
 const view=f.run(`(()=>{ui.edit=false;return xView(W())})()`);
 assert.ok(!view.includes('class=cpz'));
 assert.ok(!view.includes('class=bc-bar'));
 assert.ok(!view.includes('댓글 일괄 추가'));
 assert.ok(view.includes('축하해요'));
});

test('편집 모드에서 답글을 올리면 저장되고, 보기 모드에서 새 답글이 바로 아래에 보인다',()=>{
 const f=fixture();
 const p=post(f.run,[]);
 f.run(`W().posts=[${JSON.stringify(p)}];ui.edit=true;ui.view={t:'post',id:'p1'};`);
 for(const [id,value] of Object.entries({cx_t:'수고했어요',cx_new:'',cx_acc:'gomdori',cx_newnick:''}))f.elements[id]={value};
 f.run(`sendCm('p1','x')`);
 assert.equal(f.run(`FP('p1').comments.length`),3);
 assert.equal(f.run(`FP('p1').comments[2].t`),'수고했어요');
 f.run('ui.edit=false');
 const view=f.run(`xView(W())`);
 assert.ok(view.includes('수고했어요'));
 assert.ok(!view.includes('id=cx_t'));
 assert.ok(!view.includes('댓글 일괄 추가'));
});

test('X 타임라인은 편집 모드에서도 답글 입력창·댓글 일괄 추가를 그리지 않는다',()=>{
 const f=fixture();
 const p=post(f.run,[]);
 const tl=f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.edit=true;ui.view=null;return xView(W())})()`);
 assert.ok(tl.includes('data-xview="timeline"'));
 assert.ok(!tl.includes('id=cx_t'));
 assert.ok(!tl.includes('댓글 일괄 추가'));
});
