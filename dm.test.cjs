const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const file=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=file.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// 세계관 하나를 들고 앱 스크립트를 그대로 실행한다. 브라우저 없이 화면 HTML까지 확인한다.
function fixture(){
 const timers=[],elements={};
 const document={getElementById:id=>elements[id]||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){},classList:{toggle(){}}}};
 const context=vm.createContext({console,structuredClone,Date,setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},ResizeObserver:class{},window:{},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},alert(){},navigator:{},document});
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`const world=mkWorld('테스트');S={cur:world.id,worlds:[world]};world.accounts=[{id:'alice',nick:'앨리스',emoji:'🌷',bio:'',type:'팬',verified:false,club:'',followers:0,following:0},{id:'bob',nick:'밥',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:0,following:0},{id:'carol',nick:'캐럴',emoji:'🎬',bio:'',type:'팬',verified:false,club:'',followers:0,following:0}];world.last={ig:'alice'};world.posts=[{id:'p1',platform:'ig',author:'alice',body:'기존 게시물',imgs:[],comments:[],likes:0,time:5}];world.hashes=[];world.uploads=[];world.liked={};world.episodes=[];save=async()=>{};render=()=>{};ui.tab='ig';`);
 const p={toJSON:v=>JSON.parse(JSON.stringify(v))};
 return {run,elements,timers,json:s=>JSON.parse(run(`JSON.stringify(${s})`))};
}
const T=new Date(2026,11,12,21,30).getTime();

test('DM 헤더: 두 계정과 @아이디: 내용 줄을 메시지로 읽음',()=>{
 const {run,json}=fixture();
 const raw=`@: Instagram DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 안녕!\n@bob: 오늘 경기 봤어?\n@alice: 봤지.\n9회 역전 대박이었어.`;
 const p=json(`parse(${JSON.stringify(raw)})`);
 assert.equal(p.platform,'dm');
 assert.deepEqual(p.members,['alice','bob']);
 assert.equal(p.msgs.length,3);
 assert.equal(p.msgs[0].from,'alice');
 assert.equal(p.msgs[2].text,'봤지.\n9회 역전 대박이었어.');
 assert.equal(p.postTime,new Date(2026,11,12,21,30).getTime());
 // 같은 뜻의 다른 헤더
 for(const head of ['인스타 DM','인스타그램 DM','DM']){
  assert.equal(json(`parse(${JSON.stringify(`@: ${head} | @alice,@bob\n@alice: 안녕`)})`).platform,'dm',head);
 }
 // 앳 없이 적은 계정도 읽는다
 assert.deepEqual(json(`parse("@: DM | alice, bob\\n@bob: 안녕")`).members,['alice','bob']);
});

test('DM 헤더 오류: 계정 수·참가자·본문을 확인',()=>{
 const {run,json}=fixture();
 assert.match(json(`parse("@: DM | @alice\\n@alice: 안녕")`).bad,/두 계정/);
 assert.match(json(`parse("@: DM | @alice, @bob, @carol\\n@alice: 안녕")`).bad,/두 계정/);
 assert.match(json(`parse("@: DM | @alice, @bob\\n@carol: 안녕")`).bad,/참가자가 아닌/);
 assert.match(json(`parse("@: DM | @alice, @bob\\n그냥 줄")`).bad,/형식/);
 assert.match(json(`parse("@: DM | @alice, @bob")`).bad,/내용이 없습니다/);
});

test('DM 방 생성: 없던 계정은 자동 생성하고 기존 계정 정보는 그대로',()=>{
 const {run,json}=fixture();
 const raw='@: DM | @alice, @dave\n\n@alice: 처음 인사\n@dave: 반가워요';
 run(`reg(W(),[${JSON.stringify(raw)}],${T},'테스트')`);
 const w=json('W()');
 assert.equal(w.dms.length,1);
 assert.deepEqual(w.dms[0].members,['alice','dave']);
 assert.equal(w.dms[0].msgs.length,2);
 assert.ok(w.dms[0].msgs.every(m=>m.id&&Number.isFinite(m.time)));
 assert.ok(w.dms[0].msgs[0].time<w.dms[0].msgs[1].time);
 const alice=w.accounts.find(a=>a.id=='alice');
 assert.equal(alice.nick,'앨리스');
 assert.equal(alice.emoji,'🌷');
 assert.ok(w.accounts.find(a=>a.id=='dave'),'새 계정이 만들어져야 함');
 // 게시물은 늘지 않는다
 assert.equal(w.posts.length,1);
});

test('DM 목록: 내 계정이 낀 방만 최신 메시지 순으로, 계정 전환도 반영',()=>{
 const {run}=fixture();
 run(`W().dms=[
  {id:'t1',members:['alice','bob'],msgs:[{id:'m1',from:'alice',text:'오래된 방',time:1000}]},
  {id:'t2',members:['alice','carol'],msgs:[{id:'m2',from:'carol',text:'최신 방',time:5000}]},
  {id:'t3',members:['bob','carol'],msgs:[{id:'m3',from:'bob',text:'남의 방',time:9000}]}
 ];ui.dmMe='alice';`);
 const html=run(`dmListView(W(),dmMeId(W()))`);
 assert.match(html,/aria-label="내 계정"/);
 assert.match(html,/aria-label="새 대화"/);
 assert.ok(html.indexOf('최신 방')<html.indexOf('오래된 방'),'최신 메시지가 위로');
 assert.ok(!html.includes('남의 방'));
 assert.match(html,/<option value="alice" selected>/);
 // 상대 정보: 프사 46px, 아이디
 assert.match(html,/width:46px;height:46px/);
 assert.match(html,/<b>bob<\/b>/);
 // 계정을 바꾸면 bob이 낀 방이 보인다
 run(`ui.dmMe='bob'`);
 const bob=run(`dmListView(W(),dmMeId(W()))`);
 assert.ok(bob.includes('오래된 방')&&bob.includes('남의 방')&&!bob.includes('최신 방'));
 assert.match(bob,/<option value="bob" selected>/);
});

test('내 계정 기본값: ui.dmMe → 마지막 인스타 계정 → 첫 계정',()=>{
 const {run}=fixture();
 assert.equal(run('dmMeId(W())'),'alice');
 run(`W().last={ig:'carol'}`);
 assert.equal(run('dmMeId(W())'),'carol');
 run(`ui.dmMe='bob'`);
 assert.equal(run('dmMeId(W())'),'bob');
 run(`ui.dmMe='없는사람';W().last={}`);
 assert.equal(run('dmMeId(W())'),'alice');
});

test('DM 채팅방: 내 말풍선은 오른쪽, 상대는 프사 달린 왼쪽, 날짜와 시간 표시',()=>{
 const {run}=fixture();
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[
  {id:'a1',from:'alice',text:'첫 번째',time:${T}},
  {id:'a2',from:'alice',text:'연속으로',time:${T+60000}},
  {id:'b1',from:'bob',text:'답장이야',time:${T+120000}},
  {id:'b2',from:'bob',text:'한참 뒤',time:${T+120000+360000+1}},
  {id:'a3',from:'alice',text:'다음 날',time:${T+86400000}}
 ]}];ui.dmMe='alice';ui.view={t:'dm',id:'t1'};`);
 const html=run(`dmThreadView(W(),'alice')`);
 // 상단: 뒤로가기, 상대 프사·아이디(프로필 이동), 대화방 삭제
 assert.match(html,/aria-label=뒤로/);
 assert.match(html,/class=dm-who onclick="ui\.view=\{t:'prof',id:'bob'\};render\(\)"/);
 assert.match(html,/aria-label="대화방 삭제"/);
 // 날짜 구분은 두 번(12일·13일)
 assert.equal((html.match(/class=dm-day/g)||[]).length,2);
 assert.match(html,/2026년 12월 12일/);
 // 내 메시지는 mine, 상대는 프사 28px
 assert.match(html,/class="dm-row mine first" data-msg="a1"/);
 assert.match(html,/class="dm-row first" data-msg="b1"><span class=dm-sp><span class=av style="width:28px;height:28px">/);
 assert.ok(!/dm-row mine first" data-msg="a1"><span class=dm-sp/.test(html));
 // 연속 발화는 first가 아니고, 5분 이상 벌어지면 다시 first
 assert.match(html,/class="dm-row mine" data-msg="a2"/);
 assert.match(html,/class="dm-row first" data-msg="b2"/);
 // 시간은 묶음의 마지막 메시지에만
 assert.equal((html.match(/class=dm-time/g)||[]).length,4);
 assert.match(html,/class=dm-time>오후 9:31/);
 // 본문은 이스케이프되고 **강조**는 굵게
 run(`W().dms[0].msgs[0].text='<b>x</b> **굵게**'`);
 const safe=run(`dmThreadView(W(),'alice')`);
 assert.match(safe,/&lt;b&gt;x&lt;\/b&gt; <b>굵게<\/b>/);
});

test('보내는 사람 1탭 토글: 나와 상대를 번갈아 보낸다',()=>{
 const {run,elements,timers}=fixture();
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[]}];ui.dmMe='alice';ui.view={t:'dm',id:'t1'};`);
 const html=run(`dmThreadView(W(),'alice')`);
 assert.match(html,/class="dm-as" aria-label="보내는 사람 바꾸기" onclick="dmFlip\(\)">나: @alice/);
 elements.dm_t={value:'내가 보낸다'};
 run(`dmSend('t1')`);
 run(`dmFlip()`);
 assert.match(run(`dmThreadView(W(),'alice')`),/>상대: @bob</);
 elements.dm_t={value:'상대가 답한다'};
 run(`dmSend('t1')`);
 run(`dmFlip()`);
 elements.dm_t={value:'다시 나'};
 run(`dmSend('t1')`);
 const msgs=JSON.parse(run('JSON.stringify(W().dms[0].msgs)'));
 assert.deepEqual(msgs.map(m=>m.from),['alice','bob','alice']);
 assert.deepEqual(msgs.map(m=>m.text),['내가 보낸다','상대가 답한다','다시 나']);
 assert.equal(msgs[0].id.length>0,true);
 assert.ok(Number.isFinite(msgs[2].time));
 // 빈 입력은 보내지 않는다
 elements.dm_t={value:'   '};
 run(`dmSend('t1')`);
 assert.equal(run('W().dms[0].msgs.length'),3);
 assert.equal(timers.length>0,true,'보낸 뒤 맨 아래로 이동을 예약');
});

test('새 대화: 계정을 고르거나 새 아이디를 입력해 바로 입장',()=>{
 const {run,elements}=fixture();
 run(`ui.dmMe='alice';ui.view={t:'dm'};ui.dmNew=1;`);
 const html=run(`dmNewHtml(W())`);
 assert.match(html,/id=dm_to/);
 assert.match(html,/list=dm_dl/);
 assert.match(html,/<b>bob<\/b>/);
 assert.match(html,/dmOpenWith\('carol'\)/);
 // 이미 있는 상대면 방을 새로 만들지 않는다
 elements.dm_to={value:'@bob'};
 run(`dmStart()`);
 assert.equal(run('W().dms.length'),1);
 assert.equal(run('W().dms[0].members.join()'),'alice,bob');
 assert.equal(run('ui.view.t'),'dm');
 assert.equal(run('ui.view.id'),run('W().dms[0].id'));
 // 새 아이디는 계정과 방을 만든다
 elements.dm_to={value:'dave'};
 run(`dmStart()`);
 assert.equal(run('W().dms.length'),2);
 assert.ok(run(`W().accounts.some(a=>a.id=='dave')`));
 assert.equal(run('ui.dmNew'),0);
 // 내 계정과는 대화할 수 없다
 const before=run('W().dms.length');
 elements.dm_to={value:'alice'};
 run(`dmStart()`);
 assert.equal(run('W().dms.length'),before);
 assert.match(run('ui.dmMsg'),/내 계정과는/);
});

test('일괄 등록: 같은 두 사람 방이 있으면 뒤에 이어 붙이고, 없으면 새 방',()=>{
 const {run,json}=fixture();
 const first='@: DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 하나\n@bob: 둘';
 const second='@: 인스타 DM | @bob, @alice\n\n@alice: 셋\n@bob: 넷';
 run(`reg(W(),[${JSON.stringify(first)}],${T},'테스트')`);
 run(`reg(W(),[${JSON.stringify(second)}],${T},'테스트')`);
 const w=json('W()');
 assert.equal(w.dms.length,1,'같은 두 사람은 한 방');
 assert.deepEqual(w.dms[0].msgs.map(m=>m.text),['하나','둘','셋','넷']);
 const times=w.dms[0].msgs.map(m=>m.time);
 assert.deepEqual(times.slice().sort((a,b)=>a-b),times,'시간순으로 저장');
 assert.ok(times[2]>times[1]);
 // 다른 상대는 새 방
 run(`reg(W(),[${JSON.stringify('@: DM | @alice, @carol\n\n@carol: 안녕')}],${T},'테스트')`);
 assert.equal(run('W().dms.length'),2);
});

test('일괄 취소(undo): 이 배치로 들어간 메시지만 정확히 지운다',()=>{
 const {run,json}=fixture();
 const first='@: DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 하나\n@bob: 둘';
 run(`reg(W(),[${JSON.stringify(first)}],${T},'테스트')`);
 const kept=json('W().dms[0].msgs');
 const second='@: DM | @alice, @bob\n\n@alice: 셋';
 run(`reg(W(),[${JSON.stringify(second)}],${T},'테스트')`);
 const merged=run('W().dms[0].msgs.length');
 assert.equal(merged,3);
 const u=json('W().uploads[0]');
 run(`ui.arm='';undo(${JSON.stringify(u.id)});undo(${JSON.stringify(u.id)})`);
 assert.deepEqual(json('W().dms[0].msgs'),kept,'기존 메시지는 그대로');
 assert.equal(run('W().uploads.length'),1);
 // 새로 만든 방은 통째로 사라지고 해시도 풀려 다시 올릴 수 있다
 const third='@: DM | @alice, @carol\n\n@carol: 처음';
 run(`reg(W(),[${JSON.stringify(third)}],${T},'테스트')`);
 assert.equal(run('W().dms.length'),2);
 const u2=json('W().uploads[0]');
 run(`ui.arm='';undo(${JSON.stringify(u2.id)});undo(${JSON.stringify(u2.id)})`);
 assert.equal(run('W().dms.length'),1);
 assert.equal(run(`W().hashes.includes(hash(${JSON.stringify(third)}))`),false);
});

test('메시지·대화방 삭제는 2단계 확인',()=>{
 const {run}=fixture();
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[{id:'a1',from:'alice',text:'하나',time:${T}},{id:'b1',from:'bob',text:'둘',time:${T+60000}}]}];ui.dmMe='alice';ui.view={t:'dm',id:'t1'};ui.dmDel=1;`);
 assert.match(run(`dmThreadView(W(),'alice')`),/aria-label="메시지 삭제"/);
 run(`dmDel('t1','a1')`);
 assert.equal(run('W().dms[0].msgs.length'),2,'첫 탭은 확인만');
 assert.match(run(`dmThreadView(W(),'alice')`),/삭제\?/);
 run(`dmDel('t1','a1')`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().dms[0].msgs.map(m=>m.id))')),['b1']);
 run(`dmDrop('t1')`);
 assert.equal(run('W().dms.length'),1);
 assert.match(run(`dmThreadView(W(),'alice')`),/삭제\?/);
 run(`dmDrop('t1')`);
 assert.equal(run('W().dms.length'),0);
 assert.equal(run('ui.view.t'),'dm');
 assert.equal(run('ui.view.id'),undefined);
});

test('인스타 화면: 상단 비행기 버튼이 DM 목록을 열고, DM 화면은 인스타 안에서 그려진다',()=>{
 const {run}=fixture();
 const feed=run('igView(W())');
 assert.match(feed,/aria-label="다이렉트 메시지" onclick="dmListOpen\(\)"/);
 assert.match(feed,/<span class=g>Instagram<\/span>/);
 run(`ui.view={t:'dm'}`);
 const dm=run('igView(W())');
 assert.match(dm,/<span class=g>DM<\/span>/);
 assert.match(dm,/아직 대화가 없습니다/);
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[{id:'m',from:'bob',text:'안녕',time:${T}}]}];ui.view={t:'dm',id:'t1'}`);
 assert.match(run('igView(W())'),/class=dm-chat/);
});

test('일괄 업로드 미리보기: DM 블록은 게시물로 세지 않고 DM으로 표시',()=>{
 const {run}=fixture();
 const raw='@: DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 하나\n@bob: 둘';
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(`@: Instagram | alice\n\n본문\n\n---\n\n${raw}`)})};`);
 const html=run('pvHtml(W())');
 assert.match(html,/게시물 1/);
 assert.match(html,/DM 1/);
 assert.match(html,/@alice ↔ @bob/);
 assert.match(html,/메시지 2/);
 assert.match(html,/2026-12-12 21:30/);
});

test('--- 로 나눈 두 DM 블록은 각각 다른 대화로 등록',()=>{
 const {run}=fixture();
 const text='@: DM | @alice, @bob\n\n@alice: 하나\n\n---\n\n@: DM | @alice, @carol\n\n@carol: 둘';
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(${JSON.stringify(text)}))`));
 assert.equal(blocks.length,2);
 assert.ok(blocks.every(b=>/^@: DM/.test(b)));
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(text)})};doReg();`);
 assert.equal(run('W().dms.length'),2);
 assert.equal(run('W().dms[0].msgs[0].text'),'하나');
});

test('기존 데이터 호환: dms가 없던 세계관은 그대로 열리고, 대화를 만들 때만 dms가 생긴다',()=>{
 const {run}=fixture();
 run('delete W().dms');
 const before=run('JSON.stringify(W())');
 assert.doesNotMatch(before,/"dms"/);
 // DM 화면을 열어도 예전 세계관 데이터는 손대지 않는다
 run(`ui.dmMe='alice';ui.view={t:'dm'}`);
 const html=run(`dmListView(W(),dmMeId(W()))`);
 assert.match(html,/아직 대화가 없습니다/);
 assert.equal(run('JSON.stringify(W())'),before);
 // 기존 인스타 게시물도 그대로 읽힌다
 run('ui.view=null');
 assert.match(run('igView(W())'),/기존 게시물/);
 assert.equal(run('W().posts.length'),1);
 // 실제로 대화를 만들면 그때 dms가 생기고 게시물·계정은 변하지 않는다
 run(`reg(W(),[${JSON.stringify('@: DM | @alice, @bob\n\n@alice: 안녕')}],${T},'테스트')`);
 assert.equal(run('W().dms.length'),1);
 assert.equal(run('W().posts.length'),1);
 assert.equal(run('W().accounts.length'),3);
});

test('DM 스타일: 파란 내 말풍선·연회색 상대 말풍선·입력창 안전영역',()=>{
 assert.match(file,/\.dm-row\.mine \.dm-b\{background:#0095F6;color:#fff\}/);
 assert.match(file,/\.dm-b\{[^}]*background:#EFEFEF/);
 assert.match(file,/:root\[data-theme=dark\] \.dm-b\{background:#262626/);
 assert.match(file,/\.dm-form\{[^}]*env\(safe-area-inset-bottom,0px\)/);
 assert.match(file,/#app\.dm-thread nav\{display:none\}/);
 assert.match(file,/const DM_HEAD=\/\^\(\?:instagram/);
});

test('render: 인스타 상단 비행기 버튼과 DM 화면이 실제 렌더 경로에 연결',()=>{
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const document={getElementById:id=>id==='app'?app:null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){},classList:{toggle(){}}}};
 const context=vm.createContext({console,structuredClone,Date,setTimeout:()=>0,clearTimeout:()=>{},ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},alert(){},navigator:{},document});
 const mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync></button>',writeState:async()=>{}};
 context.window.mv=mv;context.mv=mv;context.viewState={before:()=>[],after(){},back(){}};
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`const world=mkWorld('테스트');S={cur:world.id,worlds:[world]};world.accounts=[{id:'alice',nick:'앨리스'},{id:'bob',nick:'밥'}];world.posts=[];world.uploads=[];world.hashes=[];world.liked={};world.episodes=[];world.last={ig:'alice'};ui.tab='ig';save=async()=>{}`);
 run('render()');
 assert.match(app.innerHTML,/aria-label="다이렉트 메시지" onclick="dmListOpen\(\)"/);
 assert.equal(app.classList.contains('dm-on'),false);
 run(`dmListOpen()`);
 assert.match(app.innerHTML,/아직 대화가 없습니다/);
 assert.equal(app.classList.contains('dm-on'),true);
 assert.equal(app.classList.contains('dm-thread'),false);
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[{id:'m1',from:'bob',text:'안녕',time:${T}}]}];dmOpen('t1')`);
 assert.equal(app.classList.contains('dm-thread'),true);
 assert.match(app.innerHTML,/class=dm-chat/);
 assert.match(app.innerHTML,/id=dm_t/);
 // 하단 탭바와 떠 있는 버튼은 CSS(#app.dm-thread nav, #app.dm-on .fab)로 숨긴다
 assert.match(file,/#app\.dm-on \.fab\{display:none\}/);
 run(`ui.dmNew=1;render()`);
 assert.match(app.innerHTML,/id=dm_to/);
 run(`ui.dmNew=0;ui.view=null;render()`);
 assert.equal(app.classList.contains('dm-on'),false);
 assert.match(app.innerHTML,/<nav>/);
});
