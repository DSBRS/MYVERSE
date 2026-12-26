const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');

// MYVERSE v88 — 일괄 등록 직후 '모아보기 보기'는 예전에 보던 위치가 아니라
// 방금 등록한 카드의 정확한 data-scroll-key를 찾아 화면 맨 위(고정 헤더 아래)로 바로 점프하고
// 그 카드를 1.8초 은은하게 강조한다. 등록한 카드가 없으면(구단·계정만 추가 등) 맨 위로 간다.
const mk=(y,m,d,h=12,mi=0)=>new Date(y,m-1,d,h,mi,0,0).getTime();

function cssRule(selector){
 const i=css.indexOf('\n'+selector+'{');
 if(i<0)return '';
 const j=css.indexOf('}',i);
 return css.slice(i+1,j+1);
}

function fixture({viewState='mock'}={}){
 const store=new Map(),elements={},timers=[],scrolls=[],reveals=[],tops=[],scrollTo=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const win={scrollTo(arg){scrollTo.push(arg)}};
 const cardEl=key=>({key,scrollIntoView(opts){scrolls.push({key,opts:opts||null})}});
 const document={
  getElementById:id=>id==='app'?app:(elements[id]||null),
  createElement:()=>({style:{},remove(){}}),
  body:{append(){}},
  querySelector(sel){
   const m=/^\[data-scroll-key="(.+)"\]$/.exec(sel);
   if(m)return app.innerHTML.includes(`data-scroll-key="${m[1]}"`)?cardEl(m[1]):null;
   return null;
  },
  querySelectorAll:()=>[]
 };
 const vs={before:()=>[],after:()=>{},clearComposer(){},focusReply(){},back(){},top(){tops.push(1)},reveal(k){reveals.push(k)}};
 if(viewState==='broken'){vs.top=undefined;vs.reveal=undefined}
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:win,localStorage,alert(){},navigator:{},viewState:vs,document,
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'haeun.k',nick:'김하은',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],seen:{},last:{},dms:[],seq:0}]};
mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
`);
 const flush=()=>{let guard=0;while(timers.length&&guard++<20){const t=timers.shift();t.fn()}};
 return {run,flush,timers,scrolls,reveals,tops,scrollTo,app,elements};
}

const BLOCKS={
 IG:`@: Instagram | yuha.zip\n**작성일** 2030-11-23 10:00\n**좋아요** 128\n\n오늘 유니폼 공개했어요 🤍\n\n[이미지 1: 유니폼을 든 유하]`,
 DM1:`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-25 18:00\n\n@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ\n@seojun: 9회초에 바로 역전하네 미쳤다`,
 CM:`@: **커뮤니티**\n**작성일** 2030-11-10 09:00\n\n**[루나 래빗츠] 유하님 유니폼 미쳤다**\n\n작성자 | **루나팬**\n\n이게 실화냐 진짜 예쁘다\n\n**조회수** 1240\n**추천수** 48\n\n**댓글**\n**레빗팬** 인정합니다`,
 BANK:`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 정유하\n초기잔액: 1500000\n---\n2030-11-21 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼\n2030-11-21 09:00 | +2,400,000 | 구단 급여 | 11월 월급`,
 X:`@: X | seojun\n**작성일** 2030-11-20 21:30\n**좋아요** 320\n\n오늘 경기 끝! 다들 수고했어요`,
 IGS:`@: Instagram Story | yuha.zip\n**작성일** 2030-11-01 02:30\n[질문: 유하님 유니폼 너무 예뻐요 ㅠㅠ]\n\n고마워요 🤍 좋은 꿈 꾸세요`,
 NEW_POST:`@: X | seojun\n**작성일** 2030-12-01 21:30\n\n새로 올린 글`,
 NEW_CM:`@: **커뮤니티**\n**작성일** 2030-12-02 09:00\n\n**[루나 래빗츠] 새로 쓴 글**\n\n작성자 | **루나팬**\n\n방금 등록한 본문`,
 NEW_DM:`@: Instagram DM | @yuha.zip, @haeun.k\n**작성일** 2030-12-03 20:00\n\n@haeun.k: 새로 보낸 첫 메시지\n@yuha.zip: 답장이야`,
 NEW_BANK:`@: 은행\n통장: 새 통장 (루나뱅크 | 1002-000-000000)\n예금주: 정유하\n초기잔액: 100000\n---\n2030-12-04 09:00 | +50,000 | 용돈 | 12월`,
 COMMENTADD:`@: 댓글 추가 | 커뮤니티 | 유하님 유니폼 미쳤다\n**레빗팬** 새로 단 댓글`,
 CLUBADD:`@: 구단 추가\n별빛 세이버스 | STARLIGHT SABERS | ⚔️ | #5B6EE1`,
 ACCADD:`@: 계정 추가\nminchae.zip | 민채 | 🌙 | 팬 | 루나 래빗츠 | Y | N`
};
const seedMain=run=>{for(const k of ['IG','DM1','CM','BANK','X','IGS'])run(`reg(W(),[${JSON.stringify(BLOCKS[k])}],postNow(W()),'v88')`)};
const prep=(run,blocks)=>run(`ui.tab='ad';ui.view=null;ui.pv={blocks:${JSON.stringify(blocks)}};ui.msg='';ui.regGo=false;ui.regAllTarget=null;render()`);
const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const cards=h=>h.match(/<button type="button" class="all-card[\s\S]*?<\/button>/g)||[];
const focusCards=h=>cards(h).filter(c=>/class="all-card[^"]*\ball-focus\b/.test(c));

/* ---------- 1. 게시물 등록 → 그 카드로 점프 ---------- */

test('v88: 글을 등록하면 ui.regAllTarget에 그 글 카드의 data-scroll-key(all:<id>)가 잡히고, 모아보기 보기는 필터를 전체로 풀고 그 카드로 바로 점프한다',()=>{
 const f=fixture();
 seedMain(f.run);
 // 모아보기에서 DM 칩으로 좁혀 둔 상태 (등록하러 가기 전)
 f.run("ui.tab='all';ui.view=null;ui.allPlat='dm';ui.allSort='date_asc';render()");
 assert.ok(!f.run('allView(W())').includes('data-all="cm"'),'인스타·커뮤니티 카드는 필터에 가려짐');
 prep(f.run,[BLOCKS.NEW_CM]);
 f.run('doReg()');
 const newId=f.run('W().posts[W().posts.length-1].id');
 assert.equal(f.run('ui.regGo'),true);
 assert.equal(f.run('ui.regAllTarget'),`all:${newId}`,'방금 등록한 커뮤니티 글 카드의 정확한 scroll-key');
 assert.equal(f.run('ui.allPlat'),'dm','등록 직후(관리 화면)에는 필터가 그대로');
 // 모아보기 보기
 f.run('regGoAll()');
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.run('ui.view'),null);
 assert.equal(f.run('ui.allPlat'),'all','필터를 전체로 풀어 새 카드가 보이게 한다');
 assert.equal(f.run('ui.allFocusKey'),`all:${newId}`);
 assert.equal(f.run('ui.allJumpPending'),true);
 // 렌더된 모아보기: 새 카드 하나만 all-focus로 강조되고 data-scroll-key가 그 키다
 const h=f.app.innerHTML;
 assert.equal(focusCards(h).length,1,'강조 카드는 방금 등록한 한 장만');
 assert.ok(focusCards(h)[0].includes(`data-scroll-key="all:${newId}"`));
 assert.ok(focusCards(h)[0].includes(`class="all-card all-focus" data-all="cm" data-all-post="${newId}"`));
 assert.ok(h.includes('방금 등록한 본문'));
 // 60ms 예약 — 아직 스크롤하지 않는다
 const topsBefore=f.tops.length,scrollToBefore=f.scrollTo.length;
 assert.equal(f.scrolls.length,0);
 assert.equal(f.timers.length,1);
 assert.equal(f.timers[0].ms,60);
 // 예약 실행: 그 카드의 [data-scroll-key]로 block:'start' 점프 + viewState.reveal로 위치 고정
 f.flush();
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,`all:${newId}`);
 assert.deepEqual({...f.scrolls[0].opts},{block:'start'});
 assert.deepEqual(f.reveals,[`all:${newId}`]);
 assert.equal(f.tops.length,topsBefore,'카드가 있으면 맨 위로 보내지 않는다');
 assert.equal(f.scrollTo.length,scrollToBefore);
 // 적용 뒤 플래그는 바로 지워져 다음 렌더가 스크롤을 되돌리지 않는다
 assert.equal(f.run('ui.allJumpPending'),false);
 assert.equal(f.run('ui.allFocusKey'),null);
 f.run('render()');
 assert.ok(!f.app.innerHTML.includes('all-focus'),'다시 그리면 강조는 사라진다');
 f.flush();
 assert.equal(f.scrolls.length,1,'다시 그려도 스크롤이 또 움직이지 않는다');
});

test('v88: DM을 등록하면 그 방의 그날 DM 하루 카드(all:dm:<방>:<날짜>)로 점프한다',()=>{
 const f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_DM]);
 f.run('doReg()');
 const key=f.run("(()=>{const th=W().dms.find(t=>t.members.includes('haeun.k'));return 'all:dm:'+th.id+':'+dmDayKey(th.msgs[0].time)})()");
 assert.equal(f.run('ui.regAllTarget'),key,'새 DM 하루 카드의 scroll-key');
 f.run('regGoAll()');
 const fc=focusCards(f.app.innerHTML);
 assert.equal(fc.length,1);
 assert.ok(fc[0].includes(`data-scroll-key="${key}"`));
 assert.ok(fc[0].includes('class="all-card all-dm all-focus"'));
 f.flush();
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,key);
 assert.deepEqual({...f.scrolls[0].opts},{block:'start'});
 assert.deepEqual(f.reveals,[key]);
});

test('v88: 이미 메시지가 있던 방에 새 날짜 DM을 붙이면 그 방의 첫 카드가 아니라 새로 붙은 날짜 카드로 간다',()=>{
 const f=fixture();
 seedMain(f.run); // 이 방에는 2030-11-25 메시지가 이미 있다
 const room=f.run("W().dms.find(t=>t.members.includes('seojun')).id");
 const oldKey=f.run(`(()=>{const th=W().dms.find(t=>t.id==='${room}');return 'all:dm:'+th.id+':'+dmDayKey(th.msgs[0].time)})()`);
 const add=`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-12-05 10:00\n\n@yuha.zip: 새 날짜 첫 메시지\n@seojun: 새 날짜 두 번째 메시지`;
 prep(f.run,[add]);
 f.run('doReg()');
 const key=f.run(`(()=>{const th=W().dms.find(t=>t.id==='${room}');return 'all:dm:'+th.id+':'+dmDayKey(th.msgs.find(m=>m.text==='새 날짜 첫 메시지').time)})()`);
 assert.equal(f.run('ui.regAllTarget'),key);
 assert.notEqual(key,oldKey);
 assert.ok(key.startsWith(`all:dm:${room}:`));
 f.run('regGoAll()');
 const h=f.app.innerHTML;
 assert.ok(h.includes(`data-scroll-key="${key}"`),'새 날짜 카드가 모아보기에 그려져 있다');
 assert.ok(h.includes(`data-scroll-key="${oldKey}"`),'예전 날짜 카드도 그대로 있다');
 assert.equal(focusCards(h).length,1);
 assert.ok(focusCards(h)[0].includes(`data-scroll-key="${key}"`),'새 날짜 카드만 강조');
 f.flush();
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,key);
 assert.deepEqual(f.reveals,[key]);
});

test('v88: 은행 거래를 등록하면 첫 새 거래 카드(all:bt:<거래id>)로 점프한다',()=>{
 const f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_BANK]);
 f.run('doReg()');
 const txId=f.run("W().uploads.find(u=>u.bankTxns&&u.bankTxns.length).bankTxns[0]");
 const key=`all:bt:${txId}`;
 assert.equal(f.run('ui.regAllTarget'),key,'새 은행 거래 카드의 scroll-key');
 f.run('regGoAll()');
 const fc=focusCards(f.app.innerHTML);
 assert.equal(fc.length,1);
 assert.ok(fc[0].includes(`data-scroll-key="${key}"`));
 assert.ok(fc[0].includes('class="all-card all-bank all-focus"'));
 f.flush();
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,key);
 assert.deepEqual(f.reveals,[key]);
});

test('v88: 댓글만 추가하면 그 댓글이 붙은 글 카드(all:<글id>)로 점프한다',()=>{
 const f=fixture();
 seedMain(f.run);
 const cmId=f.run("W().posts.find(p=>p.platform==='cm').id");
 prep(f.run,[BLOCKS.COMMENTADD]);
 f.run('doReg()');
 assert.ok(f.run('ui.msg').includes('기존 글에 댓글 1개 추가'));
 assert.equal(f.run('ui.regAllTarget'),`all:${cmId}`);
 f.run('regGoAll()');
 const fc=focusCards(f.app.innerHTML);
 assert.equal(fc.length,1);
 assert.ok(fc[0].includes(`data-scroll-key="all:${cmId}"`));
 f.flush();
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,`all:${cmId}`);
 assert.deepEqual(f.reveals,[`all:${cmId}`]);
});

test('v88: 한 배치에 여러 종류가 섞이면 우선순위는 글 → DM 하루 카드 → 은행 거래 → 댓글 추가 대상 글이다',()=>{
 // 글 + DM + 은행 → 글
 let f=fixture();seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_DM,BLOCKS.NEW_BANK,BLOCKS.NEW_POST]);
 f.run('doReg()');
 const postId=f.run("W().posts.find(p=>p.body==='새로 올린 글').id");
 assert.equal(f.run('ui.regAllTarget'),`all:${postId}`,'글(1순위)');
 f.run('regGoAll()');f.flush();
 assert.equal(f.scrolls[0].key,`all:${postId}`);
 // DM + 은행 → DM
 f=fixture();seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_BANK,BLOCKS.NEW_DM]);
 f.run('doReg()');
 const dmKey=f.run("(()=>{const th=W().dms.find(t=>t.members.includes('haeun.k'));return 'all:dm:'+th.id+':'+dmDayKey(th.msgs[0].time)})()");
 assert.equal(f.run('ui.regAllTarget'),dmKey,'DM 하루 카드(2순위)');
 // 은행 + 댓글 추가 → 은행 거래
 f=fixture();seedMain(f.run);
 prep(f.run,[BLOCKS.COMMENTADD,BLOCKS.NEW_BANK]);
 f.run('doReg()');
 const txId=f.run("W().uploads.find(u=>u.bankTxns&&u.bankTxns.length).bankTxns[0]");
 assert.equal(f.run('ui.regAllTarget'),`all:bt:${txId}`,'은행 거래(3순위)');
 f.run('regGoAll()');f.flush();
 assert.equal(f.scrolls[0].key,`all:bt:${txId}`);
});

/* ---------- 2. 등록한 카드가 없으면 맨 위 ---------- */

test('v88: 구단·계정만 추가했으면 점프할 카드가 없어 모아보기를 맨 위에서 연다 (viewState.top)',()=>{
 for(const [name,block] of [['구단 추가',BLOCKS.CLUBADD],['계정 추가',BLOCKS.ACCADD]]){
  const f=fixture();
  seedMain(f.run);
  prep(f.run,[block]);
  f.run('doReg()');
  assert.equal(f.run('ui.regGo'),true,name+' 등록 성공');
  assert.equal(f.run('ui.regAllTarget'),null,name+' → 점프 대상 없음');
  f.run('regGoAll()');
  assert.equal(f.run('ui.tab'),'all');
  assert.equal(f.run('ui.allFocusKey'),null);
  assert.equal(f.run('ui.allJumpPending'),true);
  assert.ok(!f.app.innerHTML.includes('all-focus'),name+' → 강조 카드 없음');
  const topsBefore=f.tops.length;
  f.flush();
  assert.equal(f.scrolls.length,0,name+' → 카드로 스크롤하지 않는다');
  assert.equal(f.tops.length,topsBefore+1,name+' → viewState.top으로 맨 위');
  assert.equal(f.run('ui.allJumpPending'),false);
  assert.equal(f.run('ui.allFocusKey'),null);
 }
});

test('v88: viewState.top이 없는 환경에서도 등록한 카드가 없으면 window.scrollTo({top:0})로 맨 위에 둔다',()=>{
 const f=fixture({viewState:'broken'});
 seedMain(f.run);
 prep(f.run,[BLOCKS.CLUBADD]);
 f.run('doReg()');
 const scrollToBefore=f.scrollTo.length;
 f.run('regGoAll()');
 assert.equal(f.scrollTo.length,scrollToBefore,'아직 스크롤하지 않는다');
 f.flush();
 assert.equal(f.scrolls.length,0);
 assert.equal(f.scrollTo.length,scrollToBefore+1);
 assert.deepEqual({...f.scrollTo[scrollToBefore]},{top:0,left:0,behavior:'instant'});
});

/* ---------- 3. 정렬 세 가지 모두에서 그대로 동작 ---------- */

test('v88: 날짜순·최신순·등록순 어느 정렬에서도 방금 등록한 그 카드를 찾아 점프한다',()=>{
 for(const mode of ['date_asc','date_desc','asc']){
  const f=fixture();
  seedMain(f.run);
  f.run(`ui.allSort='${mode}'`);
  prep(f.run,[BLOCKS.NEW_CM]);
  f.run('doReg()');
  const newId=f.run('W().posts[W().posts.length-1].id');
  const key=`all:${newId}`;
  assert.equal(f.run('ui.regAllTarget'),key,mode+' → 대상 키');
  f.run('regGoAll()');
  const h=f.app.innerHTML;
  assert.equal(f.run('ui.allSort'),mode,'정렬은 그대로 유지');
  assert.equal(focusCards(h).length,1,mode+' → 강조 카드 1장');
  assert.ok(focusCards(h)[0].includes(`data-scroll-key="${key}"`),mode+' → 그 카드가 그려져 있다');
  f.flush();
  assert.equal(f.scrolls.length,1,mode+' → 한 번 스크롤');
  assert.equal(f.scrolls[0].key,key,mode+' → 정확히 그 카드');
  assert.deepEqual({...f.scrolls[0].opts},{block:'start'});
 }
});

/* ---------- 4. 빠른 이동·토큰 ---------- */

test('v88: 60ms 안에 다시 등록→모아보기 보기를 하면 늦게 실행되는 이전 예약은 취소되고 마지막 것만 점프한다',()=>{
 const f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_CM]);
 f.run('doReg()');
 const id1=f.run('W().posts[W().posts.length-1].id');
 f.run('regGoAll()');
 // 60ms가 지나기 전에 다른 글을 또 등록하고 모아보기 보기
 prep(f.run,[BLOCKS.NEW_POST]);
 f.run('doReg()');
 const id2=f.run('W().posts[W().posts.length-1].id');
 assert.notEqual(id1,id2);
 f.run('regGoAll()');
 f.flush();
 assert.equal(f.scrolls.length,1,'마지막 예약 하나만 실행');
 assert.equal(f.scrolls[0].key,`all:${id2}`);
 assert.deepEqual(f.reveals,[`all:${id2}`]);
});

test('v88: 60ms 안에 다른 화면으로 가면 예약된 점프는 취소된다 (홈으로 가기·다른 글 열기)',()=>{
 // 홈으로 가기
 let f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_CM]);
 f.run('doReg()');
 f.run('regGoAll()');
 assert.equal(f.run('ui.allJumpPending'),true);
 f.run('goHome()');
 assert.equal(f.run('ui.allJumpPending'),false);
 assert.equal(f.run('ui.allFocusKey'),null);
 f.flush();
 assert.equal(f.scrolls.length,0,'홈으로 갔으면 점프하지 않는다');
 // 모아보기 보기 직후 다른 글을 열기
 f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_CM]);
 f.run('doReg()');
 f.run('regGoAll()');
 const ig=f.run("W().posts.find(p=>p.platform==='ig').id");
 f.run(`allOpen('post','${ig}')`);
 assert.equal(f.run('ui.tab'),'ig');
 f.flush();
 assert.equal(f.scrolls.length,0,'모아보기에서 다른 화면으로 갔으면 점프하지 않는다');
 assert.equal(f.run('ui.allJumpPending'),false,'플래그는 지워진다');
 assert.equal(f.run('ui.allFocusKey'),null);
});

/* ---------- 5. 새 분석·복원에서 대상 지우기 ---------- */

test('v88: 새 분석(mkPv)이나 복원(restore)에서는 ui.regAllTarget을 지운다',async()=>{
 const f=fixture();
 seedMain(f.run);
 prep(f.run,[BLOCKS.NEW_CM]);
 f.run('doReg()');
 assert.ok(f.run('ui.regAllTarget'));
 f.elements.ut={value:BLOCKS.NEW_POST};f.elements.uf={files:[]};
 f.run('mkPv()');
 assert.equal(f.run('ui.regAllTarget'),null,'새 분석');
 assert.equal(f.run('ui.regGo'),false);
 // 다시 등록한 뒤 잘못된 백업 복원 시도
 prep(f.run,[BLOCKS.NEW_POST]);
 f.run('doReg()');
 assert.ok(f.run('ui.regAllTarget'));
 await f.run("restore('{not json')");
 assert.equal(f.run('ui.regAllTarget'),null,'복원 실패');
 assert.equal(f.run('ui.regGo'),false);
});

/* ---------- 6. CSS ---------- */

test('v88 CSS: 모아보기 카드는 고정 헤더(44px)에 가리지 않는 scroll-margin-top을 갖고, all-focus는 1.8초 옅은 파랑 강조다',()=>{
 const card=cssRule('.all-card');
 assert.ok(card,'.all-card 규칙');
 assert.match(card,/scroll-margin-top:calc\(env\(safe-area-inset-top,0px\) \+ 48px\)/,'고정 헤더(safe-area+44px) 아래 48px');
 const focus=cssRule('.all-card.all-focus');
 assert.ok(focus,'.all-card.all-focus 규칙');
 assert.match(focus,/animation:allFocusCard 1\.8s ease-out both/);
 assert.ok(css.includes('@keyframes allFocusCard{0%{background-color:rgba(0,149,246,.20)}55%{background-color:rgba(0,149,246,.11)}100%{background-color:rgba(0,149,246,0)}}'));
 assert.ok(html.includes('@media(prefers-reduced-motion:reduce){.all-card.all-focus{animation:none;background-color:rgba(0,149,246,.14)}}'),'모션 줄이기 설정에서는 정지 강조');
 // v87의 돌아가기 버튼·아래 바 규칙은 그대로
 assert.ok(cssRule('nav .homebar button.hbtn.hbtn-allback'));
 assert.ok(cssRule('nav .homebar button.hbtn.hbtn-reg'));
 assert.ok(cssRule('.dm-allback'));
});

/* ---------- 7. 진짜 view-state.js: 예전에 보던 위치가 아니라 새 카드로 ---------- */

function scrollFixture(){
 const store=new Map(),elements={},listeners={},timers=[],raf=[];
 let rafId=0;
 const scrolls=[],reveals=[];
 const win={scrollY:0,addEventListener:(t,fn)=>{(listeners[t]??=[]).push(fn)},scrollTo(arg){const top=typeof arg==='object'?arg.top:arg;win.scrollY=Math.max(0,Number(top)||0)}};
 const keysOf=()=>[...app.innerHTML.matchAll(/data-scroll-key="([^"]+)"/g)].map(m=>m[1]);
 // CSS scroll-margin-top(안전 영역 0 + 48px)을 흉내 내는 scrollIntoView와 고정 높이 레이아웃(카드 높이 100·간격 120)
 const makeNode=key=>{const i=keysOf().indexOf(key);if(i<0)return null;return {
  dataset:{scrollKey:key},closest:()=>null,matches:()=>false,querySelector:()=>null,querySelectorAll:()=>[],
  getBoundingClientRect(){const top=100+i*120-win.scrollY;return {top,bottom:top+100,height:100,width:300}},
  scrollIntoView(opts){scrolls.push({key,opts:opts||null});win.scrollY=Math.max(0,100+i*120-48)}
 }};
 const app={innerHTML:'',children:[],
  classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}},
  querySelector(sel){if(sel==='.top')return {getBoundingClientRect:()=>({height:44})};const m=/^\[data-scroll-key="(.+)"\]$/.exec(sel);return m?makeNode(m[1]):null},
  querySelectorAll(sel){return sel==='[data-scroll-key]'?keysOf().map(makeNode).filter(Boolean):[]}
 };
 const history={state:null,scrollRestoration:'auto',entries:[],index:-1,
  replaceState(state){this.state=state;if(this.index<0)this.index=0;this.entries[this.index]=state},
  pushState(state){this.state=state;this.entries.splice(++this.index);this.entries[this.index]=state},
  back(){if(this.index>0){this.state=this.entries[--this.index];for(const fn of listeners.popstate||[])fn({state:this.state})}}
 };
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 // 실제 view-state.js를 먼저 싣고, 그 위에 앱 코드를 싣는다.
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:sel=>app.querySelector(sel),querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,window:win,history,localStorage,alert(){},navigator:{},document,
  ResizeObserver:class{observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{raf.push(fn);return ++rafId},cancelAnimationFrame(){},
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8'),context);
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'haeun.k',nick:'김하은',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],seen:{},last:{},dms:[],seq:0}]};
mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
`);
 const flushTimers=()=>{let guard=0;while(timers.length&&guard++<20){const t=timers.shift();t.fn()}};
 const flushRaf=()=>{let guard=0;while(raf.length&&guard++<20){const f=raf.shift();f()}};
 const fire=t=>{for(const fn of listeners[t]||[])fn({})};
 const posOf=key=>{const i=keysOf().indexOf(key);return i<0?null:100+i*120};
 return {run,win,app,history,flushTimers,flushRaf,fire,scrolls,reveals,posOf};
}

test('v88 (진짜 viewState): 예전에 보던 모아보기 위치(700)가 아니라 방금 등록한 카드 맨 위로 옮겨진다',()=>{
 const f=scrollFixture();
 seedMain(f.run);
 f.run("ui.tab='all';ui.view=null;render()");
 // 예전에 모아보기를 700만큼 내려서 보던 중이었다
 f.win.scrollY=700;
 f.fire('touchstart');
 // 모아보기 아래 등록 버튼 → 관리 화면(맨 위)
 f.run('allRegOpen()');
 assert.equal(f.run('ui.tab'),'ad');
 assert.equal(f.win.scrollY,0);
 f.run(`ui.pv={blocks:[${JSON.stringify(BLOCKS.NEW_CM)}]};ui.msg='';ui.regGo=false;ui.regAllTarget=null;render()`);
 f.run('doReg()');
 assert.equal(f.win.scrollY,0,'등록 결과는 관리 화면 맨 위');
 const newId=f.run('W().posts[W().posts.length-1].id');
 const key=`all:${newId}`;
 assert.equal(f.run('ui.regAllTarget'),key);
 f.run('regGoAll()');
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.run('ui.allPlat'),'all');
 // 60ms 전: viewState.after가 저장해 둔 예전 모아보기 위치(700)로 먼저 복원된다
 assert.equal(f.win.scrollY,700,'예약 전에는 예전 위치');
 // 60ms 뒤: 예약된 점프가 실제 카드로 옮긴다 (scroll-margin 48 → reveal offset 52)
 f.flushTimers();
 f.flushRaf();
 const target=f.posOf(key);
 assert.ok(target!=null,'새 카드가 모아보기에 그려져 있다');
 assert.notEqual(target-52,700,'예전에 보던 위치가 아니다');
 assert.equal(f.scrolls.length,1);
 assert.equal(f.scrolls[0].key,key);
 assert.deepEqual({...f.scrolls[0].opts},{block:'start'});
 assert.equal(f.win.scrollY,target-52,'viewState.reveal이 새 카드를 고정 헤더 아래(offset 52)에 붙든다');
 // 이후 이미지 로딩·리사이즈로 레이아웃이 흔들려도 예전 위치로 되돌아가지 않는다
 f.flushRaf();
 assert.equal(f.win.scrollY,target-52);
 // 다시 그려도 플래그가 이미 지워져 있어 스크롤을 또 움직이지 않는다
 const before=f.scrolls.length;
 f.run('render()');
 assert.equal(f.win.scrollY,target-52,'같은 화면을 다시 그려도 제자리');
 f.flushTimers();
 assert.equal(f.scrolls.length,before);
});

/* ---------- 8. 버전 ---------- */

test('서비스워커 캐시는 myverse-cloud-shell-v89, 전체 양식은 v89 기준이다',()=>{
 assert.ok(sw.includes("const cacheName='myverse-cloud-shell-v89';"));
 assert.match(sw,/const cacheName='myverse-cloud-shell-v\d+';/);
 const f=fixture();
 assert.match(f.run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v89 기준\)\]/);
});
