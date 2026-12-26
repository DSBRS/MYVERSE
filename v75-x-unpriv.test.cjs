const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v75 — X 비계 해제일(공개 전환) · 글별 잠금 덮어쓰기 · 프로필 팔로워/팔로잉
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`globalThis.__T=(y,m,d,h,mi)=>new Date(y,m-1,d,h||0,mi||0).getTime();
saved=[];rendered=[];
const w=mkWorld('테스트');w.id='w';w.hashes=[];w.uploads=[];w.liked={};
w.accounts=[
 {id:'plain',nick:'일반',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:10,following:10},
 {id:'legacy_priv',nick:'옛비계',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:10,following:10,protected:true},
 {id:'legacy_private',nick:'프라이빗',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:10,following:10,private:true},
 {id:'unp',nick:'해제계정',emoji:'🐰',bio:'비계 뒤 공개',type:'구단',verified:true,club:'',followers:10,following:10,protected:true,unprivAt:'2026-12-20'},
 {id:'unp_time',nick:'해제시간',emoji:'⏰',bio:'',type:'팬',verified:false,club:'',followers:10,following:10,protected:true,unprivAt:'2026-12-20 18:00'},
 {id:'unp_public',nick:'공개계정',emoji:'🌷',bio:'',type:'팬',verified:false,club:'',followers:10,following:10,unprivAt:'2026-12-20'}
];
w.posts=[];
S={cur:'w',worlds:[w]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='x';ui.view=null;ui.story=null;ui.edit=false;ui.ed=null;ui.eda=null;ui.np=null;ui.pv=null;ui.seen={};`);
 const field=(id,value)=>{const el={value,validity:[],reported:false,setCustomValidity(v){this.validity.push(v)},reportValidity(){this.reported=true}};elements[id]=el;return el};
 const box=(id,checked)=>{const el={checked};elements[id]=el;return el};
 const P=src=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
 const T=(y,m,d,h=0,mi=0)=>run(`__T(${y},${m},${d},${h},${mi})`);
 return {run,field,box,P,T,elements};
}
const D='\n**작성일** 2026-12-20 21:00';
const NO_EMOJI=/[🔒🔓⭐★☆✓✔☑✅]/;

/* ---------- 1. xPostIsPriv 진리표 ---------- */
test('xPostIsPriv: 예전 계정·해제일 전/당일/이후·p.priv 덮어쓰기·글 단위 protected 호환',()=>{
 const {run,T}=fixture();
 const before=T(2026,12,19,23,59), on=T(2026,12,20,0,0), after=T(2026,12,21,0,0);
 const t18=T(2026,12,20,17,59), t19=T(2026,12,20,18,0);
 const call=(accId,p)=>run(`xPostIsPriv(acc(W(),${JSON.stringify(accId)}),${JSON.stringify(p)})`);
 // 새 필드가 없는 예전 계정·글
 assert.equal(call('plain',{time:before}),false);
 assert.equal(call('plain',{time:before,protected:true}),true);
 assert.equal(call('legacy_priv',{time:before}),true);
 assert.equal(call('legacy_private',{time:before}),true);
 assert.equal(call('legacy_priv',null),false);
 // protected + unprivAt: 날짜 전 잠금, 당일 00:00부터 공개
 assert.equal(call('unp',{time:before}),true,'해제일 전 → 잠금');
 assert.equal(call('unp',{time:on}),false,'해제일 당일 00:00 → 공개');
 assert.equal(call('unp',{time:after}),false,'해제일 이후 → 공개');
 // 시간까지 지정
 assert.equal(call('unp_time',{time:t18}),true,'18:00 전 → 잠금');
 assert.equal(call('unp_time',{time:t19}),false,'18:00 정각 → 공개');
 // p.priv 덮어쓰기
 assert.equal(call('unp',{time:after,priv:true}),true,'해제 뒤에도 항상 비계');
 assert.equal(call('unp',{time:before,priv:false}),false,'해제 전에도 항상 공개');
 // 해제일이 있는 계정에서는 예전 글 단위 protected보다 계정 해제일이 우선(글별 항상 비계는 priv로)
 assert.equal(call('unp',{time:after,protected:true}),false);
 assert.equal(call('unp',{time:before,protected:true}),true);
 // 비계가 꺼진 계정 + 해제일만 있으면 잠기지 않는다
 assert.equal(call('unp_public',{time:before}),false);
 assert.equal(call('unp_public',{time:before,priv:true}),true);
 // 헤더 표시: 해제일이 있으면 자물쇠 대신 작은 '공개 전환됨 · 12.20' 알약
 assert.equal(run("xLockAcc(acc(W(),'unp'))"),'');
 assert.ok(run("xLockAcc(acc(W(),'legacy_priv'))").includes('class="xlk"'));
 const pill=run("xUnprivPill(acc(W(),'unp'))");
 assert.ok(pill.includes('공개 전환됨 · 12.20'));
 assert.ok(pill.includes('class="xulk"')&&pill.includes('stroke="currentColor"'));
 assert.ok(!NO_EMOJI.test(pill));
 assert.equal(run("xUnprivPill(acc(W(),'legacy_priv'))"),'');
});

/* ---------- 2. X 프로필 구분선·잠금 배지 ---------- */
test('X 프로필: 최신 공개 글 위·오래된 비계 글 아래 사이에 구분선은 한 번만, 정확한 날짜 라벨과 SVG',()=>{
 const {run,T}=fixture();
 run(`W().accounts[3].followers=52000;
W().posts=[
 {id:'p1',platform:'x',author:'unp',body:'첫 비계 글 (12.18)',time:__T(2026,12,18,9),imgs:[],comments:[]},
 {id:'p2',platform:'x',author:'unp',body:'마지막 비계 글 (12.19)',time:__T(2026,12,19,21),imgs:[],comments:[]},
 {id:'p3',platform:'x',author:'unp',body:'첫 공개 글 (12.20)',time:__T(2026,12,20,0),imgs:[],comments:[]},
 {id:'p4',platform:'x',author:'unp',body:'공개 글 (12.22)',time:__T(2026,12,22,10),imgs:[],comments:[]}
];`);
 run("ui.view={t:'prof',id:'unp',pl:'x'};window.__pf=xView(W())");
 const pf=run('window.__pf');
 assert.equal((pf.match(/class="xdiv"/g)||[]).length,1,'구분선은 한 번만');
 assert.match(pf,/<div class="xdiv" role="separator" aria-label="2026\.12\.20 공개 계정 전환"><span class="xdiv-rule"><\/span><span class="xdiv-lab"><svg class="xulk"[^>]*>.*?<\/svg>2026\.12\.20 공개 계정 전환<\/span><span class="xdiv-rule"><\/span><\/div>/);
 const order=['공개 글 (12.22)','첫 공개 글 (12.20)','class="xdiv"','마지막 비계 글 (12.19)','첫 비계 글 (12.18)'].map(s=>pf.indexOf(s));
 assert.ok(order.every(i=>i>=0),'모든 조각이 있어야 해요');
 assert.ok(order[0]<order[1]&&order[1]<order[2]&&order[2]<order[3]&&order[3]<order[4],'공개 글 → 구분선 → 비계 글 순서');
 // 공개 글 세포 2개(잠금 없음) · 비계 글 세포 2개(잠금 배지)
 assert.equal((pf.match(/data-xlocked="0"/g)||[]).length,2);
 assert.equal((pf.match(/data-xlocked="1"/g)||[]).length,2);
 assert.equal((pf.match(/class=xglk/g)||[]).length,2);
 // 헤더: 자물쇠 대신 알약, 그리고 해제일 날짜
 const head=pf.match(/<b>해제계정<\/b>[\s\S]*?<span class=mut>/)[0];
 assert.ok(!head.includes('class="xlk"'));
 assert.ok(head.includes('class="xunp"')&&head.includes('공개 전환됨 · 12.20'));
 assert.ok(!NO_EMOJI.test(pf),'구분선·배지에 이모지 대신 인라인 SVG만');
 // IG 프로필에는 X 구분선이 끼지 않는다
 run("ui.view={t:'prof',id:'unp',pl:'ig'};window.__ig=xView(W())");
 assert.ok(!run('window.__ig').includes('xdiv'));
});

test('X 프로필 구분선은 잠금·공개 글이 둘 다 있을 때만: 해제일 없음·전부 잠금·전부 공개·비계 꺼짐이면 없음',()=>{
 const {run}=fixture();
 const render=()=>{run("ui.view={t:'prof',id:'unp',pl:'x'};window.__pf=xView(W())");return run('window.__pf')};
 // 해제일 없음(계정 비계만)
 run(`delete W().accounts[3].unprivAt;W().posts=[
  {id:'a',platform:'x',author:'unp',body:'옛 글',time:__T(2026,12,18,9),imgs:[],comments:[]},
  {id:'b',platform:'x',author:'unp',body:'새 글',time:__T(2026,12,22,9),imgs:[],comments:[]}];`);
 let pf=render();
 assert.ok(!pf.includes('class="xdiv"'));
 assert.ok(pf.includes('class="xlk"'),'해제일 없는 비계 계정은 자물쇠 그대로');
 // 해제일 이후 글만
 run(`W().accounts[3].unprivAt='2026-12-01'`);
 assert.ok(!render().includes('class="xdiv"'));
 // 해제일 이전 글만
 run(`W().accounts[3].unprivAt='2027-01-01'`);
 pf=render();
 assert.ok(!pf.includes('class="xdiv"'));
 assert.equal((pf.match(/data-xlocked="1"/g)||[]).length,2);
 // 비계 꺼진 계정 + 해제일만
 run(`delete W().accounts[3].protected;W().accounts[3].unprivAt='2026-12-20'`);
 pf=render();
 assert.ok(!pf.includes('class="xdiv"'));
 assert.ok(!pf.includes('class="xlk"'));
});

/* ---------- 3. 일괄 등록 파서·저장 ---------- */
test('X 일괄 등록: 비계 해제일·공개전환일·비계해제 줄을 읽어 계정 unprivAt으로 저장하고 글에서 지운다',()=>{
 const {P,run}=fixture();
 for(const line of ['비계 해제일: 2026-12-20','공개전환일: 2026-12-20','비계해제: 2026-12-20','**비계 해제일** 2026-12-20','비계 해제일 2026-12-20']){
  const p=P(`@: X | luna_new${D}\n${line}\n해제일 테스트 트윗`);
  assert.equal(p.bad,undefined,line);
  assert.equal(p.platform,'x',line);
  assert.equal(p.unprivAt,'2026-12-20',line);
  assert.equal(p.priv,undefined,line);
  assert.equal(p.body,'해제일 테스트 트윗',line);
 }
 const timed=P(`@: X | luna_new${D}\n비계 해제일: 2026-12-20 18:00\n시간 포함 트윗`);
 assert.equal(timed.unprivAt,'2026-12-20 18:00');
 assert.equal(timed.body,'시간 포함 트윗');
 // 날짜가 아닌 줄은 삼키지 않는다
 const bad=P(`@: X | luna_new${D}\n비계 해제일: 나중에\n본문 유지`);
 assert.equal(bad.unprivAt,undefined);
 assert.ok(bad.body.includes('비계 해제일: 나중에'));
 // 계정 프로필 편집과 같은 계정을 골라도 원래 계정의 다른 글/필드는 그대로
 run(`W().posts=[];W().hashes=[];W().uploads=[];W().accounts=W().accounts.filter(a=>a.id!=='fresh_unp');`);
 const src=`@: X | fresh_unp${D}\n비계 해제일: 2026-12-21\n비계 시절 글\n---\n@: X | fresh_unp\n**작성일** 2026-12-22 09:00\n공개된 글`;
 const res=JSON.parse(run(`JSON.stringify(reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t'))`));
 assert.equal(res.ids.length,2);
 const acc=JSON.parse(run("JSON.stringify(acc(W(),'fresh_unp'))"));
 assert.equal(acc.unprivAt,'2026-12-21');
 assert.equal(acc.protected,true,'비계 해제일을 넣으면 계정이 비계로 켜진다');
 const posts=JSON.parse(run(`JSON.stringify(W().posts.filter(p=>p.author==='fresh_unp'))`));
 assert.equal(posts.length,2);
 assert.equal(posts[0].unprivAt,undefined,'해제일은 계정으로 옮기고 글에는 남기지 않는다');
 assert.equal(run(`xPostIsPriv(acc(W(),'fresh_unp'),W().posts.find(p=>p.body==='비계 시절 글'))`),true);
 assert.equal(run(`xPostIsPriv(acc(W(),'fresh_unp'),W().posts.find(p=>p.body==='공개된 글'))`),false);
});

test('X 글별 잠금 덮어쓰기: 비계: 예/아니오·공개: 예/아니오·잠금: … 줄을 p.priv로 읽고 예전 **비계** 줄은 그대로 protected',()=>{
 const {P}=fixture();
 const cases=[['비계: 예',true],['비계: 네',true],['비계: 아니오',false],['비계: 아니요',false],['공개: 예',false],['공개: 아니오',true],['공개: 네',false],['잠금: 항상 비계',true],['잠금: 항상 공개',false],['**비계**: 예',true]];
 for(const [line,want] of cases){
  const p=P(`@: X | one_off${D}\n${line}\n덮어쓰기 트윗`);
  assert.equal(p.bad,undefined,line);
  assert.equal(p.priv,want,line);
  assert.equal(p.body,'덮어쓰기 트윗',line);
 }
 const auto=P(`@: X | one_off${D}\n잠금: 계정 따라가기\n자동 트윗`);
 assert.equal(auto.priv,undefined);
 assert.equal(auto.body,'자동 트윗');
 // v70 호환: **비계** 예는 protected(글 단위) 그대로, priv는 비운다.
 const legacy=P(`@: X | one_off${D}\n**비계** 예\n비공개 트윗`);
 assert.equal(legacy.protected,true);
 assert.equal(legacy.priv,undefined);
 const off=P(`@: X | one_off${D}\n**비계** 아니오\n공개 트윗`);
 assert.equal(off.protected,undefined);
 assert.equal(off.priv,undefined);
 assert.equal(off.body,'공개 트윗');
 // 비-X 블록에서는 해제일·잠금 줄을 읽지 않는다
 const ig=P(`@: Instagram | pipi_daily${D}\n비계 해제일: 2026-12-20\n인스타 글`);
 assert.equal(ig.unprivAt,undefined);
 assert.ok(ig.body.includes('비계 해제일: 2026-12-20'));
});

test('글별 priv는 저장 뒤 타임라인·상세·인용·이야기 카드 잠금 표시에 반영된다',()=>{
 const {run,T}=fixture();
 run(`W().posts=[
  {id:'q0',platform:'x',author:'unp',body:'인용 원글 (12.19 비계)',time:__T(2026,12,19,10),imgs:[],comments:[],likes:1,views:10,rt:0},
  {id:'q1',platform:'x',author:'unp',body:'해제 뒤 공개 글',time:__T(2026,12,22,10),imgs:[],comments:[],likes:1,views:10,rt:0},
  {id:'q2',platform:'x',author:'unp',body:'해제 뒤인데 항상 비계',time:__T(2026,12,23,10),imgs:[],comments:[],likes:1,views:10,rt:0,priv:true},
  {id:'q3',platform:'x',author:'unp',body:'해제 전인데 항상 공개',time:__T(2026,12,18,10),imgs:[],comments:[],likes:1,views:10,rt:0,priv:false,quoteId:'q2',quote:'unp'}
 ];`);
 // 타임라인: q1만 잠금 없음
 const tl=run('xView(W())');
 assert.ok(tl.includes('data-scroll-key="post:q1"'));
 const seg=id=>{const i=tl.indexOf(`data-scroll-key="post:${id}"`);return tl.slice(i,tl.indexOf('data-scroll-key="post:',i+10)>i?tl.indexOf('data-scroll-key="post:',i+10):undefined)};
 const headHasLock=id=>{const c=seg(id);return c.slice(0,c.indexOf('<span class=mut>')).includes('class="xlk"')};
 assert.ok(!headHasLock('q1'),'해제 뒤 글은 잠금 없음');
 assert.ok(headHasLock('q2'),'priv=true 글은 잠금');
 assert.ok(!headHasLock('q3'),'priv=false 글은 해제 전이어도 공개');
 assert.ok(headHasLock('q0'),'해제 전 글은 잠금');
 // 상세 + 인용 카드(q2를 인용한 q3: 원글 q2가 항상 비계라 잠금)
 run("ui.view={t:'post',id:'q3'};window.__dt=xView(W())");
 const dt=run('window.__dt');
 assert.ok(dt.includes('class="xlk"'),'인용된 비계 글 잠금');
 run("ui.view={t:'post',id:'q1'};window.__dt=xView(W())");
 assert.ok(!run('window.__dt').includes('class="xlk"'),'해제 뒤 상세에는 잠금 없음');
 // 이야기 카드(epCard)에도 잠금 배지
 assert.ok(run("epCard(W(),'q0',false,'x')").includes('class="xlk"'));
 assert.ok(!run("epCard(W(),'q1',false,'x')").includes('class="xlk"'));
});

/* ---------- 4. 예전 데이터 호환 ---------- */
test('v70~v74 세계관(새 필드 없음)은 그대로: 계정 비계 자물쇠·글 protected·구분선 없음',()=>{
 const {run}=fixture();
 run(`W().posts=[
  {id:'old1',platform:'x',author:'legacy_priv',body:'예전 비계 계정 글',time:__T(2026,12,18,9),imgs:[],comments:[],likes:0,views:0,rt:0},
  {id:'old2',platform:'x',author:'plain',body:'예전 글 단위 비계',time:__T(2026,12,18,10),imgs:[],comments:[],likes:0,views:0,rt:0,protected:true},
  {id:'old3',platform:'x',author:'plain',body:'예전 일반 글',time:__T(2026,12,18,11),imgs:[],comments:[],likes:0,views:0,rt:0}
 ];`);
 assert.equal(run("xProtAcc(acc(W(),'legacy_priv'))"),true);
 assert.equal(run("xProtAcc(acc(W(),'plain'))"),false);
 assert.ok(run("xp(W(),FP('old1'),1)").includes('class="xlk"'));
 assert.ok(run("xp(W(),FP('old2'),1)").includes('class="xlk"'));
 assert.ok(!run("xp(W(),FP('old3'),1)").includes('class="xlk"'));
 run("ui.view={t:'prof',id:'legacy_priv',pl:'x'};window.__pf=xView(W())");
 const pf=run('window.__pf');
 assert.ok(pf.includes('class="xlk"'));
 assert.ok(!pf.includes('xunp'));
 assert.ok(!pf.includes('class="xdiv"'));
 // 기존 FIFO 숫자 팔로워는 예전과 똑같이 콤마 포맷
 assert.ok(pf.includes('<b>10</b><div class=mut>팔로워</div>'));
});

/* ---------- 5. 수정·새 글 화면 3단계 잠금 상태 ---------- */
test('X 수정 화면: 잠금 상태 3단계(계정 따라가기·항상 비계·항상 공개)와 저장 결과',()=>{
 const {run,field}=fixture();
 run(`W().accounts.push({id:'sel_acc',nick:'선택',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:0,following:0,protected:true,unprivAt:'2026-12-20'});
W().posts=[{id:'sx',platform:'x',author:'sel_acc',body:'선택 테스트',time:__T(2026,12,19,12),imgs:[],comments:[],likes:0,views:0,rt:0}];`);
 run("ui.ed='sx';window.__ed=edHtml(W())");
 const ed=run('window.__ed');
 assert.ok(ed.includes('for=e_lock>잠금 상태</label>'));
 assert.match(ed,/id=e_lock/);
 assert.ok(ed.includes('계정 따라가기'));
 assert.ok(ed.includes('항상 비계'));
 assert.ok(ed.includes('항상 공개'));
 assert.match(ed,/<option value="auto" selected>/);
 // p.priv 값에 따라 선택이 바뀐다
 run(`W().posts[0].priv=true;ui.ed='sx';window.__ed2=edHtml(W())`);
 assert.match(run('window.__ed2'),/<option value="locked" selected>/);
 run(`W().posts[0].priv=false;ui.ed='sx';window.__ed3=edHtml(W())`);
 assert.match(run('window.__ed3'),/<option value="open" selected>/);
 run(`delete W().posts[0].priv`);
 // 저장: locked → p.priv=true, open → p.priv=false, auto → p.priv 삭제
 for(const [lv,want] of [['locked',true],['open',false],['auto',undefined]]){
  run("ui.ed='sx';delete W().posts[0].priv;delete W().posts[0].protected");
  field('e_b','고친 트윗');field('e_tm','2026-12-19 12:00');field('e_a','sel_acc');field('e_nick','선택');field('e_l','0');field('e_v','0');field('e_r','0');field('e_q','');field('e_lock',lv);
  run('appEd()');
  const p=JSON.parse(run("JSON.stringify(FP('sx'))"));
  assert.equal(p.priv,want,lv);
  assert.equal(p.protected,undefined,lv);
 }
});

test('X + 새 게시물: 잠금 상태를 고르면 비계: 예 / 공개: 예 줄로 저장되고 계정 따라가기는 줄이 없다',()=>{
 const {run,field,box,elements}=fixture();
 const base={n_pl:'x',n_body:'새 잠금 트윗',n_tm:'2026-12-24 11:10',n_newnick:'',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''};
 run("ui.np={pl:'x'};window.__np=npHtml(W())");
 const np=run('window.__np');
 assert.match(np,/id=n_lock/);
 assert.ok(np.includes('잠금 상태')&&np.includes('계정 따라가기'));
 for(const [lv,want] of [['locked',true],['open',false],['auto',undefined]]){
  const id='new_'+lv;
  for(const [k,v] of Object.entries({...base,n_new:id,n_acc:id}))field(k,v);
  field('n_lock',lv);box('n_xvf',false);
  run("ui.np={pl:'x'};npSave()");
  const p=JSON.parse(run(`JSON.stringify(vis(W(),'x').find(p=>p.author===${JSON.stringify(id)}))`));
  assert.equal(p.priv,want,lv);
  assert.equal(p.body,'새 잠금 트윗',lv);
 }
 // n_lock이 없는 예전 경로(체크박스)는 v70 그대로 **비계** 예 → protected
 for(const [k,v] of Object.entries({...base,n_new:'legacy_np',n_acc:'legacy_np'}))field(k,v);
 delete elements['n_lock'];box('n_prot',true);box('n_xvf',false);
 run("ui.np={pl:'x'};npSave()");
 const lp=JSON.parse(run("JSON.stringify(vis(W(),'x').find(p=>p.author==='legacy_np'))"));
 assert.equal(lp.protected,true);
 assert.equal(lp.priv,undefined);
});

/* ---------- 6. 계정 프로필 편집: 비계 해제일 + 팔로워/팔로잉 ---------- */
test('프로필 편집: 비계 해제일 칸·힌트와 불투명 시트, 저장/비우기/잘못된 날짜 처리',()=>{
 const {run,field,box}=fixture();
 run(`W().accounts.push({id:'edit_acc',nick:'편집',emoji:'🌷',bio:'소개',type:'팬',verified:false,club:'',followers:1234,following:56,protected:true,unprivAt:'2026-12-20'});`);
 run("ui.eda='edit_acc';window.__ea=eaHtml(W())");
 const ea=run('window.__ea');
 assert.match(ea,/class="ov2 ea-sheet"/);
 assert.match(ea,/id=a_u value="2026-12-20"/);
 assert.ok(ea.includes('비계 해제일 (X · 공개 전환일)'));
 assert.ok(ea.includes('비계 켜진 상태에서 이 날짜 이전 글만 🔒 표시돼요'));
 assert.match(ea,/id=a_f value="1234"/);
 assert.match(ea,/id=a_g value="56"/);
 assert.ok(!ea.includes('id=a_f value="1234" type=number'),'팔로워 칸은 글자(12.4만·1.2K)도 받는다');
 assert.ok(ea.includes('12.4만·1.2K'));
 assert.ok(html.includes('.ov2.ea-sheet{background:var(--bg);isolation:isolate}'));
 // 저장: 커스텀 표시 글자·콤마 숫자·해제일
 field('a_n','편집');field('a_b','소개');field('a_t','팬');field('a_c','');field('a_f','12.4만');field('a_g','1,250');box('a_v',true);box('a_p',true);field('a_u','2026-12-25 18:00');
 run('saveEa()');
 let a=JSON.parse(run("JSON.stringify(acc(W(),'edit_acc'))"));
 assert.equal(a.followers,'12.4만');
 assert.equal(a.following,1250);
 assert.equal(a.unprivAt,'2026-12-25 18:00');
 assert.equal(a.protected,true);
 assert.equal(a.verified,true);
 assert.equal(run('ui.eda'),null);
 // 비우기 → 0/해제일·비계 제거
 run("ui.eda='edit_acc';delete W().accounts.find(x=>x.id==='edit_acc').unprivAt");
 field('a_n','편집');field('a_b','소개');field('a_t','팬');field('a_c','');field('a_f','');field('a_g','');box('a_v',false);box('a_p',false);field('a_u','');
 run('saveEa()');
 a=JSON.parse(run("JSON.stringify(acc(W(),'edit_acc'))"));
 assert.equal(a.followers,0);
 assert.equal(a.following,0);
 assert.equal(a.unprivAt,undefined);
 assert.equal(a.protected,undefined);
 // 잘못된 날짜는 저장하지 않고 그대로 둔다
 run("ui.eda='edit_acc';W().accounts.find(x=>x.id==='edit_acc').unprivAt='2026-12-20'");
 field('a_n','편집');field('a_b','소개');field('a_t','팬');field('a_c','');field('a_f','10');field('a_g','20');box('a_v',false);box('a_p',true);const bad=field('a_u','2026-13-40');
 run('saveEa()');
 assert.equal(run('ui.eda'),'edit_acc','잘못된 날짜면 편집 화면을 닫지 않는다');
 assert.ok(bad.validity.some(v=>/YYYY-MM-DD/.test(v)));
 assert.equal(JSON.parse(run("JSON.stringify(acc(W(),'edit_acc'))")).unprivAt,'2026-12-20');
});

test('팔로워/팔로잉: 숫자·콤마·12.4만·1.2K를 그대로 표시하고 X·인스타 프로필 모두에 적용',()=>{
 const {run,field,box,P}=fixture();
 assert.equal(run('fmtFollow(1250)'),'1,250');
 assert.equal(run("fmtFollow('12.4만')"),'12.4만');
 assert.equal(run("fmtFollow('1.2K')"),'1.2K');
 assert.equal(run("fmtFollow('1,250')"),'1,250');
 assert.equal(run('fmtFollow(0)'),'0');
 assert.equal(run('fmtFollow(undefined)'),'0');
 assert.equal(run("fmtFollow('')"),'0');
 // 일괄 등록 줄
 const p=P(`@: X | cnt_x${D}\n팔로워: 382\n팔로잉: 1.2K\n본문`);
 assert.equal(p.accFollowers,382);
 assert.equal(p.accFollowing,'1.2K');
 assert.equal(p.body,'본문');
 const igp=P(`@: Instagram | cnt_ig${D}\n팔로워: 12.4만\n팔로잉: 1,250\n인스타 본문`);
 assert.equal(igp.accFollowers,'12.4만');
 assert.equal(igp.accFollowing,1250);
 assert.equal(igp.body,'인스타 본문');
 // 등록하면 계정에 들어간다
 run(`W().posts=[];W().hashes=[];W().uploads=[];`);
 const src=`@: X | cnt_x${D}\n팔로워: 382\n팔로잉: 1.2K\nX 본문\n---\n@: Instagram | cnt_ig${D}\n팔로워: 12.4만\n팔로잉: 1,250\nIG 본문`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'cnt')`);
 assert.equal(run("acc(W(),'cnt_x').followers"),382);
 assert.equal(run("acc(W(),'cnt_x').following"),'1.2K');
 assert.equal(run("acc(W(),'cnt_ig').followers"),'12.4만');
 assert.equal(run("acc(W(),'cnt_ig').following"),1250);
 // 프로필 화면 표시 (X / IG)
 run("ui.view={t:'prof',id:'cnt_x',pl:'x'};window.__px=xView(W())");
 const px=run('window.__px');
 assert.ok(px.includes('<b>382</b><div class=mut>팔로워</div>'));
 assert.ok(px.includes('<b>1.2K</b><div class=mut>팔로잉</div>'));
 run("ui.view={t:'prof',id:'cnt_ig',pl:'ig'};window.__pi=igView(W())");
 const pi=run('window.__pi');
 assert.ok(pi.includes('<b>12.4만</b><div class=mut>팔로워</div>'));
 assert.ok(pi.includes('<b>1,250</b><div class=mut>팔로잉</div>'));
 // 프로필 편집을 다시 열어 커스텀 값이 그대로 보이고, 숫자로 바꿔 저장하면 숫자로 포맷된다
 run("ui.eda='cnt_ig';window.__ea=eaHtml(W())");
 const ea=run('window.__ea');
 assert.match(ea,/id=a_f value="12.4만"/);
 assert.match(ea,/id=a_g value="1250"/);
 field('a_n','cnt_ig');field('a_b','');field('a_t','');field('a_c','');field('a_f','2500');field('a_g','12.4만');box('a_v',false);box('a_p',false);field('a_u','');
 run('saveEa()');
 assert.equal(run("acc(W(),'cnt_ig').followers"),2500);
 assert.equal(run("acc(W(),'cnt_ig').following"),'12.4만');
 assert.ok(run("igView(W())").includes('<b>2,500</b><div class=mut>팔로워</div>'));
});

/* ---------- 7. 전체 양식·CSS·버전 ---------- */
test('v75 전체 양식에 비계 해제일·글별 잠금·팔로워/팔로잉 안내와 예시가 들어 있고 예시가 경고 없이 파싱된다',()=>{
 const f=fixture(),run=f.run;
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v80 기준\)\]/);
 for(const s of ['비계 해제일: 2026-12-21','공개전환일','비계: 예','공개: 예','잠금 상태','프로필 팔로워·팔로잉','12.4만·1.2K','팔로워: 12800','팔로잉: 88','팔로워: 52000','팔로잉: 12'])assert.ok(form.includes(s),s);
 const sec=form.split(/\n\n---\n\n(?=\d+\) )/).map(c=>c.replace(/^\d+\) [^\n]*\n/,''));
 const xSec=sec.find(c=>c.startsWith('@: X | 계정아이디'));
 const xp=f.P(xSec);
 assert.equal(xp.bad,undefined);assert.equal(xp.platform,'x');assert.deepEqual(xp.warns||[],[]);
 assert.equal(xp.unprivAt,'2026-12-21');
 assert.equal(xp.accFollowers,52000);assert.equal(xp.accFollowing,12);
 assert.equal(xp.quote,'user_b');assert.equal(xp.likes,1890);
 const igSec=sec.find(c=>c.startsWith('@: Instagram | 계정아이디'));
 const ip=f.P(igSec);
 assert.equal(ip.bad,undefined);assert.equal(ip.platform,'ig');assert.deepEqual(ip.warns||[],[]);
 assert.equal(ip.accFollowers,12800);assert.equal(ip.accFollowing,88);
 assert.equal(ip.body.includes('팔로워'),false);
 // 미리보기 태그
 run(`W().posts=[];ui.pv={blocks:[${JSON.stringify(`@: X | pv_u${D}\n비계 해제일: 2026-12-21\n비계: 예\n미리보기`)}]};`);
 const pv=run('pvHtml(W())');
 assert.ok(pv.includes('<span class=tag>비계 해제일 2026-12-21</span>'));
 assert.ok(pv.includes('<span class=tag>항상 비계</span>'));
 // 버전·CSS
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v80';"));
 assert.ok(html.includes('.grid>.xdiv{'));
 assert.ok(html.includes('label.tog:has(>#e_prot),label.tog:has(>#n_prot){display:none}'));
 assert.ok(html.includes('class="ov2 ea-sheet"'));
});

/* ---------- 8. 부가 요청: 은행 홈 아래 여백 · 키보드 열린 시트 불투명 · 초기 잔액 0으로 ---------- */
test('은행 홈(통장 4개+)은 두 FAB와 홈 바 위까지 스크롤되게 아래 여백을 늘리고, 상세(.bk-detail) 여백은 그대로',()=>{
 assert.ok(html.includes('.bank{background:var(--bk-bg);color:var(--bk-fg);min-height:100dvh;padding:0 0 96px;font-variant-numeric:tabular-nums}'));
 assert.ok(html.includes('.bank:not(.bk-detail){padding-bottom:calc(170px + env(safe-area-inset-bottom,0px))}'));
 assert.ok(html.includes('main.bk-detail~button.fab{display:none}'));
 assert.ok(html.includes('.fab{position:fixed;right:12px;bottom:calc(64px + env(safe-area-inset-bottom,0px))'));
 assert.ok(html.includes('.f2{bottom:calc(112px + env(safe-area-inset-bottom,0px))'));
});

test('iOS 키보드가 열려도 .ov2·.ov2.bk-sheet는 화면 전체를 불투명하게 덮는다(mv-screen 축소 제거)',()=>{
 assert.ok(html.includes('html.mv-keyboard .ov2{bottom:0;height:auto;max-height:none}'));
 assert.ok(html.includes('html.mv-keyboard .ov2.bk-sheet{inset:0;bottom:0;top:0;height:auto;max-height:none;background:var(--bk-bg)}'));
 assert.ok(!html.includes('html.mv-keyboard .ov2{bottom:auto;height:var(--mv-screen);max-height:var(--mv-screen)}'));
 assert.ok(html.includes('.ov2.bk-sheet{background:var(--bk-bg);color:var(--bk-fg);font-variant-numeric:tabular-nums;z-index:40;isolation:isolate}'));
 // sync.mjs의 visualViewport 감지(html.mv-keyboard·--mv-screen)는 그대로
 const sync=fs.readFileSync(path.join(__dirname,'sync.mjs'),'utf8');
 assert.ok(sync.includes("root.classList.toggle('mv-keyboard',keyboardOpen)"));
 assert.ok(sync.includes("root.style.setProperty('--mv-screen'"));
});

test('통장 수정의 초기 잔액: 0으로 버튼·placeholder 0, 비우고 저장하면 0으로 저장된다',()=>{
 const {run,field}=fixture();
 run(`W().bank={accounts:[{id:'b1',name:'생활비 통장',owner:'이설',bank:'루나뱅크',number:'1002-123-456789',baseBalance:500000,color:'#3182f6'}],txns:[]};
ui.bkAc={id:'b1'};window.__bkf=bkAccFormHtml(W());`);
 const form=run('window.__bkf');
 assert.match(form,/class="bk-f-hd"><label for="bk_a_base">초기 잔액 \(거래 전 기본 잔액\)<\/label><button type=button class="bk-zero" aria-label="초기 잔액을 0으로" onclick="const el=document\.getElementById\('bk_a_base'\);if\(el\)\{el\.value='0';el\.focus\(\)\}">0으로<\/button><\/div><input id="bk_a_base" inputmode=numeric placeholder="0" value="500,000">/);
 assert.ok(html.includes('.bk-zero{'));
 // 0으로 버튼 동작: 입력칸 값을 '0'으로 바꾼다
 const el=field('bk_a_base','500,000');el.focus=()=>{el.focused=true};
 run(`(()=>{const el=document.getElementById('bk_a_base');if(el){el.value='0';el.focus()}})()`);
 assert.equal(el.value,'0');
 // 비워서 저장 → 0
 field('bk_a_name','생활비 통장');field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-123-456789');field('bk_a_base','');field('bk_a_color','#3182f6');
 run('bkAccSave()');
 assert.equal(run('bankAccs(W())[0].baseBalance'),0);
 // '0'을 넣고 저장해도 0
 run("ui.bkAc={id:'b1'}");
 field('bk_a_name','생활비 통장');field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-123-456789');field('bk_a_base','0');field('bk_a_color','#3182f6');
 run('bkAccSave()');
 assert.equal(run('bankAccs(W())[0].baseBalance'),0);
});
