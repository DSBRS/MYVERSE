const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');

// MYVERSE v89 — X(트위터) 게시 상세 화면 순서를 실제 트위터와 같게:
// 본문(사진·인용 포함) → `오후 1:30 · 2026. 11. 21. · 조회 284만` 시각·조회수 줄 → 헤어라인 → 댓글·알티·마음·공유 아이콘 줄 → 답글 입력창/댓글.
// 타임라인 카드(xp, l=1)는 건드리지 않는다.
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
const T=run=>run(`new Date(2026,10,21,13,30,0,0).getTime()`);
const post=(run,imgs,override)=>({id:'p1',platform:'x',author:'gomdori',body:'궁금해하시는 분들이 많아서... ㅎㅎ\n\n저 결혼해요 🤍',time:T(run),
 comments:[{a:'gomdori',t:'축하해요',re:-1,time:T(run)+90000}],imgs,likes:68426,views:2846240,rt:28642,...(override||{})});
const IMGS=[{n:1,desc:'사진 1',img:null},{n:2,desc:'사진 2',img:null},{n:3,desc:'사진 3',img:null}];
const detailOf=(f,p,edit=false)=>f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.edit=${edit};ui.view={t:'post',id:'p1'};return xView(W())})()`);
const timelineOf=(f,p)=>f.run(`(()=>{const p=${JSON.stringify(p)};W().posts=[p];ui.view=null;return xView(W())})()`);
const actSlice=d=>{const a=d.indexOf('class="row xp-act"');return d.slice(a,d.indexOf('</div>',a)+6)};

test('v89: X 게시 상세는 본문·사진 아래에 시각·조회수 줄이 먼저 오고, 그 아래 아이콘 줄, 그 아래 답글 순서다',()=>{
 const f=fixture();
 const detail=detailOf(f,post(f.run,IMGS));
 const bodyAt=detail.indexOf('저 결혼해요'),gridAt=detail.indexOf('class="xg'),metaAt=detail.indexOf('<div class="xp-meta"'),actAt=detail.indexOf('class="row xp-act"'),replyAt=detail.indexOf('축하해요');
 assert.ok(bodyAt>=0&&gridAt>=0&&metaAt>=0&&actAt>=0&&replyAt>=0);
 assert.ok(bodyAt<metaAt,'본문 다음에 메타 줄');
 assert.ok(gridAt<metaAt,'사진 격자도 메타 줄 위(본문 쪽)에 있어야 해요');
 assert.ok(metaAt<actAt,'메타 줄(날짜·조회수)은 아이콘 줄(댓글·알티·마음·공유) 위에 있어야 해요');
 assert.ok(actAt<replyAt,'아이콘 줄 다음에 답글이 이어져야 해요');
 // 아이콘 줄은 메타 줄 바로 뒤에 한 번만 나온다 (예전에는 아이콘 줄 다음에 메타 줄이 붙었다)
 assert.equal(detail.split('class="row xp-act"').length-1,1);
 assert.equal(detail.split('class="xp-meta"').length-1,1);
 // 메타 줄은 아이콘 줄 바로 위에 붙어 있다 (사이에 다른 블록 없음)
 const between=detail.slice(metaAt,detail.indexOf('<div class="row xp-act"'));
 assert.ok(between.startsWith('<div class="xp-meta"')&&between.trim().endsWith('</div>'));
 assert.ok(!between.includes('etb')&&!between.includes('reply-action'));
});

test('v89: 상세 메타 줄은 `오후 1:30 · 2026. 11. 21. · 조회 284만` 한 줄로 시각·날짜·조회수를 담는다 (스크린샷의 `오후 10:32 · 2026. 2. 27. · 조회 24`)',()=>{
 const f=fixture();
 const detail=detailOf(f,post(f.run,IMGS));
 const meta=detail.slice(detail.indexOf('<div class="xp-meta"'),detail.indexOf('<div class="row xp-act"'));
 assert.ok(meta.includes('<span class=xp-time>오후 1:30 · 2026. 11. 21.</span>'));
 assert.ok(meta.includes('<span class=xp-views>조회 284만</span>'));
 assert.equal(meta.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(),'오후 1:30 · 2026. 11. 21. · 조회 284만');
 // 사용자 스크린샷과 같은 작은 조회수
 const shot=detailOf(f,post(f.run,IMGS,{views:24}));
 const shotMeta=shot.slice(shot.indexOf('<div class="xp-meta"'),shot.indexOf('<div class="row xp-act"'));
 assert.equal(shotMeta.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim(),'오후 1:30 · 2026. 11. 21. · 조회 24');
});

test('v89: 상세 아이콘 줄은 댓글 → 알티 → 마음 → 공유 순서이고, 상세에서는 조회수 항목(눈 아이콘)이 빠진다',()=>{
 const f=fixture();
 const detail=detailOf(f,post(f.run,IMGS));
 const act=actSlice(detail);
 assert.equal((act.match(/<svg/g)||[]).length,4,'아이콘은 댓글·알티·마음·공유 4개');
 const replyAt=act.indexOf('aria-label="댓글 쓰기"'),rtAt=act.indexOf('28,642'),heartAt=act.indexOf(`tgl('p1')`),likeAt=act.indexOf('68,426'),shareAt=act.lastIndexOf('<svg');
 assert.ok(replyAt>=0&&rtAt>replyAt,'댓글 다음에 알티');
 assert.ok(heartAt>rtAt&&likeAt>heartAt,'알티 다음에 마음');
 assert.ok(shareAt>likeAt,'마음 다음에 맨 끝 공유');
 assert.ok(act.includes(' 1</button>'),'댓글 수');
 assert.ok(!act.includes('284만')&&!act.includes('2,846,240'),'상세 조회수는 아이콘 줄이 아니라 메타 줄에만 있어요');
});

test('v89: 헤어라인은 메타 줄과 아이콘 줄 사이에만 있다 — 아이콘 줄 border-top, 메타 줄은 여백만',()=>{
 assert.ok(html.includes('.xp.xp-dt .xp-act{font-size:13px;margin-top:10px;padding:12px 0 10px;border-top:1px solid var(--ln)}'));
 assert.ok(html.includes('.xp-meta{margin-top:12px;color:var(--mut);font-size:13px;line-height:1.45;word-break:keep-all;overflow-wrap:anywhere}'));
 assert.ok(!html.includes('.xp-meta{padding-top:10px;border-top'),'메타 줄 위쪽 구분선은 없어졌어요');
 assert.ok(!html.includes('padding-bottom:10px}.xp-meta'));
 const f=fixture();
 const detail=detailOf(f,post(f.run,IMGS));
 const actTag=detail.slice(detail.indexOf('class="row xp-act"'),detail.indexOf('>',detail.indexOf('class="row xp-act"')));
 assert.ok(!/margin-top|font-size|border-top/.test(actTag),'상세 아이콘 줄 여백·테두리는 CSS 규칙이 맡는다');
 assert.ok(detail.includes('color:var(--mut);"><button type=button class="l ab reply-action"'));
});

test('v89: 타임라인 카드는 그대로 — 메타 줄 없음, 조회수는 아이콘 줄에, 인라인 여백 유지',()=>{
 const f=fixture();
 const p=post(f.run,IMGS);
 const timeline=timelineOf(f,p);
 assert.ok(timeline.includes('class="xp" data-xview="timeline"'));
 assert.ok(!timeline.includes('xp-dt'));
 assert.ok(!timeline.includes('xp-meta'));
 assert.ok(!timeline.includes('오후 1:30 · 2026. 11. 21.'));
 assert.ok(timeline.includes('2,846,240'),'타임라인은 조회수를 아이콘 줄에 그대로 보여 줘요');
 assert.ok(timeline.includes('font-size:12px;margin-top:6px'));
 assert.ok(timeline.indexOf('class="row xp-act"')<timeline.indexOf('2,846,240'));
 assert.ok(timeline.indexOf('2,846,240')<timeline.indexOf('class="row xp-act"')+timeline.slice(timeline.indexOf('class="row xp-act"')).indexOf('</div>'));
});

test('v89: 메타 줄은 게시 상세 한 곳에서만 그려진다 — 다른 X 상세·스레드 마크업과 공유하지 않는다',()=>{
 // CSS 한 규칙 + xp()의 상세 분기 한 곳뿐
 assert.equal((html.match(/xp-meta/g)||[]).length,2);
 assert.equal((html.match(/data-xview="/g)||[]).length,1);
 assert.ok(html.includes('<span class=g>게시</span></div>`+xp(w,p)+(ui.edit?cmpz(p,w,\'x\')+bcBar(p):\'\')+xrep(p,w)}'),'게시 상세는 xp(w,p)를 타임라인과 같은 인자 없이 불러 상세 분기(!l)로 그린다');
 assert.ok(html.includes('det=!l'));
});

test('v89: 편집 모드에서도 메타 줄 → 아이콘 줄 → 답글 입력창 → 답글 순서다',()=>{
 const f=fixture();
 const edit=detailOf(f,post(f.run,IMGS),true);
 const metaAt=edit.indexOf('class="xp-meta"'),actAt=edit.indexOf('class="row xp-act"'),cpzAt=edit.indexOf('class=cpz'),inAt=edit.indexOf('id=cx_t'),replyAt=edit.indexOf('축하해요');
 assert.ok(metaAt>=0&&actAt>=0&&cpzAt>=0&&inAt>=0&&replyAt>=0);
 assert.ok(metaAt<actAt&&actAt<cpzAt&&cpzAt<inAt&&inAt<replyAt);
});

test('v89: 본문 글씨와 390px 모바일 여백 규칙은 그대로다',()=>{
 assert.ok(html.includes('.xp.xp-dt{padding:14px 16px 12px}'));
 assert.ok(html.includes('.xp.xp-dt b{font-size:15.5px}'));
 assert.ok(html.includes('.xp.xp-dt .xp-col>.pw{font-size:16px;line-height:1.55;letter-spacing:-.003em}'));
 assert.ok(html.includes('.xp .xp-col>.pw{font-size:15px;line-height:1.5}'));
});

test('v89: 서비스워커 캐시는 myverse-cloud-shell-v89, 전체 양식은 v89 기준이다',()=>{
 const f=fixture();
 assert.ok(sw.includes("const cacheName='myverse-cloud-shell-v89';"));
 assert.match(f.run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v89 기준\)\]/);
});
