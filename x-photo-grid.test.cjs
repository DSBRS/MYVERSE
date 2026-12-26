const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X(트위터) 3장 사진 레이아웃·게시 상세 화면 구분 — v65
const DESC1='루나 래빗츠 34번 유니폼을 입은 이도하와 아렌 브루인스 유니폼을 입은 한유주가 서로 마주 보며 웃는 웨딩사진. 이도하의 인스타그램에 게시된 두 번째 사진과 동일한 사진';
const DESC2='탁시도를 입은 이도하와 웨딩드레스를 입은 한유주가 손을 잡고 웃는 사진. 이도하의 인스타그램 첫 번째 사진과 동일한 사진';
const DESC3='이도하의 어깨에 기대어 부케를 들고 웃는 한유주와 유주의 머리에 입을 맞추는 이도하의 사진';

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
 {id:'gomdori',nick:'도리',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{};
ui.tab='x';ui.view=null;ui.rt=null;ui.edit=false;`);
 return {run,elements};
}
const T=run=>{const v=run(`new Date(2026,10,21,13,30,0,0).getTime()`);return v};
const post=(run,imgs,time)=>({id:'p1',platform:'x',author:'gomdori',body:'궁금해하시는 분들이 많아서... ㅎㅎ\n\n저 결혼해요 🤍',time:time??T(run),comments:[{a:'gomdori',t:'축하해요',re:-1,time:(time??T(run))+90000}],imgs,likes:68426,views:2846240,rt:28642});

test('3장 사진은 g3 레이아웃: 왼쪽 첫 칸이 두 줄을 차지하고 오른쪽 두 칸이 위아래로 쌓이며 빈 네 번째 칸이 없다',()=>{
 const f=fixture();
 const p=post(f.run,[{n:1,desc:DESC1,img:null},{n:2,desc:DESC2,img:null},{n:3,desc:DESC3,img:null}]);
 const h=f.run(`(()=>{const p=${JSON.stringify(p)};return xims(p)})()`);
 assert.match(h,/^<div class="xg n3 g3">/);
 assert.equal((h.match(/class="slot /g)||[]).length,3,'슬롯은 정확히 3개여야 해요(빈 4번째 칸 없음)');
 assert.equal((h.match(/<div class=ph>/g)||[]).length,3);
 assert.doesNotMatch(h,/many/);
 for(const d of [DESC1,DESC2,DESC3])assert.ok(h.includes(d),'장면 묘사가 그대로 들어가야 해요');
 // 3장은 왼쪽 칸이 두 줄(1/3)을 차지하고, 2줄 트랙이라 빈 칸이 생기지 않는다.
 assert.ok(html.includes('.xg.g3>.slot:first-child{grid-row:1/3}'));
 assert.ok(html.includes('.xg.n3{grid-template-rows:1fr 1fr;aspect-ratio:16/10}'));
 assert.ok(html.includes('.xg{display:grid;gap:2px;border-radius:14px;overflow:hidden;margin-top:8px;border:1px solid var(--ln);grid-auto-rows:1fr}'));
});

test('1·2·4장도 각자 맞는 격자와 비율로 그려지고 5장 이상은 many로 예전 흐름을 탄다',()=>{
 const f=fixture();
 const mk=n=>Array.from({length:n},(_,k)=>({n:k+1,desc:'사진 '+(k+1),img:null}));
 const cases=[[1,'n1 g1',1],[2,'n2 g2',2],[4,'n4 g4',4]];
 for(const [count,cls,slots] of cases){
  const h=f.run(`(()=>{const p=${JSON.stringify(post(f.run,mk(count)))};return xims(p)})()`);
  assert.ok(h.startsWith(`<div class="xg ${cls}">`),count+'장: '+h.slice(0,40));
  assert.equal((h.match(/class="slot /g)||[]).length,slots);
 }
 const many=f.run(`(()=>{const p=${JSON.stringify(post(f.run,mk(5)))};return xims(p)})()`);
 assert.match(many,/^<div class="xg n4 g4 many">/);
 assert.equal((many.match(/class="slot /g)||[]).length,5);
 assert.ok(html.includes('.xg.n1{grid-template-columns:1fr;aspect-ratio:16/9}'));
 assert.ok(html.includes('.xg.n2{aspect-ratio:2/1}'));
 assert.ok(html.includes('.xg.n4:not(.many){grid-template-rows:1fr 1fr;aspect-ratio:1/1}'));
});

test('사진 자리 표시는 타일 높이에 맞춰 줄이고 설명은 말줄임·keep-all로 넘치지 않는다',()=>{
 assert.ok(html.includes('.xg .ph{min-height:0;padding:8px 7px;gap:4px;font-size:11.5px;line-height:1.35}'));
 assert.ok(html.includes('.xg .ph>div{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all;overflow-wrap:anywhere;max-width:100%}'));
 assert.ok(html.includes('.xg.g3>.slot:first-child .ph>div{-webkit-line-clamp:4}'));
 assert.ok(html.includes('.xg.g3>.slot:not(:first-child) .ph{padding:5px 6px;gap:2px;font-size:10.5px;line-height:1.3}'));
 assert.ok(html.includes('.xg .slot img{width:100%;height:100%;object-fit:cover}'));
 assert.ok(html.includes('.xg:not(.many)>.slot{min-height:0;min-width:0;height:100%}'));
 // 실제 업로드한 사진(<img>)도 같은 격자 안에서 잘린다.
 const f=fixture();
 const p=post(f.run,[{n:1,desc:DESC1,img:'ph'},{n:2,desc:DESC2,img:'ph'},{n:3,desc:DESC3,img:'ph'}]);
 const h=f.run(`(()=>{const p=${JSON.stringify(p)};return xims(p)})()`);
 assert.equal((h.match(/<img src="data:image\/png;base64,AA">/g)||[]).length,3);
 assert.doesNotMatch(h,/<div class=ph>/);
});

test('X 게시 상세는 타임라인과 다른 xp-dt 마크업·전체 시각/조회수 줄을 갖고, 타임라인에는 없다',()=>{
 const f=fixture();
 const p=post(f.run,[{n:1,desc:DESC1,img:null},{n:2,desc:DESC2,img:null},{n:3,desc:DESC3,img:null}]);
 const detail=f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.view={t:'post',id:'p1'};return xView(W())})()`);
 const timeline=f.run(`(()=>{W().posts=[${JSON.stringify(p)}];ui.view=null;return xView(W())})()`);
 // 상세: 제목 '게시' + xp-dt + 구분선 있는 메타 줄
 assert.match(detail,/^<div class=top>.*<span class=g>게시<\/span><\/div>/s);
 assert.ok(detail.includes('class="xp xp-dt"'));
 assert.ok(detail.includes('data-xview="detail"'));
 assert.ok(detail.includes('class="xp-meta"'));
 assert.ok(detail.includes('<span class=xp-time>오후 1:30 · 2026. 11. 21.</span>'));
 assert.ok(detail.includes('<span class=xp-views>조회 284만</span>'));
 // 타임라인: xp만, 메타 줄 없음, 조회수는 아이콘 줄에 그대로
 assert.ok(timeline.includes('class="xp" data-xview="timeline"'));
 assert.ok(!timeline.includes('xp-dt'));
 assert.ok(!timeline.includes('xp-meta'));
 assert.ok(timeline.includes('2,846,240'));
 // v89: 실트위터처럼 상세는 메타 줄(시각·조회수) → 헤어라인 → 아이콘 줄(.xp-act) 순서다
 const actAt=detail.indexOf('class="row xp-act"'),metaAt=detail.indexOf('class="xp-meta"');
 assert.ok(actAt>=0&&metaAt>=0&&metaAt<actAt,'메타 줄은 아이콘 줄 위에 있어야 해요');
 // 상세에서는 조회수가 아이콘 줄이 아니라 메타 줄에 한 번만 나온다
 assert.ok(!detail.slice(metaAt,actAt).includes('2,846,240'));
 assert.ok(html.includes('.xp-meta{margin-top:12px;color:var(--mut);font-size:13px;line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}'));
 // 본문 글씨: 상세 16px, 타임라인 15px
 assert.ok(html.includes('.xp .xp-col>.pw{font-size:15px;line-height:1.5}'));
 assert.ok(html.includes('.xp.xp-dt .xp-col>.pw{font-size:16px;line-height:1.55;letter-spacing:-.003em}'));
 assert.ok(html.includes('.xp.xp-dt .xp-act{font-size:13px;margin-top:10px;padding:12px 0 10px;border-top:1px solid var(--ln)}'));
});

test('X 게시 상세는 보기 모드에서 댓글만 깔끔히 보이고, 수정(편집) 모드에서 답글 입력창·댓글 일괄 추가가 나타난다',()=>{
 const f=fixture();
 const p=post(f.run,[]);
 const detail=f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.edit=false;ui.view={t:'post',id:'p1'};return xView(W())})()`);
 // 댓글 수와 상세 열기 버튼
 assert.ok(detail.includes(`aria-label="댓글 쓰기" onclick="event.stopPropagation();ui.view={t:'post',id:'p1'};render()"`));
 assert.match(detail,/reply-action[^>]*>.*?<\/svg> 1<\/button>/s);
 // 좋아요 토글
 assert.ok(detail.includes(`tgl('p1')`));
 assert.ok(detail.includes(`ui.lkl='p1';render()`));
 // 보기 모드에서는 답글 입력창과 댓글 일괄 추가가 숨는다
 assert.ok(!detail.includes(`sendCm('p1','x')`));
 assert.ok(!detail.includes('id=cx_t'));
 assert.ok(!detail.includes('댓글 일괄 추가'));
 // 기존 댓글은 게시물 아래에 그대로 보인다
 assert.ok(detail.includes('축하해요'));
 // 수정(편집) 모드에서는 답글 입력창과 댓글 일괄 추가가 보인다
 const edit=f.run(`(()=>{ui.edit=true;return xView(W())})()`);
 assert.ok(edit.includes(`sendCm('p1','x')`));
 assert.ok(edit.includes('id=cx_t'));
 assert.ok(edit.includes('댓글 일괄 추가'));
 assert.ok(edit.includes('축하해요'));
});

test('조회수는 상세 메타 줄에서 한국식 만 단위로 줄이고 1만 미만은 쉼표 숫자로 둔다',()=>{
 const f=fixture();
 assert.equal(f.run(`xViews(0)`),'0');
 assert.equal(f.run(`xViews(9999)`),'9,999');
 assert.equal(f.run(`xViews(10000)`),'1만');
 assert.equal(f.run(`xViews(68426)`),'6.8만');
 assert.equal(f.run(`xViews(2846240)`),'284만');
 assert.equal(f.run(`xViews(1234567)`),'123만');
 assert.equal(f.run(`xStamp(new Date(2026,10,21,13,30,0,0).getTime())`),'오후 1:30 · 2026. 11. 21.');
 assert.equal(f.run(`xStamp(new Date(2026,0,5,0,5,0,0).getTime())`),'오전 12:05 · 2026. 1. 5.');
});

test('X 사진 자리 표시(1·2·3·4장)는 타일 높이를 꽉 채워 아이콘·설명을 세로·가로 가운데 정렬한다 — v67',()=>{
 // .xg .slot>.ph가 height:100%로 타일 전체를 채우고 flex 가운데 정렬을 명시한다.
 assert.ok(html.includes('.xg .slot>.ph{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}'));
 assert.ok(html.includes('.ph{display:flex;flex-direction:column;align-items:center;justify-content:center;'));
 // 1·2·3·4장 모두 같은 .slot>.ph 자리 표시 구조를 쓴다.
 const f=fixture();
 const mk=n=>Array.from({length:n},(_,k)=>({n:k+1,desc:'사진 '+(k+1),img:null}));
 for(const count of [1,2,3,4]){
  const h=f.run(`(()=>{const p=${JSON.stringify(post(f.run,mk(count)))};return xims(p)})()`);
  assert.equal((h.match(/<div class=ph>/g)||[]).length,count,count+'장: 자리 표시 수');
  assert.equal((h.match(/class="slot /g)||[]).length,count,count+'장: 슬롯 수');
 }
 // 실제 이미지 타일은 그대로 cover로 타일을 꽉 채운다.
 assert.ok(html.includes('.xg .slot img{width:100%;height:100%;object-fit:cover}'));
});
