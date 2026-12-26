const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v83
// 1) `모아보기`에서 DM 카드를 누르면 맨 아래(.dm-end)가 아니라 그 방을 등록한 일괄 등록(uploads[].dms[])의
//    첫 메시지(없으면 대화방 맨 위)로 바로 내려가고, 그 메시지가 잠깐 은은하게 강조된다.
// 2) `모아보기` 기본 정렬이 우주 안 날짜순(오래된→최신)이 되고, 알약은 날짜순·최신순·등록순 3개다.
function fixture({reveal=false}={}){
 const store=new Map(),elements={},timers=[],scrolls=[],reveals=[],domState={html:''};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const scrollEl=sel=>({scrollIntoView(opts){scrolls.push({sel,opts:opts||null})},classList:{add(){},remove(){}}});
 const doc={
  getElementById:id=>elements[id]||null,
  createElement:()=>({style:{},remove(){}}),
  body:{append(){}},
  querySelector(sel){
   const h=domState.html||'';
   if(sel==='.dm-end')return h.includes('class=dm-end')?scrollEl(sel):null;
   if(sel==='.dm-chat')return h.includes('class=dm-chat')?scrollEl(sel):null;
   if(sel==='.dm-row')return h.includes('class="dm-row')?scrollEl(sel):null;
   if(sel==='.dm-row.dm-focus')return h.includes(' dm-focus"')?scrollEl(sel):null;
   const m=/^\.dm-row\[data-msg-id="(.+)"\]$/.exec(sel);
   if(m)return h.includes(`data-msg-id="${m[1]}"`)?scrollEl(sel):null;
   return null;
  }
 };
 const vs={top(){},clearComposer(){},focusReply(){},back(){}};
 if(reveal)vs.reveal=k=>reveals.push(k);
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},viewState:vs,domState,
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){},
  document:doc});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'haeun.k',nick:'김하은',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{domState.html=igView(W())};`);
 // 새 페이지의 ui 기본값을 그대로 쓴다 — allSort 기본이 'date_asc'인지 이 파일에서 확인한다.
 const flush=()=>{let guard=0;while(timers.length&&guard++<20){const t=timers.shift();t.fn()}};
 return {run,flush,timers,scrolls,reveals,domState};
}

// v82 대표 차례: 인스타(#1) → DM1(#2) → 커뮤(#3) → 은행 통장(#4)·거래(#5·#6) → DM2(#7) → X(#8) → 인스스(#9)
const BLOCKS={
 IG:`@: Instagram | yuha.zip\n**작성일** 2030-11-23 10:00\n**좋아요** 128\n\n오늘 유니폼 공개했어요 🤍\n\n[이미지 1: 유니폼을 든 유하]`,
 DM1:`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-25 18:00\n\n@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ\n@seojun: 9회초에 바로 역전하네 미쳤다`,
 CM:`@: **커뮤니티**\n**작성일** 2030-11-10 09:00\n\n**[루나 래빗츠] 유하님 유니폼 미쳤다**\n\n작성자 | **루나팬**\n\n이게 실화냐 진짜 예쁘다\n\n**조회수** 1240\n**추천수** 48\n\n**댓글**\n**레빗팬** 인정합니다`,
 BANK:`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 정유하\n초기잔액: 1500000\n---\n2030-11-21 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼\n2030-11-21 09:00 | +2,400,000 | 구단 급여 | 11월 월급`,
 DM2:`@: Instagram DM | @yuha.zip, @haeun.k\n**작성일** 2030-11-26 20:00\n\n@haeun.k: 오늘 유니폼 공개 봤어?? 미쳤다 진짜\n@yuha.zip: 나 방금 봤어 연한 핑크가 너무 예뻐\n@haeun.k: 다음 경기 같이 가자!!`,
 X:`@: X | seojun\n**작성일** 2030-11-20 21:30\n**좋아요** 320\n**리트윗** 45\n**조회수** 12000\n\n오늘 경기 끝! 다들 수고했어요`,
 IGS:`@: Instagram Story | yuha.zip\n**작성일** 2030-11-01 02:30\n[질문: 유하님 유니폼 너무 예뻐요 ㅠㅠ]\n\n고마워요 🤍 좋은 꿈 꾸세요`
};
const add=(run,src,label='v83')=>run(`(()=>{const r=reg(W(),[${JSON.stringify(src)}],postNow(W()),${JSON.stringify(label)});return r.errors||null})()`);
function seedMain(run){
 add(run,BLOCKS.IG);add(run,BLOCKS.DM1);add(run,BLOCKS.CM);add(run,BLOCKS.BANK);add(run,BLOCKS.DM2);add(run,BLOCKS.X);add(run,BLOCKS.IGS);
}
const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const nos=h=>[...h.matchAll(/class="all-no">#(\d+)</g)].map(m=>Number(m[1]));
const cards=h=>h.match(/<button type="button" class="all-card[\s\S]*?<\/button>/g)||[];
const kinds=h=>[...h.matchAll(/class="all-card[^"]*" data-all="([^"]+)"(?: data-all-(post|bankacc|banktx|dm)="([^"]*)")?/g)].map(m=>[m[1],m[2]||'',m[3]||'']);
const plain=c=>c.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const allOpen=async(run,tid)=>{run(`ui.tab='all';ui.view=null;ui.edit=true;ui.arm='p1';allOpen('dm','${tid}')`)};

/* ---------- 1. 모아보기 DM 카드 → 맨 아래가 아니라 그 배치의 첫 메시지로 ---------- */

test('모아보기에서 DM 카드를 누르면 맨 아래(.dm-end)가 아니라 등록한 일괄 배치의 첫 메시지로 내려가고, 그 메시지가 강조된다',async()=>{
 const {run,flush,scrolls,reveals}=fixture({reveal:true});
 seedMain(run);
 const id=run('W().dms[0].id');
 const th=J(run,'W().dms[0]');
 const up=J(run,'W().uploads.find(u=>u.dms&&u.dms.some(g=>g.t===W().dms[0].id)).dms.find(g=>g.t===W().dms[0].id)');
 assert.deepEqual(up.ids,th.msgs.map(m=>m.id),'배치가 등록한 메시지 차례');
 const first=up.ids[0];
 await allOpen(run,id);
 // 상태: 열린 화면은 그 대화방, 초점은 배치의 첫 메시지, 맨 아래 아님
 assert.equal(run('ui.tab'),'ig');
 assert.deepEqual(J(run,'ui.view'),{t:'dm',id});
 assert.equal(run('ui.dmFocusMsg'),first);
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),true);
 // 그린 화면: 첫 메시지 줄에 data-msg-id·스크롤 훅·강조 클래스가 붙는다
 const h=run('domState.html');
 assert.match(h,/class="dm-row mine first dm-focus" data-msg="[^"]+" data-msg-id="[^"]+" data-scroll-key="dmmsg:[^"]+"/);
 assert.ok(h.includes(`data-msg-id="${first}"`));
 assert.ok(h.includes(`data-scroll-key="dmmsg:${id}:${first}"`));
 assert.equal((h.match(/ dm-focus"/g)||[]).length,1,'초점 메시지 한 줄만 강조');
 // 예약된 스크롤을 실행하면(60ms 뒤) 그 메시지로 block:'start', 맨 아래로는 가지 않는다
 assert.equal(scrolls.length,0,'render 직후에는 아직 스크롤하지 않는다');
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,`.dm-row[data-msg-id="${first}"]`);
 assert.deepEqual({...scrolls[0].opts},{block:'start'});
 assert.ok(!scrolls.some(s=>s.sel==='.dm-end'),'맨 아래(.dm-end)로 내려가지 않는다');
 assert.deepEqual(reveals,[`dmmsg:${id}:${first}`],'viewState.reveal로 스크롤 위치를 고정한다');
 // 적용 뒤에는 플래그를 지워 다시 그려도 스크롤을 되돌리지 않는다
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
 run('render()');
 assert.ok(!run('domState.html').includes('dm-focus'),'다시 그리면 강조는 남지 않는다');
 flush();
 assert.equal(scrolls.length,1,'다시 그려도 스크롤이 또 움직이지 않는다');
});

test('여러 번 일괄 등록해 메시지가 이어 붙은 방은 가장 먼저 등록한 배치의 첫 메시지로 간다',async()=>{
 const {run,flush,scrolls}=fixture();
 add(run,BLOCKS.DM1);
 add(run,`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-27 09:00\n\n@seojun: 아침부터 경기 영상 또 봄`);
 const id=run('W().dms[0].id');
 const msgs=J(run,'W().dms[0].msgs.map(m=>m.id)');
 assert.equal(msgs.length,3);
 const newer=J(run,'W().uploads[0].dms.find(g=>g.t===W().dms[0].id)');
 assert.equal(newer.created,false,'나중 배치는 이어 붙인 기록');
 assert.deepEqual(newer.ids,[msgs[2]]);
 await allOpen(run,id);
 assert.equal(run('ui.dmFocusMsg'),msgs[0],'나중에 붙인 메시지가 아니라 처음 등록한 배치의 첫 메시지');
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,`.dm-row[data-msg-id="${msgs[0]}"]`);
 // 나중 배치가 우주 안 날짜상 더 이른 메시지여도 기준은 '먼저 등록한 배치의 첫 메시지'다
 add(run,`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-20 10:00\n\n@yuha.zip: 아주 예전 날짜로 뒤늦게 붙인 메시지`);
 const msgs2=J(run,'W().dms[0].msgs.map(m=>m.id)');
 assert.notEqual(msgs2[0],msgs[0],'시간순으로 다시 놓이면 새 메시지가 배열 맨 앞에 온다');
 run('ui.dmFocusMsg=null;ui.dmScrollTop=false;ui.dmJumpPending=false;ui.tab="all";ui.view=null;');
 scrolls.length=0;
 await allOpen(run,id);
 assert.equal(run('ui.dmFocusMsg'),msgs[0],'배열 맨 앞이 아니라 처음 등록한 배치의 첫 메시지');
 flush();
 assert.equal(scrolls[0].sel,`.dm-row[data-msg-id="${msgs[0]}"]`);
});

test('일괄 등록 기록이 없는 예전 DM 방은 대화방의 첫 메시지(맨 위)로 간다',async()=>{
 const {run,flush,scrolls}=fixture();
 run(`W().dms=[{id:'legacy',members:['yuha.zip','seojun'],msgs:[
  {id:'lm1',from:'seojun',text:'예전 첫 메시지',time:${Date.UTC(2030,10,1,3,0)}},
  {id:'lm2',from:'yuha.zip',text:'두 번째 메시지',time:${Date.UTC(2030,10,1,3,5)}},
  {id:'lm3',from:'seojun',text:'마지막 메시지',time:${Date.UTC(2030,10,1,3,9)}}
 ]}]`);
 await allOpen(run,'legacy');
 assert.equal(run('ui.dmFocusMsg'),'lm1');
 assert.equal(run('ui.dmScrollTop'),false);
 const h=run('domState.html');
 assert.ok(h.includes('class="dm-row first dm-focus" data-msg="lm1" data-msg-id="lm1" data-scroll-key="dmmsg:legacy:lm1"'));
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,'.dm-row[data-msg-id="lm1"]');
 assert.deepEqual({...scrolls[0].opts},{block:'start'});
 assert.ok(!scrolls.some(s=>s.sel==='.dm-end'));
});

test('메시지가 없는 빈 방은 강조 없이 방 맨 위(.dm-chat)로 가고, 적용 뒤 플래그가 지워진다',async()=>{
 const {run,flush,scrolls}=fixture();
 run("W().dms=[{id:'empty',members:['yuha.zip','haeun.k'],msgs:[],seq:1}]");
 await allOpen(run,'empty');
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),true);
 assert.equal(run('ui.dmJumpPending'),true);
 assert.ok(!run('domState.html').includes('dm-focus'));
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,'.dm-chat');
 assert.deepEqual({...scrolls[0].opts},{block:'start'});
 assert.ok(!scrolls.some(s=>s.sel==='.dm-end'));
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
});

test('인스타 DM 목록에서 여는 보통 dmOpen은 예전처럼 맨 아래(.dm-end)로 가고 강조하지 않는다',()=>{
 const {run,flush,scrolls}=fixture();
 seedMain(run);
 const id=run('W().dms[0].id');
 // 앞서 모아보기에서 남은 초점 플래그가 있어도 보통 dmOpen은 지운다
 run(`ui.dmFocusMsg='stale';ui.dmScrollTop=true;ui.dmJumpPending=true;ui.tab='ig';ui.view={t:'dm'};dmOpen('${id}')`);
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
 assert.ok(!run('domState.html').includes('dm-focus'));
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,'.dm-end');
 assert.deepEqual({...scrolls[0].opts},{block:'end'});
});

test('모아보기에서 없는 방을 열면 아무것도 바꾸지 않고 스크롤도 예약하지 않는다',()=>{
 const {run,flush,timers,scrolls}=fixture();
 seedMain(run);
 run("ui.tab='all';ui.view=null;ui.dmFocusMsg=null;ui.dmScrollTop=false;ui.dmJumpPending=false");
 const before=timers.length;
 run("allOpen('dm','nope')");
 assert.equal(run('ui.tab'),'all');
 assert.equal(run('ui.view'),null);
 assert.equal(run('ui.dmJumpPending'),false);
 assert.equal(timers.length,before,'스크롤 예약 없음');
 flush();
 assert.equal(scrolls.length,0);
});

test('60ms 안에 다른 방을 열면 먼저 예약된 스크롤은 취소되고 나중에 연 방만 내려간다',async()=>{
 const {run,flush,scrolls}=fixture();
 seedMain(run);
 const id1=run('W().dms[0].id'),id2=run('W().dms[1].id');
 const first2=J(run,'W().dms[1].msgs[0].id');
 await allOpen(run,id1);
 await allOpen(run,id2);
 flush();
 assert.equal(scrolls.length,1,'나중에 연 방 것만 스크롤한다');
 assert.equal(scrolls[0].sel,`.dm-row[data-msg-id="${first2}"]`);
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmJumpPending'),false);
});

test('DM 강조·스크롤 여백 CSS와 allDmCard의 이동 안내(data-dm-jump·그날 첫 메시지로)가 있다',()=>{
 const {run}=fixture();
 seedMain(run);
 // 윗 고정 헤더에 메시지가 가리지 않도록 scroll-margin-top을 둔다
 assert.ok(html.includes('.dm-row{scroll-margin-top:calc(env(safe-area-inset-top,0px) + 56px)}'));
 assert.ok(html.includes('.dm-chat{scroll-margin-top:calc(env(safe-area-inset-top,0px) + 52px)}'));
 assert.ok(html.includes('.dm-row.dm-focus{border-radius:18px;animation:dmFocusRow 1.8s ease-out both}'));
 assert.ok(html.includes('@keyframes dmFocusRow{'));
 // v84 DM 카드는 어느 메시지로 가는지 훅과 '그날 첫 메시지로' 안내를 보여 준다
 const dmIds=J(run,'W().dms.map(t=>t.id)');
 const firsts=J(run,'W().dms.map(t=>t.msgs[0].id)');
 const h=run('allView(W())');
 const cs=cards(h);
 const c1=cs.find(c=>c.includes(`data-all-dm="${dmIds[0]}"`));
 assert.ok(c1.includes(`data-dm-jump="${firsts[0]}"`));
 assert.ok(c1.includes(`onclick="allOpen('dm','${dmIds[0]}','${firsts[0]}')"`));
 assert.ok(plain(c1).includes('그날 첫 메시지로'));
 assert.ok(plain(c1).includes('@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ'),'그날 첫 메시지 미리보기');
});

/* ---------- 2. 모아보기 날짜순 정렬 (v83 기본) ---------- */

test('모아보기의 기본 정렬은 날짜순(오래된→최신)이고, 알약은 날짜순·최신순·등록순 3개다',()=>{
 const {run}=fixture();
 assert.equal(run('ui.allSort'),'date_asc','새로 연 화면의 기본값');
 seedMain(run);
 const h=run('allView(W())');
 assert.deepEqual([...h.matchAll(/data-sort="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(m=>[m[1],m[2]]),
  [['date_asc','날짜순'],['date_desc','최신순'],['asc','등록순']]);
 assert.ok(h.includes('class="on" aria-pressed="true" data-sort="date_asc" onclick="ui.allSort=\'date_asc\';render()">날짜순</button>'));
 assert.ok(h.includes("ui.allSort='date_desc';render()"));
 assert.ok(h.includes("ui.allSort='asc';render()"));
 // v84 우주 안 날짜(오래된→최신, 전체): 인스스(11-01) → 커뮤(11-10) → X(11-20) → 거래 09:00(#6) → 거래 14:20(#5) → 인스타(11-23) → DM1(11-25) → DM2(11-26)
 // (통장 잔액 카드 #4는 전체에서 빠지고 은행 칩에서만 보인다)
 assert.ok(h.includes('총 9개'));
 assert.deepEqual(nos(h),[9,3,8,6,5,1,2,7]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['igs','cm','x','bank','bank','ig','dm','dm']);
 assert.deepEqual(kinds(h).map(k=>k[1]),['post','post','post','banktx','banktx','post','dm','dm']);
 assert.ok(!h.includes('data-all-bankacc'));
 // #N은 정렬과 무관하게 등록 번호 그대로다
 assert.deepEqual(J(run,'W().dms.map(t=>t.seq)'),[2,7]);
 assert.deepEqual(J(run,'W().bank.accounts.map(a=>a.seq)'),[4]);
 assert.ok(plain(cards(h)[3]).includes('#6 은행 생활비 통장 2030. 11. 21. 09:00'));
 assert.ok(plain(cards(h)[4]).includes('#5 은행 생활비 통장 2030. 11. 21. 14:20'));
 // v84 DM 카드는 그날 날짜를 보여 주고, 그날 첫 메시지 시각이 곧 날짜순 기준이다
 assert.ok(plain(cards(h)[6]).includes('#2 DM @yuha.zip ↔ @seojun 2030. 11. 25.'));
 assert.ok(plain(cards(h)[7]).includes('#7 DM @yuha.zip ↔ @haeun.k 2030. 11. 26.'));
 // 플랫폼 필터 칩 10개는 그대로
 assert.deepEqual([...h.matchAll(/data-chip="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(m=>[m[1],m[2]]),
  [['all','전체'],['ig','인스타'],['igs','인스스'],['cm','커뮤니티'],['eta','에타'],['x','X'],['yt','유튜브'],['ms','M스포츠'],['bank','은행'],['dm','DM']]);
});

test('최신순(date_desc)은 늦은 날짜부터, 등록순(asc)은 #1→#N 그대로, 예전 desc는 등록 역순이다',()=>{
 const {run}=fixture();
 seedMain(run);
 run("ui.allSort='date_desc'");
 let h=run('allView(W())');
 assert.ok(h.includes('class="on" aria-pressed="true" data-sort="date_desc" onclick="ui.allSort=\'date_desc\';render()">최신순</button>'));
 // v84 11-26 → 11-25 → 11-23 → 11-21 14:20(#5) → 11-21 09:00(#6) → 11-20 → 11-10 → 11-01 (통장 #4는 빠짐)
 assert.deepEqual(nos(h),[7,2,1,5,6,8,3,9]);
 run("ui.allSort='asc'");
 h=run('allView(W())');
 assert.ok(h.includes('class="on" aria-pressed="true" data-sort="asc" onclick="ui.allSort=\'asc\';render()">등록순</button>'));
 assert.deepEqual(nos(h),[1,2,3,5,6,7,8,9]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','dm','cm','bank','bank','dm','x','igs']);
 run("ui.allSort='desc'");
 assert.deepEqual(nos(run('allView(W())')),[9,8,7,6,5,3,2,1]);
 // 알 수 없는 값은 날짜순으로 돌아온다
 run("ui.allSort='weird'");
 assert.deepEqual(nos(run('allView(W())')),[9,3,8,6,5,1,2,7]);
});

test('날짜순에서도 필터 칩이 같이 먹는다 — DM 칩은 날짜순, 은행 칩은 통장·거래 날짜순',()=>{
 const {run}=fixture();
 seedMain(run);
 const pick=chip=>{run(`ui.allPlat=${JSON.stringify(chip)}`);return run('allView(W())')};
 let dm=pick('dm');
 assert.deepEqual(nos(dm),[2,7]);
 assert.deepEqual(kinds(dm).map(k=>k[0]),['dm','dm']);
 run("ui.allSort='date_desc'");
 dm=pick('dm');
 assert.deepEqual(nos(dm),[7,2]);
 const bank=pick('bank');
 assert.deepEqual(nos(bank),[5,4,6]);
 run("ui.allSort='date_asc'");
 assert.deepEqual(nos(pick('bank')),[4,6,5]);
 const ig=pick('ig');
 assert.deepEqual(nos(ig),[1]);
 assert.deepEqual(nos(pick('igs')),[9]);
 assert.ok(pick('eta').includes('이 플랫폼에 등록된 게시물이 없어요.'));
 run("ui.allPlat='all'");
});

test('DM 방은 여러 날에 걸치면 날짜마다 카드로 나뉘어 그날 첫 메시지 시각으로 날짜순에 놓인다',()=>{
 const {run}=fixture();
 add(run,BLOCKS.IG);      // #1 11-23
 add(run,BLOCKS.DM2);     // #2 11-26
 add(run,BLOCKS.X);       // #3 11-20
 // 여러 날에 걸친 방: 11-01 카드(#4)와 11-28 카드(#5)로 나뉜다
 run(`W().dms.push({id:'long',members:['yuha.zip','seojun'],seq:4,msgs:[
  {id:'a',from:'yuha.zip',text:'11월 1일 시작',time:${Date.UTC(2030,10,1,1,0)}},
  {id:'b',from:'seojun',text:'11월 28일 마무리',time:${Date.UTC(2030,10,28,1,0)}}
 ]})`);
 let h=run('allView(W())');   // 기본 날짜순
 // 긴 방 11-01(#4) → X(11-20) → 인스타(11-23) → DM2(11-26) → 긴 방 11-28(#5)
 assert.ok(h.includes('총 5개'));
 assert.deepEqual(nos(h),[4,3,1,2,5]);
 run("ui.allSort='date_desc'");
 assert.deepEqual(nos(run('allView(W())')),[5,2,1,3,4]);
});

test('전체에서는 통장 잔액 카드를 숨기고, 은행 칩에서는 날짜 없는 통장·메시지 없는 빈 방까지 숨기지 않고 날짜순 맨 뒤에 둔다',()=>{
 const {run}=fixture();
 add(run,BLOCKS.IG); // 11-23
 run(`W().bank={accounts:[
  {id:'noDate',name:'날짜 없는 통장',baseBalance:1000,seq:5},
  {id:'hasTx',name:'거래 있는 통장',baseBalance:0,seq:6}
 ],txns:[
  {id:'tx1',accountId:'hasTx',amount:-100,title:'커피',time:${Date.UTC(2030,10,5,1,0)},seq:7}
 ]};
 W().dms.push({id:'emptyRoom',members:['yuha.zip','seojun'],seq:8,msgs:[]});
 W().seq=8;`);
 let h=run('allView(W())');   // 전체 · 날짜순
 assert.ok(h.includes('총 5개'),'개수는 전체 항목 기준 그대로');
 // 전체: 거래(11-05 #4) → 인스타(11-23 #1) → 메시지 없는 빈 방(#5, 날짜 모름). 통장 잔액 #2·#3은 빠진다.
 assert.deepEqual(kinds(h).map(k=>k[0]),['bank','ig','dm']);
 assert.deepEqual(kinds(h).map(k=>k[1]),['banktx','post','dm']);
 assert.deepEqual(nos(h),[4,1,5]);
 assert.ok(!h.includes('data-all-bankacc'));
 const cs=cards(h);
 assert.ok(plain(cs[2]).includes('대화를 시작해 보세요'));
 // 최신순에서도 날짜를 모르는 빈 방은 맨 뒤
 run("ui.allSort='date_desc'");
 h=run('allView(W())');
 assert.deepEqual(kinds(h).map(k=>k[1]),['post','banktx','dm']);
 assert.deepEqual(nos(h),[1,4,5]);
 // 등록순에서도 전체에는 통장 잔액 없이 게시물·거래·빈 방만
 run("ui.allSort='asc'");
 h=run('allView(W())');
 assert.deepEqual(nos(h),[1,4,5]);
 assert.deepEqual(kinds(h).map(k=>k[1]),['post','banktx','dm']);
 // 은행 칩에서는 통장 2개(날짜 없는 통장 포함)와 거래가 모두 보이고, 날짜 모르는 통장은 날짜순 맨 뒤
 run("ui.allPlat='bank';ui.allSort='date_asc'");
 h=run('allView(W())');
 // 통장 hasTx(가장 이른 거래 11-05, 같은 시각 tie는 seq 6<7, #3) → 거래 11-05 #4 → 날짜 모르는 통장(#2)
 assert.deepEqual(kinds(h).map(k=>k[1]),['bankacc','banktx','bankacc']);
 assert.deepEqual(nos(h),[3,4,2]);
 assert.ok(plain(cards(h)[2]).includes('날짜 없는 통장'));
 run("ui.allPlat='all';ui.allSort='date_asc'");
});

/* ---------- 3. 버전 ---------- */

test('서비스워커 캐시는 myverse-cloud-shell-v89, 전체 양식은 v89 기준이다',()=>{
 const {run}=fixture();
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v89';"));
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v89 기준\)\]/);
});
