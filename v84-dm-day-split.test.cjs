const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v84 — 모아보기 DM을 방 하나=카드 하나가 아니라 '로컬 날짜(YYYY-MM-DD)'마다 카드 한 장으로 나눈다.
// 카드를 누르면 그 방의 맨 위가 아니라 그날 첫 메시지(focusMsgId)로 바로 스크롤되고 그 메시지가 잠깐 강조된다.
const mk=(y,m,d,h=12,mi=0)=>new Date(y,m-1,d,h,mi,0,0).getTime();
const T={
 created:mk(2025,1,1,12),
 d1a:mk(2026,3,10,0,5),d1b:mk(2026,3,10,23,55),
 d2a:mk(2027,10,5,9,0),d2b:mk(2027,10,5,9,5),d2c:mk(2027,10,5,18,0),
 d3a:mk(2030,11,23,12,0)
};
const ROOM='room-days';
const DAY1='2026-03-10',DAY2='2027-10-05',DAY3='2030-11-23';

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
 const flush=()=>{let guard=0;while(timers.length&&guard++<20){const t=timers.shift();t.fn()}};
 return {run,flush,timers,scrolls,reveals,domState};
}

const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const cards=h=>h.match(/<button type="button" class="all-card[\s\S]*?<\/button>/g)||[];
const plain=c=>c.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const dayOf=c=>{const m=/data-dm-day="([^"]*)"/.exec(c);return m?m[1]:''};
const days=h=>cards(h).map(dayOf).filter(Boolean);
const labels=h=>cards(h).map(c=>{
 const d=/data-dm-day="([^"]*)"/.exec(c);
 if(d)return 'dm:'+d[1];
 const p=/data-all-post="([^"]*)"/.exec(c);
 if(p)return 'post:'+p[1];
 return 'other';
});

function seedDays(run){
 run(`W().dms=[{id:'${ROOM}',members:['yuha.zip','seojun'],seq:10,createdAt:${T.created},msgs:[
  {id:'d1a',from:'yuha.zip',text:'3월 10일 첫 메시지',time:${T.d1a}},
  {id:'d1b',from:'seojun',text:'3월 10일 두 번째 메시지',time:${T.d1b}},
  {id:'d2a',from:'seojun',text:'[이미지 1: 가을 하늘]',time:${T.d2a}},
  {id:'d2b',from:'yuha.zip',text:'10월 5일 두 번째 메시지',time:${T.d2b}},
  {id:'d2c',from:'seojun',text:'10월 5일 마지막 메시지',time:${T.d2c}},
  {id:'d3a',from:'yuha.zip',text:'11월 23일 마지막 날 메시지',time:${T.d3a}}
 ]}];W().seq=20;`);
}
function seedPosts(run){
 const post=(id,time,seq)=>`{id:'${id}',platform:'ig',author:'yuha.zip',body:'${id} 본문',time:${time},seq:${seq},comments:[],imgs:[],likes:0}`;
 run(`W().posts=[${post('p-pre',mk(2026,2,1),1)},${post('p-mid1',mk(2026,12,1),2)},${post('p-mid2',mk(2028,1,15),3)},${post('p-after',mk(2031,1,1),4)}];W().uploads=[];`);
}

/* ---------- 1. 한 방 → 날짜마다 카드 한 장 ---------- */

test('한 DM 방의 메시지를 로컬 날짜(YYYY-MM-DD)별로 묶어 날짜마다 DM 카드 한 장을 만든다',()=>{
 const {run}=fixture();
 seedDays(run);
 const items=J(run,`allFeedItems(W()).filter(it=>it.kind==='dm').map(it=>({id:it.id,dayKey:it.dayKey,dt:it.dt,focusMsgId:it.focusMsgId,n:it.msgs.length,top:it.top,first:it.firstMsg&&it.firstMsg.id}))`);
 assert.equal(items.length,3,'한 방에 3개 날짜 → DM 카드 3장');
 assert.deepEqual(items.map(x=>x.id),[ROOM,ROOM,ROOM]);
 assert.deepEqual(items.map(x=>x.dayKey),[DAY1,DAY2,DAY3]);
 assert.deepEqual(items.map(x=>x.dt),[T.d1a,T.d2a,T.d3a],'날짜 기준(dt)은 그날 첫 메시지 시각');
 assert.deepEqual(items.map(x=>x.focusMsgId),['d1a','d2a','d3a'],'누르면 갈 그날 첫 메시지 ID');
 assert.deepEqual(items.map(x=>x.n),[2,3,1],'그날 메시지 수');
 assert.deepEqual(items.map(x=>x.first),['d1a','d2a','d3a']);
 assert.ok(items.every(x=>x.top===false));
 const h=run('allView(W())');
 assert.ok(h.includes('총 3개'));
 assert.equal(cards(h).length,3);
 assert.deepEqual(days(h),[DAY1,DAY2,DAY3]);
 assert.equal((h.match(/class="all-card all-dm"/g)||[]).length,3);
 assert.equal((h.match(/data-all-dm="room-days"/g)||[]).length,3);
});

test('모아보기 날짜순에서 날짜별 DM 카드는 그날 첫 메시지 시각으로 다른 게시물 사이에 차례로 끼어든다',()=>{
 const {run}=fixture();
 seedDays(run);seedPosts(run);
 const h=run('allView(W())'); // 기본 날짜순(date_asc)
 assert.ok(h.includes('총 7개'),'게시물 4 + DM 하루 카드 3');
 assert.deepEqual(labels(h),['post:p-pre','dm:'+DAY1,'post:p-mid1','dm:'+DAY2,'post:p-mid2','dm:'+DAY3,'post:p-after']);
 run("ui.allSort='date_desc'");
 assert.deepEqual(labels(run('allView(W())')),['post:p-after','dm:'+DAY3,'post:p-mid2','dm:'+DAY2,'post:p-mid1','dm:'+DAY1,'post:p-pre']);
});

/* ---------- 2. 카드 탭 → 그날 첫 메시지로 스크롤·강조 ---------- */

test('2027-10-05 DM 카드를 누르면 2026-03-10 맨 위도 2030-11-23 맨 아래도 아닌, 그날 첫 메시지(d2a)로 정확히 내려간다',()=>{
 const {run,flush,scrolls,reveals,domState}=fixture({reveal:true});
 seedDays(run);seedPosts(run);
 const h=run('allView(W())');
 const mid=cards(h).find(c=>c.includes(`data-dm-day="${DAY2}"`));
 assert.ok(mid,'10월 5일 카드');
 assert.ok(mid.includes('data-dm-jump="d2a"'));
 assert.ok(mid.includes(`onclick="allOpen('dm','${ROOM}','d2a')"`));
 assert.notEqual(J(run,'allFeedItems(W()).find(it=>it.kind===\'dm\'&&it.dayKey===\'2027-10-05\').focusMsgId'),'d1a');
 assert.notEqual(J(run,'allFeedItems(W()).find(it=>it.kind===\'dm\'&&it.dayKey===\'2027-10-05\').focusMsgId'),'d3a');
 run(`ui.tab='all';ui.view=null;ui.edit=true;ui.arm='p1';allOpen('dm','${ROOM}','d2a')`);
 assert.equal(run('ui.tab'),'ig');
 assert.deepEqual(J(run,'ui.view'),{t:'dm',id:ROOM});
 assert.equal(run('ui.dmFocusMsg'),'d2a','그날 첫 메시지 ID를 초점으로 잡는다');
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),true);
 // 그린 대화방 화면: d2a 줄 하나만 dm-focus로 강조되고 스크롤 훅이 붙는다
 const thread=domState.html;
 assert.equal((thread.match(/ dm-focus"/g)||[]).length,1,'초점 메시지 한 줄만 강조');
 const focusRow=(thread.match(/<div class="dm-row[^"]*dm-focus"[^>]*>/)||[])[0]||'';
 assert.ok(focusRow.includes('data-msg-id="d2a"'),focusRow);
 assert.ok(focusRow.includes(`data-scroll-key="dmmsg:${ROOM}:d2a"`),focusRow);
 assert.ok(!focusRow.includes('data-msg-id="d1a"')&&!focusRow.includes('data-msg-id="d3a"'));
 assert.equal(scrolls.length,0,'render 직후에는 아직 스크롤 전');
 flush();
 assert.equal(scrolls.length,1,'한 번만 스크롤');
 assert.equal(scrolls[0].sel,`.dm-row[data-msg-id="d2a"]`);
 assert.deepEqual({...scrolls[0].opts},{block:'start'});
 assert.ok(!scrolls.some(s=>s.sel==='.dm-end'));
 assert.deepEqual(reveals,[`dmmsg:${ROOM}:d2a`]);
 // 적용 뒤에는 플래그를 즉시 지워 다음 render가 스크롤을 되돌리지 않는다
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
 run('render()');
 assert.ok(!run('domState.html').includes('dm-focus'),'다시 그리면 강조는 사라진다');
 flush();
 assert.equal(scrolls.length,1,'다시 그려도 스크롤이 또 움직이지 않는다');
});

test('DM 하루 카드의 미리보기·날짜·메시지 수는 그날 메시지만 반영한다 (첫 메시지 dmPreview [이미지]→📷)',()=>{
 const {run}=fixture();
 seedDays(run);
 const h=run('allView(W())');
 const cs=cards(h);
 const d1=plain(cs.find(c=>c.includes(`data-dm-day="${DAY1}"`)));
 const d2c=cs.find(c=>c.includes(`data-dm-day="${DAY2}"`));
 const d2=plain(d2c);
 const d3=plain(cs.find(c=>c.includes(`data-dm-day="${DAY3}"`)));
 // 1일차: 첫 메시지 미리보기·그날 메시지 2개·날짜
 assert.ok(d1.includes('2026. 3. 10.'),d1);
 assert.ok(d1.includes('@yuha.zip: 3월 10일 첫 메시지'),d1);
 assert.ok(d1.includes('그날 메시지 2개'),d1);
 assert.ok(!d1.includes('3월 10일 두 번째 메시지'),'첫 메시지만 미리보기로 보여 준다');
 // 2일차: 첫 메시지가 [이미지] → 📷로 바뀐 미리보기, 메시지 3개, 다른 날짜 메시지 없음
 assert.ok(d2.includes('2027. 10. 5.'),d2);
 assert.ok(d2.includes('@seojun: 📷 가을 하늘'),d2);
 assert.ok(!d2.includes('[이미지 1:'),'미리보기에 [이미지] 태그가 남지 않는다');
 assert.ok(d2.includes('그날 메시지 3개'),d2);
 assert.ok(!d2.includes('10월 5일 마지막 메시지'),'그날의 첫 메시지만 미리보기');
 assert.ok(!d2.includes('3월 10일')&&!d2.includes('11월 23일'),'다른 날짜 메시지가 섞이지 않는다');
 assert.ok(d2.includes('정유하 ↔ 한서준'),'참가자 닉네임');
 assert.ok(d2c.includes('<b>DM</b>'),'보라색 DM 배지');
 // 3일차: 메시지 1개
 assert.ok(d3.includes('2030. 11. 23.'),d3);
 assert.ok(d3.includes('@yuha.zip: 11월 23일 마지막 날 메시지'),d3);
 assert.ok(d3.includes('그날 메시지 1개'),d3);
});

test('DM 필터 칩은 한 방의 날짜별 카드 3장을 모두 보여 주고 날짜순·최신순·등록순이 먹는다',()=>{
 const {run}=fixture();
 seedDays(run);seedPosts(run);
 run("ui.allPlat='dm';ui.allSort='date_asc'");
 let h=run('allView(W())');
 assert.ok(h.includes('총 7개'),'전체 개수는 게시물 포함 그대로');
 assert.equal(cards(h).length,3);
 assert.deepEqual(days(h),[DAY1,DAY2,DAY3]);
 assert.ok(cards(h).every(c=>c.includes('data-all="dm"')&&c.includes(`data-all-dm="${ROOM}"`)));
 run("ui.allSort='date_desc'");
 assert.deepEqual(days(run('allView(W())')),[DAY3,DAY2,DAY1]);
 run("ui.allSort='asc'");
 assert.deepEqual(days(run('allView(W())')),[DAY1,DAY2,DAY3]);
 // 다른 칩에는 DM이 섞이지 않는다
 run("ui.allPlat='ig';ui.allSort='date_asc'");
 h=run('allView(W())');
 assert.equal(cards(h).length,4);
 assert.ok(cards(h).every(c=>c.includes('data-all="ig"')&&!c.includes('data-all-dm')));
 run("ui.allPlat='bank'");
 assert.ok(!run('allView(W())').includes('data-all-dm'));
 run("ui.allPlat='all';ui.allSort='date_asc'");
});

test('시각이 없거나 잘못된 메시지는 한 장의 undated 카드로 묶이고 날짜순에서는 맨 뒤에 온다',()=>{
 const {run}=fixture();
 const dated=mk(2028,5,5,10);
 const post=mk(2028,5,5,9);
 run(`W().posts=[{id:'p-same',platform:'ig',author:'yuha.zip',body:'같은 날 게시물',time:${post},seq:1,comments:[],imgs:[],likes:0}];W().uploads=[];
W().dms=[{id:'mix',members:['yuha.zip','seojun'],msgs:[
 {id:'u1',from:'yuha.zip',text:'시각 없는 첫 메시지',time:null},
 {id:'u2',from:'seojun',text:'시각 없는 두 번째',time:NaN},
 {id:'u3',from:'yuha.zip',text:'시각도 없는 세 번째'},
 {id:'done1',from:'seojun',text:'날짜가 있는 메시지',time:${dated}}
]}]`);
 const items=J(run,`allFeedItems(W()).filter(it=>it.kind==='dm').map(it=>({dayKey:it.dayKey,dt:it.dt,focusMsgId:it.focusMsgId,n:it.msgs.length,top:it.top}))`);
 assert.equal(items.length,2,'undated 한 묶음 + 날짜 있는 하루');
 const und=items.find(x=>x.dayKey==='undated');
 assert.ok(und,'undated 그룹');
 assert.equal(und.dt,null);
 assert.equal(und.focusMsgId,'u1');
 assert.equal(und.n,3);
 assert.equal(und.top,false);
 const datedItem=items.find(x=>x.dayKey==='2028-05-05');
 assert.equal(datedItem.focusMsgId,'done1');
 assert.equal(datedItem.n,1);
 assert.equal(datedItem.dt,dated);
 const h=run('allView(W())');
 // 날짜 있는 게시물(09:00) → 날짜 있는 DM(10:00) → 시각 없는 undated 카드는 맨 뒤
 assert.deepEqual(labels(h),['post:p-same','dm:2028-05-05','dm:undated']);
 const card=cards(h).find(c=>c.includes('data-dm-day="undated"'));
 const p=plain(card);
 assert.ok(p.includes('@yuha.zip: 시각 없는 첫 메시지'),p);
 assert.ok(p.includes('그날 메시지 3개'),p);
 assert.ok(!/2028\./.test(p),'날짜를 모르는 카드에는 날짜를 지어내지 않는다');
 assert.ok(card.includes('data-dm-jump="u1"'));
});

test('메시지가 없는 빈 방은 1장의 빈 카드(top:true)로 남고 누르면 방 맨 위(.dm-chat)로 간다',()=>{
 const {run,flush,scrolls}=fixture();
 run("W().dms=[{id:'empty',members:['yuha.zip','haeun.k'],msgs:[],seq:1}]");
 const items=J(run,"allFeedItems(W()).filter(it=>it.kind==='dm').map(it=>({dayKey:it.dayKey,dt:it.dt,focusMsgId:it.focusMsgId,n:it.msgs.length,top:it.top}))");
 assert.deepEqual(items,[{dayKey:'empty',dt:null,focusMsgId:null,n:0,top:true}]);
 const h=run('allView(W())');
 const card=cards(h)[0];
 assert.equal(cards(h).length,1);
 assert.ok(card.includes('data-dm-jump="top"'));
 assert.ok(card.includes("allOpen('dm','empty','')"));
 assert.ok(plain(card).includes('대화를 시작해 보세요'));
 assert.ok(plain(card).includes('메시지 0개'));
 run("ui.tab='all';ui.view=null;allOpen('dm','empty','')");
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),true);
 assert.equal(run('ui.dmJumpPending'),true);
 assert.ok(!run('domState.html').includes('dm-focus'));
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,'.dm-chat');
 assert.deepEqual({...scrolls[0].opts},{block:'start'});
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
});

test('인스타 DM 목록에서 여는 보통 dmOpen은 v84에서도 맨 아래(.dm-end)로 가고 강조하지 않는다',()=>{
 const {run,flush,scrolls}=fixture();
 seedDays(run);
 run(`ui.dmFocusMsg='stale';ui.dmScrollTop=true;ui.dmJumpPending=true;ui.tab='ig';ui.view={t:'dm'};dmOpen('${ROOM}')`);
 assert.equal(run('ui.dmFocusMsg'),null);
 assert.equal(run('ui.dmScrollTop'),false);
 assert.equal(run('ui.dmJumpPending'),false);
 assert.ok(!run('domState.html').includes('dm-focus'));
 flush();
 assert.equal(scrolls.length,1);
 assert.equal(scrolls[0].sel,'.dm-end');
 assert.deepEqual({...scrolls[0].opts},{block:'end'});
});

test('날짜별 DM 카드는 방·날짜마다 다른 scroll-key와 정확한 data-dm-jump·onclick을 갖고, 강조 CSS(1.8s)·56px 여백이 있다',()=>{
 const {run}=fixture();
 seedDays(run);
 const h=run('allView(W())');
 const cs=cards(h);
 assert.equal(new Set(cs.map(c=>(/data-scroll-key="([^"]+)"/.exec(c)||[])[1])).size,3,'scroll-key가 날짜마다 겹치지 않는다');
 assert.deepEqual(cs.map(c=>(/data-dm-jump="([^"]+)"/.exec(c)||[])[1]),['d1a','d2a','d3a']);
 assert.deepEqual(cs.map(c=>(/onclick="([^"]+)"/.exec(c)||[])[1]),[
  `allOpen('dm','${ROOM}','d1a')`,
  `allOpen('dm','${ROOM}','d2a')`,
  `allOpen('dm','${ROOM}','d3a')`
 ]);
 assert.deepEqual(cs.map(c=>(/data-scroll-key="([^"]+)"/.exec(c)||[])[1]),[
  `all:dm:${ROOM}:${DAY1}`,`all:dm:${ROOM}:${DAY2}`,`all:dm:${ROOM}:${DAY3}`
 ]);
 assert.ok(html.includes('.dm-row{scroll-margin-top:calc(env(safe-area-inset-top,0px) + 56px)}'));
 assert.ok(html.includes('.dm-row.dm-focus{border-radius:18px;animation:dmFocusRow 1.8s ease-out both}'));
 assert.ok(html.includes('.dm-row.dm-focus .dm-b{animation:dmFocusBubble 1.8s ease-out both}'));
 assert.ok(html.includes('@keyframes dmFocusRow{'));
});

test('날짜별로 나눠 그려도 저장된 DM 방·메시지 데이터는 그대로고, seq·createdAt 없는 예전 방에도 새 값을 붙이지 않는다',()=>{
 const {run}=fixture();
 run(`W().dms=[{id:'legacy-days',members:['yuha.zip','seojun'],msgs:[
  {id:'l1',from:'yuha.zip',text:'첫날 메시지',time:${mk(2027,1,1,9)}},
  {id:'l2',from:'seojun',text:'둘째 날 메시지',time:${mk(2027,1,2,9)}}
 ]}]`);
 const before=run('JSON.stringify(W().dms)');
 for(const sort of ['date_asc','date_desc','asc','desc']){
  run(`ui.allSort='${sort}';ui.allPlat='all';allView(W())`);
 }
 run("ui.allPlat='dm';allView(W())");
 assert.equal(run('JSON.stringify(W().dms)'),before,'모아보기를 여러 번 그려도 데이터가 바뀌지 않는다');
 assert.equal(run('W().dms[0].seq'),undefined);
 assert.equal(run('W().dms[0].createdAt'),undefined);
 assert.equal(run('W().dms[0].msgs.length'),2);
 assert.deepEqual(J(run,'W().dms[0].msgs.map(m=>m.id)'),['l1','l2']);
 assert.equal(cards(run("ui.allPlat='dm';allView(W())")).length,2);
});

test('전체 모아보기에서는 통장 잔액 카드를 숨기고 실제 거래만 보여 주며, 은행 칩에서는 통장과 거래를 둘 다 보여 준다',()=>{
 const {run}=fixture();
 const txDay=mk(2026,3,10,9),postDay=mk(2026,3,11,9),tx2Day=mk(2026,3,12,10);
 run(`W().posts=[{id:'p1',platform:'ig',author:'yuha.zip',body:'게시물',time:${postDay},seq:1,comments:[],imgs:[],likes:0}];
W().uploads=[];
W().bank={accounts:[
 {id:'acc-no-date',name:'이서 개인통장',baseBalance:120000,seq:2},
 {id:'acc-with-tx',name:'가족 비상금통장',baseBalance:50000,seq:3}
],txns:[
 {id:'tx1',accountId:'acc-with-tx',amount:-6500,title:'커피',memo:'라떼',time:${txDay},seq:4},
 {id:'tx2',accountId:'acc-with-tx',amount:100000,title:'용돈',memo:'',time:${tx2Day},seq:5}
]};W().seq=5;`);
 // 전체: 통장 잔액 카드(bankacc)는 숨고 게시물·실제 거래만 날짜순으로 보인다
 run("ui.allPlat='all';ui.allSort='date_asc'");
 const all=run('allView(W())');
 assert.equal((all.match(/data-all-bankacc=/g)||[]).length,0,'전체에는 통장 잔액 카드가 없다');
 assert.ok(!all.includes('통장 잔액'));
 assert.ok(!all.includes('이서 개인통장'),'거래 없는 통장 카드도 전체에서 빠진다');
 assert.ok(!all.includes('120,000원')&&!all.includes('50,000원'),'통장 잔액 숫자도 통장 카드에는 안 뜬다');
 assert.equal((all.match(/data-all-banktx=/g)||[]).length,2,'실제 거래 카드 2장은 그대로');
 assert.equal(cards(all).length,3,'전체 카드 = 게시물 1 + 거래 2');
 const seqAll=['data-all-banktx="tx1"','data-all-post="p1"','data-all-banktx="tx2"'].map(t=>all.indexOf(t));
 assert.ok(seqAll.every(i=>i>=0)&&seqAll[0]<seqAll[1]&&seqAll[1]<seqAll[2],'거래·게시물이 날짜순으로 섞인다');
 // 은행 칩: 통장 잔액 카드와 거래 카드를 둘 다 보여 주고, 날짜 없는 통장은 맨 뒤에 둔다
 run("ui.allPlat='bank';ui.allSort='date_asc'");
 const bank=run('allView(W())');
 assert.equal((bank.match(/data-all-bankacc=/g)||[]).length,2,'은행 칩에는 통장 카드 2장');
 assert.equal((bank.match(/data-all-banktx=/g)||[]).length,2,'은행 칩에는 거래 카드 2장');
 assert.ok(bank.includes('data-all-bankacc="acc-no-date"')&&bank.includes('data-all-bankacc="acc-with-tx"'));
 assert.equal(cards(bank).length,4);
 const last=cards(bank)[cards(bank).length-1];
 assert.ok(plain(last).includes('이서 개인통장')&&!plain(last).includes('2026.'),'날짜 없는 통장은 은행 칩 날짜순 맨 뒤');
 run("ui.allPlat='all';ui.allSort='date_asc'");
});

test('서비스워커 캐시는 myverse-cloud-shell-v87, 전체 양식은 v87 기준이다',()=>{
 const {run}=fixture();
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v87';"));
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v87 기준\)\]/);
});
