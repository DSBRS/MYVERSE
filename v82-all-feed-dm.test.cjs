const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v82 — `모아보기`에 인스타 DM 대화방(w.dms)도 등록한 차례 한 줄로 넣는다.
// DM 카드는 참가자(@a ↔ @b · 닉네임), 마지막 메시지 미리보기, 메시지 수, 우주 안 날짜·시각, DM 배지를 보여 주고
// 누르면 그 대화방으로 바로 들어간다. 새 DM 방은 nextRegSeq(w)로 등록 번호(seq)를 받는다.
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  setTimeout:()=>0,clearTimeout(){},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];rendered=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'haeun.k',nick:'김하은',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
// v83: 실제 기본 정렬은 날짜순(ui.allSort='date_asc')이지만(기본값은 v83-dm-jump-top.test.cjs에서 확인),
// 이 파일은 등록한 차례(ui.allSort='asc') 기준으로 모아보기 DM 카드 차례를 확인한다.
ui.tab='all';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.allSort='asc';ui.allPlat='all';`);
 return {run,elements};
}

// 대화방 두 개(같은 세계관의 인기 캐릭터). 우주 안 날짜(작성일)는 등록 차례와 일부러 어긋나게 둔다.
const BLOCKS={
 IG:`@: Instagram | yuha.zip\n**작성일** 2030-11-23 10:00\n**좋아요** 128\n\n오늘 유니폼 공개했어요 🤍\n\n[이미지 1: 유니폼을 든 유하]`,
 DM1:`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-25 18:00\n\n@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ\n@seojun: 9회초에 바로 역전하네 미쳤다`,
 CM:`@: **커뮤니티**\n**작성일** 2030-11-10 09:00\n\n**[루나 래빗츠] 유하님 유니폼 미쳤다**\n\n작성자 | **루나팬**\n\n이게 실화냐 진짜 예쁘다\n\n**조회수** 1240\n**추천수** 48\n\n**댓글**\n**레빗팬** 인정합니다`,
 BANK:`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 정유하\n초기잔액: 1500000\n---\n2030-11-21 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼\n2030-11-21 09:00 | +2,400,000 | 구단 급여 | 11월 월급`,
 DM2:`@: Instagram DM | @yuha.zip, @haeun.k\n**작성일** 2030-11-26 20:00\n\n@haeun.k: 오늘 유니폼 공개 봤어?? 미쳤다 진짜\n@yuha.zip: 나 방금 봤어 연한 핑크가 너무 예뻐\n@haeun.k: 다음 경기 같이 가자!!`,
 X:`@: X | seojun\n**작성일** 2030-11-20 21:30\n**좋아요** 320\n**리트윗** 45\n**조회수** 12000\n\n오늘 경기 끝! 다들 수고했어요`,
 IGS:`@: Instagram Story | yuha.zip\n**작성일** 2030-11-01 02:30\n[질문: 유하님 유니폼 너무 예뻐요 ㅠㅠ]\n\n고마워요 🤍 좋은 꿈 꾸세요`
};

function add(run,src,label='v82'){return run(`(()=>{const r=reg(W(),[${JSON.stringify(src)}],postNow(W()),${JSON.stringify(label)});return r.errors||null})()`)}

// 대표 차례: 인스타(#1) → DM1(#2) → 커뮤(#3) → 은행 통장(#4)·거래(#5·#6) → DM2(#7) → X(#8) → 인스스(#9)
function seedMain(run){
 add(run,BLOCKS.IG);add(run,BLOCKS.DM1);add(run,BLOCKS.CM);add(run,BLOCKS.BANK);add(run,BLOCKS.DM2);add(run,BLOCKS.X);add(run,BLOCKS.IGS);
}

const nos=h=>[...h.matchAll(/class="all-no">#(\d+)</g)].map(m=>Number(m[1]));
const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const cards=h=>h.match(/<button type="button" class="all-card[\s\S]*?<\/button>/g)||[];
const kinds=h=>[...h.matchAll(/class="all-card[^"]*" data-all="([^"]+)"(?: data-all-(post|bankacc|banktx|dm)="([^"]*)")?/g)].map(m=>[m[1],m[2]||'',m[3]||'']);
const plain=c=>c.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

/* ---------- 1. 등록한 차례(1→N)에 DM이 게시물·은행 사이사이 섞여 들어간다 ---------- */

test('모아보기 한 줄에 DM 대화방이 게시물·은행과 등록한 차례대로 섞여 보이고, 카드에 참가자·미리보기·메시지 수·날짜·DM 배지가 뜬다',()=>{
 const {run}=fixture();
 seedMain(run);
 const h=run('allView(W())');
 assert.ok(h.includes('총 9개'));
 // v84 전체: #1 인스타 → #2 DM1 → #3 커뮤 → #5·#6 은행 거래 → #7 DM2 → #8 X → #9 인스스 (통장 잔액 #4는 전체에서 빠진다)
 assert.deepEqual(nos(h),[1,2,3,5,6,7,8,9]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','dm','cm','bank','bank','dm','x','igs']);
 assert.deepEqual(kinds(h).map(k=>k[1]),['post','dm','post','banktx','banktx','dm','post','post']);
 assert.ok(!h.includes('data-all-bankacc'),'전체 모아보기에는 통장 잔액 카드가 없다');
 const dmIds=J(run,'W().dms.map(t=>t.id)');
 const firstIds=J(run,'W().dms.map(t=>t.msgs[0].id)');
 assert.equal(kinds(h)[1][2],dmIds[0]);
 assert.equal(kinds(h)[5][2],dmIds[1]);
 const cs=cards(h);
 // v84 DM1: @yuha.zip ↔ @seojun · 닉네임 정유하 ↔ 한서준 · 그날 첫 메시지 미리보기 · 그날 메시지 2개 · 날짜(11-25)
 const dm1=cs[1];
 assert.ok(dm1.includes('class="all-card all-dm"'));
 assert.ok(dm1.includes(`data-all="dm"`));
 assert.ok(dm1.includes(`data-all-dm="${dmIds[0]}"`));
 assert.ok(dm1.includes(`onclick="allOpen('dm','${dmIds[0]}','${firstIds[0]}')"`));
 assert.ok(dm1.includes('<b>DM</b>'),'DM 배지');
 const p1=plain(dm1);
 assert.ok(p1.includes('#2 DM @yuha.zip ↔ @seojun 2030. 11. 25.'),p1);
 assert.ok(p1.includes('정유하 ↔ 한서준'),p1);
 assert.ok(p1.includes('@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ'),p1);
 assert.ok(p1.includes('그날 메시지 2개')&&p1.includes('그날 첫 메시지로'),p1);
 // DM2: @yuha.zip ↔ @haeun.k · 김하은 · 그날 메시지 3개 · 날짜(11-26)
 const dm2=cs[5];
 assert.ok(dm2.includes(`data-all-dm="${dmIds[1]}"`));
 const p2=plain(dm2);
 assert.ok(p2.includes('#7 DM @yuha.zip ↔ @haeun.k 2030. 11. 26.'),p2);
 assert.ok(p2.includes('정유하 ↔ 김하은'),p2);
 assert.ok(p2.includes('@haeun.k: 오늘 유니폼 공개 봤어?? 미쳤다 진짜'),p2);
 assert.ok(p2.includes('그날 메시지 3개'),p2);
 // DM 배지는 다른 플랫폼 배지와 다른 색이다
 assert.notEqual(run('ALL_PF.dm.bg'),run('ALL_PF.ig.bg'));
 assert.notEqual(run('ALL_PF.dm.name'),run('ALL_PF.bank.name'));
 // 등록 번호(seq): 게시물 1 → DM 2 → 게시물 3 → 은행 4·5·6 → DM 7 → 게시물 8·9
 assert.deepEqual(J(run,'W().posts.map(p=>p.seq)'),[1,3,8,9]);
 assert.deepEqual(J(run,'W().bank.accounts.map(a=>a.seq)'),[4]);
 assert.deepEqual(J(run,'W().bank.txns.map(t=>t.seq)'),[5,6]);
 assert.deepEqual(J(run,'W().dms.map(t=>t.seq)'),[2,7]);
 assert.equal(run('W().seq'),9);
 // 예전 데이터·다른 저장 내용은 그대로다: DM 메시지 원문이 바뀌지 않는다
 assert.equal(run(`W().dms[0].msgs.length`),2);
 assert.equal(run(`W().dms[0].msgs[1].text`),'9회초에 바로 역전하네 미쳤다');
});

test('최근 등록순 N→1 토글은 DM 카드까지 포함해 차례만 거꾸로 뒤집고 등록 번호(#N)는 그대로 남는다',()=>{
 const {run}=fixture();
 seedMain(run);
 run("ui.allSort='desc'");
 const h=run('allView(W())');
 assert.deepEqual(nos(h),[9,8,7,6,5,3,2,1]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['igs','x','dm','bank','bank','cm','dm','ig']);
 assert.ok(plain(cards(h)[2]).includes('#7 DM @yuha.zip ↔ @haeun.k'));
 assert.ok(plain(cards(h)[6]).includes('#2 DM @yuha.zip ↔ @seojun'));
 run("ui.allSort='asc'");
 assert.deepEqual(nos(run('allView(W())')),[1,2,3,5,6,7,8,9]);
});

/* ---------- 2. DM 필터 칩 ---------- */

test('플랫폼 칩 맨 끝에 DM이 생기고, DM 칩은 DM 대화방 카드만 보여 준다',()=>{
 const {run}=fixture();
 seedMain(run);
 const all=run('allView(W())');
 assert.deepEqual([...all.matchAll(/data-chip="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(m=>[m[1],m[2]]),
  [['all','전체'],['ig','인스타'],['igs','인스스'],['cm','커뮤니티'],['eta','에타'],['x','X'],['yt','유튜브'],['ms','M스포츠'],['bank','은행'],['dm','DM']]);
 assert.ok(all.includes("ui.allPlat='dm';render()"));
 const pick=chip=>{run(`ui.allPlat=${JSON.stringify(chip)}`);return run('allView(W())')};
 const dm=pick('dm');
 assert.ok(dm.includes('총 9개'),'개수는 전체 기준 그대로');
 assert.deepEqual(kinds(dm).map(k=>k[0]),['dm','dm']);
 assert.deepEqual(kinds(dm).map(k=>k[1]),['dm','dm']);
 assert.deepEqual(nos(dm),[2,7]);
 assert.deepEqual(cards(dm).length,2);
 // DM 칩에서도 최근 등록순 토글이 먹는다
 run("ui.allSort='desc'");
 assert.deepEqual(nos(run('allView(W())')),[7,2]);
 run("ui.allSort='asc'");
 // 다른 칩에는 DM이 섞이지 않는다
 assert.deepEqual(kinds(pick('ig')).map(k=>k[0]),['ig']);
 assert.deepEqual(kinds(pick('cm')).map(k=>k[0]),['cm']);
 assert.deepEqual(kinds(pick('x')).map(k=>k[0]),['x']);
 assert.deepEqual(kinds(pick('igs')).map(k=>k[0]),['igs']);
 assert.deepEqual(kinds(pick('bank')).map(k=>k[1]),['bankacc','banktx','banktx']);
 assert.deepEqual(kinds(pick('eta')),[]);
 assert.ok(pick('eta').includes('이 플랫폼에 등록된 게시물이 없어요.'));
 run("ui.allPlat='all'");
});

/* ---------- 3. DM 카드 탭 → 그 대화방 ---------- */

test('DM 카드를 누르면 그 대화방(ui.tab=ig, ui.view={t:dm,id})이 바로 열리고, 없는 방이면 아무것도 바꾸지 않는다',()=>{
 const {run}=fixture();
 seedMain(run);
 const dmIds=J(run,'W().dms.map(t=>t.id)');
 const go=s=>JSON.parse(run(`(()=>{ui.tab='all';ui.view=null;ui.story=null;ui.edit=true;ui.arm='p1';${s};return JSON.stringify({tab:ui.tab,view:ui.view||null,story:ui.story||null,edit:ui.edit,arm:ui.arm})})()`));
 let r=go(`allOpen('dm','${dmIds[1]}')`);
 assert.equal(r.tab,'ig');
 assert.deepEqual(r.view,{t:'dm',id:dmIds[1]});
 assert.equal(r.story,null);
 assert.equal(r.edit,false);
 assert.equal(r.arm,'');
 // 한 번 더: 두 번째 방으로 가면 그 방이 열린다
 r=go(`allOpen('dm','${dmIds[0]}')`);
 assert.equal(r.tab,'ig');
 assert.deepEqual(r.view,{t:'dm',id:dmIds[0]});
 // 대화방 화면이 실제로 그 방의 참가자·메시지를 그린다
 const thread=run('igView(W())');
 assert.ok(thread.includes('@seojun'));
 assert.ok(thread.includes('9회초에 바로 역전하네 미쳤다'));
 assert.ok(thread.includes('viewState.back()'));
 // 없는 id는 아무것도 바꾸지 않는다
 r=go("allOpen('dm','nope')");
 assert.equal(r.tab,'all');
 assert.equal(r.view,null);
});

/* ---------- 4. viewState.back() → 모아보기로 돌아온다 (실제 view-state.js) ---------- */

function historyFixture(){
 const store=new Map(),listeners={},frames=new Map();let seqId=0;
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const app={innerHTML:'',children:[],classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[]};
 const win={scrollY:0,addEventListener:(t,fn)=>(listeners[t]??=[]).push(fn),scrollTo:({top})=>{win.scrollY=Math.max(0,top||0)}};
 const history={state:null,scrollRestoration:'auto',entries:[],index:-1,
  replaceState(s){this.state=s;if(this.index<0)this.index=0;this.entries[this.index]=s},
  pushState(s){this.state=s;this.entries.splice(++this.index);this.entries[this.index]=s},
  back(){if(this.index>0){this.state=this.entries[--this.index];for(const fn of listeners.popstate||[])fn({state:this.state})}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{constructor(fn){this.fn=fn}observe(){}disconnect(){}},
  window:win,localStorage,alert(){},navigator:{},history,
  setTimeout:()=>++seqId,clearTimeout(){},
  requestAnimationFrame:fn=>{frames.set(++seqId,fn);return seqId},cancelAnimationFrame:id=>frames.delete(id),
  document:{getElementById:id=>id==='app'?app:null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js','view-state.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
  {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
  {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
 ],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{},seen:{}}]};
window.mv=mv={writeState:async()=>{},writeImage:async()=>{},canRender:()=>true,bindPhotos(){},badge(){return ''}};
ui.tab='all';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.allSort='asc';ui.allPlat='all';`);
 return {run,app,history,win,listeners};
}

test('DM 카드로 들어간 대화방에서 viewState.back()을 부르면 모아보기 화면으로 그대로 돌아온다',()=>{
 const f=historyFixture();
 f.run(`reg(W(),[${JSON.stringify(BLOCKS.IG)},${JSON.stringify(BLOCKS.DM1)},${JSON.stringify(BLOCKS.X)}],postNow(W()),'v82');render()`);
 const id=f.run('W().dms[0].id');
 assert.ok(f.app.innerHTML.includes('모아보기'));
 assert.ok(f.app.innerHTML.includes(`data-all-dm="${id}"`));
 // DM 카드 탭
 f.run(`allOpen('dm','${id}')`);
 assert.equal(f.run('ui.tab'),'ig');
 assert.equal(f.run('ui.view.t'),'dm');
 assert.equal(f.run('ui.view.id'),id);
 assert.ok(f.app.innerHTML.includes('dm-chat'));
 assert.ok(f.app.innerHTML.includes('9회초에 바로 역전하네 미쳤다'));
 // 뒤로 가기 → 모아보기
 f.run('viewState.back()');
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.run('ui.view'),null);
 assert.ok(f.app.innerHTML.includes('모아보기'));
 assert.ok(f.app.innerHTML.includes(`data-all-dm="${id}"`));
 assert.ok(f.app.innerHTML.includes('all-card all-dm'));
});

/* ---------- 5. 같은 붙여넣기 안에서의 차례 · nextRegSeq · 새 대화 ---------- */

test('한 번에 붙여넣은 글 안에 게시물·DM·게시물이 섞여 있어도 등록한 차례대로 번호가 붙고, nextRegSeq는 DM 방 번호까지 넘어간다',()=>{
 const {run}=fixture();
 const batch=[BLOCKS.IG,BLOCKS.DM1,BLOCKS.X].join('\n\n---\n\n');
 const res=J(run,`(()=>{const r=reg(W(),splitBlocks(${JSON.stringify(batch)}),postNow(W()),'v82');return {errors:r.errors||[],ids:r.ids||[]}})()`);
 assert.deepEqual(res.errors,[]);
 let h=run('allView(W())');
 assert.deepEqual(nos(h),[1,2,3]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','dm','x']);
 assert.deepEqual(J(run,'W().posts.map(p=>p.seq)'),[1,3]);
 assert.deepEqual(J(run,'W().dms.map(t=>t.seq)'),[2]);
 assert.equal(run('W().seq'),3);
 // nextRegSeq는 게시물·은행·DM 방 가운데 가장 큰 번호 다음을 준다
 assert.equal(run(`(()=>{const w={posts:[{seq:5}],dms:[{seq:9}],bank:{accounts:[{seq:4}],txns:[{seq:6}]}};return nextRegSeq(w)})()`),10);
 assert.equal(run(`(()=>{const w={posts:[{seq:5}],dms:[{seq:9}],bank:{accounts:[{seq:4}],txns:[{seq:6}]}};nextRegSeq(w);return w.seq})()`),10);
 // 같은 두 사람에게 나중 날짜의 메시지를 더 붙여도 방 번호는 처음 번호 그대로이고, 모아보기에는 날짜마다 카드가 하나씩 생긴다
 add(run,`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-27 09:00\n\n@seojun: 아침부터 경기 영상 또 봄`);
 assert.deepEqual(J(run,'W().dms.map(t=>t.seq)'),[2]);
 assert.equal(run('W().dms[0].msgs.length'),3);
 h=run('allView(W())');
 assert.deepEqual(nos(h),[1,2,3,4]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','dm','dm','x']);
 assert.ok(plain(cards(h)[1]).includes('그날 메시지 2개'));
 assert.ok(plain(cards(h)[1]).includes('@yuha.zip: 오늘 경기 보는데'));
 assert.ok(plain(cards(h)[2]).includes('그날 메시지 1개'));
 assert.ok(plain(cards(h)[2]).includes('2030. 11. 27.'));
 assert.ok(plain(cards(h)[2]).includes('@seojun: 아침부터 경기 영상 또 봄'));
 // 화면에서 새 대화를 시작하면(dmOpenPair) 새 방도 등록 번호·createdAt을 받는다
 const before=run('W().seq');
 run("dmOpenPair('yuha.zip','new.face')");
 const th=J(run,'W().dms[W().dms.length-1]');
 assert.equal(th.seq,before+1);
 assert.equal(typeof th.createdAt,'number');
 assert.equal(run('W().seq'),before+1);
 h=run('allView(W())');
 assert.equal(kinds(h).pop()[0],'dm');
});

/* ---------- 6. 예전 DM 데이터(seq 없음)는 건드리지 않고 그대로 보여 준다 ---------- */

test('seq·upload 기록이 없는 예전 DM 방도 데이터를 바꾸지 않고 모아보기 뒤쪽에 카드로 보여 준다',()=>{
 const {run}=fixture();
 add(run,BLOCKS.IG);
 add(run,BLOCKS.DM1);
 run(`W().dms=[{id:'legacy',members:['yuha.zip','seojun'],msgs:[
  {id:'lm1',from:'yuha.zip',text:'[이미지 1: 카페 창가]',time:${Date.UTC(2030,10,1,3,0)}},
  {id:'lm2',from:'seojun',text:'여기 분위기 좋다',time:${Date.UTC(2030,10,1,3,5)}}
 ]}]`);
 const before=run("JSON.stringify(W().dms)");
 const h=run('allView(W())');
 assert.equal(run("JSON.stringify(W().dms)"),before,'모아보기를 그려도 예전 DM 데이터는 그대로');
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','dm']);
 const card=cards(h)[1];
 assert.ok(card.includes('data-all-dm="legacy"'));
 const p=plain(card);
 assert.ok(p.includes('@yuha.zip ↔ @seojun'));
 assert.ok(p.includes('@yuha.zip: 📷 카페 창가'),'그날 첫 메시지 미리보기');
 assert.ok(p.includes('그날 메시지 2개'));
 assert.ok(!p.includes('[이미지 1:'),'미리보기에는 [이미지] 태그 대신 사진 사본이 보인다');
 // seq를 새로 붙이지 않는다
 assert.equal(run("W().dms[0].seq"),undefined);
 assert.equal(run("W().dms[0].createdAt"),undefined);
 // 메시지가 없는 빈 방도 안전하게 그린다
 run("W().dms.push({id:'empty',members:['yuha.zip','haeun.k'],msgs:[]})");
 const h2=run('allView(W())');
 const empty=cards(h2).find(c=>c.includes('data-all-dm="empty"'));
 assert.ok(empty);
 assert.ok(plain(empty).includes('대화를 시작해 보세요'));
 assert.ok(plain(empty).includes('메시지 0개'));
});

/* ---------- 7. 버전 ---------- */

test('서비스워커 캐시는 myverse-cloud-shell-v84, 전체 양식은 v84 기준이다',()=>{
 const {run}=fixture();
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v84';"));
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v84 기준\)\]/);
});
