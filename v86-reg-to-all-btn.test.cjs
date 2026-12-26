const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');

// MYVERSE v86 — 일괄 등록을 마치면 결과 배너 안에 '모아보기 보기' 바로가기 버튼을 띄운다.
// 버튼을 누르면 모아보기(ui.tab='all')가 맨 위에서 열린다. 등록된 것이 있을 때만(글·댓글 추가·구단·계정·은행·DM) 보인다.
const POST='@: **커뮤니티**\n\n**첫 글**\n\n작성자 | **아렌팬**\n\n본문입니다.';
const CLUBADD='@: 구단 추가\n별빛 세이버스 | STARLIGHT SABERS | ⚔️ | #5B6EE1';
const ACCADD='@: 계정 추가\nminchae.zip | 민채 | 🌙 | 팬 | 루나 래빗츠 | Y | N';
const BANK='@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 이설\n초기잔액: 1500000\n---\n2026-12-25 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼';
const DM='@: Instagram DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 안녕!\n@bob: 오늘 경기 봤어?';
const COMMENTADD='@: 댓글 추가 | 커뮤니티 | 첫 글\n**아렌팬** 댓글입니다';

function cssRule(selector){
 const i=css.indexOf('\n'+selector+'{');
 if(i<0)return '';
 const j=css.indexOf('}',i);
 return css.slice(i+1,j+1);
}

function fixture({viewState='real',scrollTo=true}={}){
 const store=new Map(),elements={},tops=[],scrolls=[],backs=[],afters=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const win={};
 if(scrollTo)win.scrollTo=arg=>scrolls.push(arg);
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const vs={before:()=>[],after:()=>{afters.push(1)},clearComposer(){},focusReply(){},back(){backs.push(1)}};
 if(viewState==='real')vs.top=()=>tops.push(1);
 if(viewState==='broken')vs.top=undefined;
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:win,localStorage,alert(){},navigator:{},viewState:vs,document,setTimeout:()=>0,clearTimeout(){}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],seen:{},last:{},dms:[],seq:0}]};
mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
ui.tab='ad';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.regGo=false;ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';ui.allPlat='all';ui.allSort='date_asc';ui.ur=0;ui.uo='';ui.fromAll=null;`);
 return {run,app,elements,tops,scrolls,backs,afters,win};
}

const prep=(run,blocks)=>run(`ui.tab='ad';ui.view=null;ui.pv={blocks:${JSON.stringify(blocks)}};ui.msg='';ui.regGo=false;render()`);
const btnOf=h=>{const m=/<button type=button class="reg-all-go"[^>]*>[\s\S]*?<\/button>/.exec(h);return m?m[0]:''};
const plainBtn=b=>b.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,'').trim();

test('등록 성공 직후: 결과 배너(.reg-done) 안에 결과 메시지와 함께 모아보기 보기 버튼(.reg-all-go)이 그려진다',()=>{
 const {run,app}=fixture();
 prep(run,[POST]);
 // 미리보기 단계에서는 결과 배너·버튼이 없다
 let h=app.innerHTML;
 assert.ok(h.includes('전체 등록'),'미리보기 화면');
 assert.equal(h.includes('class="reg-done"'),false);
 assert.equal(h.includes('reg-all-go'),false);

 run('doReg()');
 h=app.innerHTML;
 // 결과 메시지와 버튼이 같은 배너 안에 있다
 assert.ok(h.includes('<div class="reg-done" role=status>'),'결과 배너');
 const banner=/<div class="reg-done" role=status>[\s\S]*?<\/div><\/div>/.exec(h)[0];
 assert.ok(banner.includes('<div class="reg-done-msg">등록 1개'),'배너 안에 등록 결과 메시지');
 assert.ok(banner.includes('미인식 0개 제외'));
 const btn=btnOf(banner);
 assert.ok(btn,'배너 안에 모아보기 바로가기 버튼');
 assert.ok(btn.includes('onclick="regGoAll()"'));
 assert.equal(plainBtn(btn),'모아보기 보기');
 // 분석 버튼 줄 바로 아래에 배너가 붙는다
 assert.ok(h.includes('<button class=p onclick="mkPv()">분석</button></div><div class="reg-done" role=status>'));
 // 버튼으로 켜진 상태(ui.regGo)가 된다
 assert.equal(run('ui.regGo'),true);
 assert.equal(run('ui.msg').includes('등록 1개'),true);
});

test('v86 CSS: 결과 배너는 등록 결과를 감싸고, 버튼은 강조색 알약(최소 40px) 모양이다',()=>{
 const done=cssRule('.reg-done');
 assert.ok(done,'.reg-done 규칙이 있다');
 assert.match(done,/display:flex/);
 assert.match(done,/align-items:center/);
 assert.match(done,/flex-wrap:wrap/);
 assert.match(done,/border-radius:12px/);
 assert.match(done,/background:color-mix\(in srgb,var\(--ac\) 7%,var\(--bg\)\)/);
 const msg=cssRule('.reg-done .reg-done-msg');
 assert.match(msg,/flex:1 1 150px/);
 assert.match(msg,/min-width:0/);
 const btn=cssRule('.reg-done button.reg-all-go');
 assert.ok(btn,'.reg-all-go 규칙이 있다');
 assert.match(btn,/background:var\(--ac\)/);
 assert.match(btn,/color:#fff/);
 assert.match(btn,/border-radius:999px/);
 assert.match(btn,/min-height:40px/);
 assert.match(btn,/white-space:nowrap/);
 assert.match(btn,/font-weight:700/);
});

test('v87: 모아보기 보기(regGoAll)는 모아보기 탭으로 돌아가되 맨 위로 강제 스크롤하지 않는다 — viewState.top·scrollTopAfterReg를 부르지 않는다',()=>{
 const {run,app,tops,scrolls,afters}=fixture();
 prep(run,[POST]);
 run('doReg()');
 assert.equal(tops.length,1,'등록 결과가 있는 관리 화면은 맨 위로 간다(v86 그대로)');
 const before=tops.length,scrollBefore=scrolls.length,afterBefore=afters.length;
 assert.equal(run('ui.tab'),'ad');
 run('regGoAll()');
 assert.equal(run('ui.tab'),'all','모아보기 탭으로 바뀐다');
 assert.equal(run('ui.view'),null);
 assert.equal(tops.length,before,'viewState.top을 부르지 않는다 — 저장해 둔 모아보기 위치를 0으로 덮어쓰지 않는다');
 assert.equal(scrolls.length,scrollBefore,'window.scrollTo로 맨 위로 튀지 않는다');
 assert.ok(afters.length>afterBefore,'render()가 viewState.after를 거쳐 저장해 둔 모아보기 위치를 복원하게 한다');
 const h=app.innerHTML;
 assert.match(h,/<span class=g>모아보기<\/span>/);
 assert.ok(h.includes('class=all-count'));
 assert.ok(h.includes('총 1개'),'방금 등록한 글이 모아보기에 보인다');
 assert.ok(h.includes('첫 글'));
 // 모아보기 아래 바: 홈 + 등록(v85) 그대로, 돌아가기 버튼은 없다
 const bar=h.slice(h.indexOf('<div class="homebar">'),h.indexOf('</div></nav>'));
 assert.ok(bar.includes('aria-label="홈으로"'));
 assert.ok(bar.includes('class="hbtn hbtn-reg"'));
 assert.ok(bar.includes('onclick="allRegOpen()"'));
 assert.equal(bar.includes('hbtn-allback'),false,'모아보기에서는 돌아가기 버튼이 없다');
});

test('v87: viewState.top이 없어도(깨진 viewState) regGoAll은 window.scrollTo로 맨 위로 올리지 않는다',()=>{
 const {run,tops,scrolls}=fixture({viewState:'broken'});
 prep(run,[POST]);
 run('doReg()');
 assert.equal(tops.length,0);
 const before=scrolls.length;
 run('regGoAll()');
 assert.equal(run('ui.tab'),'all');
 assert.equal(scrolls.length,before,'맨 위로 스크롤하지 않는다');
});

test('v87 소스: regGoAll은 scrollTopAfterReg·viewState.top을 부르지 않고, allRegOpen·doReg는 그대로 관리 화면 맨 위로 간다',()=>{
 const fnLine=n=>(new RegExp(`function ${n}\\(\\)\\{[^\\n]*`).exec(code)||[''])[0];
 const go=fnLine('regGoAll');
 assert.ok(go,'regGoAll 함수가 있다');
 assert.equal(/scrollTopAfterReg|viewState\.top/.test(go),false,'regGoAll은 맨 위로 강제하지 않는다: '+go);
 assert.ok(go.includes("homeOpen('all')"),'regGoAll은 homeOpen(all)로 돌아간다');
 assert.ok(fnLine('allRegOpen').includes('scrollTopAfterReg()'),'관리 화면 등록 바로가기(v85)는 그대로 맨 위로');
 const doReg=code.slice(code.indexOf('function doReg()'),code.indexOf('function scrollTopAfterReg'));
 assert.ok(doReg.includes('render();scrollTopAfterReg()'),'doReg 결과는 관리 화면 맨 위에');
});

test('성공한 doReg는 글·댓글 추가·구단 추가·계정 추가·은행·DM 모두에서 모아보기 버튼을 띄운다',()=>{
 const cases=[
  {name:'글',blocks:[POST],msg:'등록 1개'},
  {name:'구단 추가',blocks:[CLUBADD],msg:'구단 1개'},
  {name:'계정 추가',blocks:[ACCADD],msg:'계정 1개'},
  {name:'은행',blocks:[BANK],msg:'등록 1개'},
  {name:'DM',blocks:[DM],msg:'등록 1개'}
 ];
 for(const c of cases){
  const {run,app}=fixture();
  prep(run,c.blocks);
  run('doReg()');
  const h=app.innerHTML;
  assert.ok(h.includes('class="reg-done"'),c.name+' 결과 배너');
  assert.ok(h.includes('class="reg-all-go"'),c.name+' 모아보기 버튼');
  assert.equal(run('ui.regGo'),true,c.name+' ui.regGo');
  assert.ok(run('ui.msg').includes(c.msg),c.name+' 결과 메시지: '+run('ui.msg'));
  assert.equal(btnOf(h)&&plainBtn(btnOf(h)),'모아보기 보기');
 }
 // 댓글 추가: 먼저 글을 올린 뒤 같은 세계관에 댓글만 추가한다
 const f=fixture();
 prep(f.run,[POST]);
 f.run('doReg()');
 assert.ok(f.app.innerHTML.includes('class="reg-all-go"'));
 prep(f.run,[COMMENTADD]);
 f.run('doReg()');
 const h=f.app.innerHTML;
 assert.ok(f.run('ui.msg').includes('기존 글에 댓글 1개 추가'),'댓글 추가 결과: '+f.run('ui.msg'));
 assert.equal(f.run('ui.regGo'),true);
 assert.ok(h.includes('class="reg-done"'));
 assert.ok(h.includes('class="reg-all-go"'));
 assert.ok(h.includes('regGoAll()'));
});

test('등록된 것이 없으면(전부 중복·미인식) 버튼을 띄우지 않고, 새 분석(mkPv)에서는 배너·버튼이 사라진다',()=>{
 const {run,app,elements}=fixture();
 prep(run,[POST]);
 run('doReg()');
 assert.ok(app.innerHTML.includes('class="reg-all-go"'));
 // 같은 글을 다시 등록하면 중복 건너뜀만 0개라 버튼이 없다
 prep(run,[POST]);
 run('doReg()');
 let h=app.innerHTML;
 assert.ok(run('ui.msg').includes('등록 0개'));
 assert.ok(run('ui.msg').includes('중복 건너뜀 1개'));
 assert.equal(run('ui.regGo'),false);
 assert.ok(h.includes('class="reg-done"'),'결과 메시지는 그대로 보인다');
 assert.equal(h.includes('class="reg-all-go"'),false,'버튼은 없다');
 // 미인식 블록만 있으면 결과 메시지는 뜨되 버튼이 없다
 prep(run,['그냥 아무 말']);
 run('doReg()');
 assert.equal(run('ui.regGo'),false);
 assert.equal(app.innerHTML.includes('class="reg-all-go"'),false);
 // 성공 뒤 새 텍스트를 분석(mkPv)하면 배너·버튼이 사라진다
 prep(run,[POST.replace('첫 글','둘째 글')]);
 run('doReg()');
 assert.equal(run('ui.regGo'),true);
 assert.ok(app.innerHTML.includes('class="reg-all-go"'));
 elements.ut={value:POST.replace('첫 글','셋째 글')};elements.uf={files:[]};
 run('mkPv()');
 h=app.innerHTML;
 assert.equal(run('ui.msg'),'');
 assert.equal(run('ui.regGo'),false);
 assert.equal(h.includes('class="reg-done"'),false);
 assert.equal(h.includes('reg-all-go'),false);
 assert.ok(h.includes('전체 등록'),'새 미리보기 화면');
});

test('서비스워커 캐시는 myverse-cloud-shell-v88, 전체 양식은 v88 기준이다',()=>{
 assert.ok(sw.includes("const cacheName='myverse-cloud-shell-v88';"));
 assert.match(sw,/const cacheName='myverse-cloud-shell-v\d+';/);
 const {run}=fixture();
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v88 기준\)\]/);
});

/* ---------- v87: 모아보기에서 연 화면의 '← 모아보기' 한 번에 돌아가기 버튼 ---------- */
const ALL_BLOCKS={
 IG:`@: Instagram | yuha.zip\n**작성일** 2030-11-23 10:00\n**좋아요** 128\n\n오늘 유니폼 공개했어요 🤍\n\n[이미지 1: 유니폼을 든 유하]`,
 DM:`@: Instagram DM | @yuha.zip, @seojun\n**작성일** 2030-11-25 18:00\n\n@yuha.zip: 오늘 경기 보는데 심장 터질 것 같아 ㅠㅠ\n@seojun: 9회초에 바로 역전하네 미쳤다`,
 CM:`@: **커뮤니티**\n**작성일** 2030-11-10 09:00\n\n**[루나 래빗츠] 유하님 유니폼 미쳤다**\n\n작성자 | **루나팬**\n\n이게 실화냐 진짜 예쁘다\n\n**조회수** 1240\n**추천수** 48\n\n**댓글**\n**레빗팬** 인정합니다`,
 BANK:`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 정유하\n초기잔액: 1500000\n---\n2030-11-21 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼`,
 X:`@: X | seojun\n**작성일** 2030-11-20 21:30\n**좋아요** 320\n**리트윗** 45\n**조회수** 12000\n\n오늘 경기 끝! 다들 수고했어요`,
 IGS:`@: Instagram Story | yuha.zip\n**작성일** 2030-11-01 02:30\n[질문: 유하님 유니폼 너무 예뻐요 ㅠㅠ]\n\n고마워요 🤍 좋은 꿈 꾸세요`,
 ETA:`@: 에타 | 자유게시판\n**작성일** 2030-11-05 12:00\n\n**중간고사 기간 도서관 자리**\n\n작성자 | **익명** [인물: writer]\n\n오늘도 만석이다.\n[이미지 1: 열람실]\n\n**공감** 12 | **스크랩** 3\n\n**댓글**\n**익명** 이건 좀 심하네`,
 YT:`@: YouTube | 브루인스 TV\n**작성일** 2030-11-02 18:00\n**제목** 하이라이트 영상\n**조회수** 52000\n**좋아요** 3400\n[썸네일: 경기 하이라이트]\n**설명**\n오늘 경기 하이라이트입니다.\n\n**댓글**\n**시청자** 좋네요`,
 YTC:`@: YouTube Community | 브루인스 TV\n**작성일** 2030-11-03 11:00\n**좋아요** 1200\n다음 주 응원 일정 공지!\n\n**댓글**\n**시청자** 기대돼요`,
 MS:`@: **M SPORTS | 스포츠서울 | 김기자**\n**기사 ID** luna-uniform\n**제목** 루나 래빗츠 새 유니폼 공개\n**입력** 2030-11-22 09:00\n**조회수** 8600\n**댓글 허용** ON\n**본문**\n루나 래빗츠가 새 유니폼을 공개했다.\n\n**댓글**\n**팬** 예쁘다`
};
function seedAll(run){for(const src of Object.values(ALL_BLOCKS))run(`reg(W(),[${JSON.stringify(src)}],postNow(W()),'v87')`);}
const barOf=h=>h.slice(h.indexOf('<div class="homebar">'),h.indexOf('</div></nav>'));
const allbackBtnOf=h=>{const m=/<button class="hbtn hbtn-allback"[^>]*>[\s\S]*?<\/button>/.exec(h);return m?m[0]:''};

test('v87: 모아보기에서 연 모든 화면(인스타·X·커뮤·에타·유튜브·유튜브커뮤·M스포츠·은행·DM)에는 아래 바 홈 왼쪽에 ← 모아보기 버튼이 뜨고, 누르면 viewState.back()을 부른다',()=>{
 const {run,app,backs}=fixture();
 seedAll(run);
 run("ui.tab='all';ui.view=null;render()");
 assert.equal(barOf(app.innerHTML).includes('hbtn-allback'),false,'모아보기에서는 돌아가기 버튼이 없다');
 assert.equal(run('allBackOn()'),false);
 const cases=[
  ['인스타 글','post',"W().posts.find(p=>p.platform==='ig'&&!p.mumu).id",'ig','igpost',false],
  ['X 글','post',"W().posts.find(p=>p.platform==='x').id",'x','post',false],
  ['커뮤니티 글','post',"W().posts.find(p=>p.platform==='cm').id",'cm','',false],
  ['에타 글','post',"W().posts.find(p=>p.platform==='eta').id",'eta','',false],
  ['유튜브 영상','post',"W().posts.find(p=>p.platform==='yt').id",'yt','vid',false],
  ['유튜브 커뮤니티','post',"W().posts.find(p=>p.platform==='ytc').id",'yt','ytc',false],
  ['M스포츠 기사','post',"W().posts.find(p=>p.platform==='ms').id",'ms','ms',false],
  ['은행 통장','bank',"bankAccs(W())[0].id",'bank','bankacc',false],
  ['DM 대화방','dm',"W().dms[0].id",'ig','dm',true]
 ];
 for(const [name,kind,pick,tab,vt,dmThread] of cases){
  run("ui.tab='all';ui.view=null;ui.fromAll=null;render()");
  const id=run(pick);
  assert.ok(id!==undefined&&id!==null,name+' 대상 id');
  run(`allOpen(${JSON.stringify(kind)},'${id}')`);
  assert.equal(run('ui.tab'),tab,name+' 탭');
  assert.equal(run('ui.view&&(ui.view.t||"")'),vt,name+' 뷰');
  assert.equal(run('allBackOn()'),true,name+' allBackOn');
  if(dmThread){
   // DM 대화방은 아래 바가 숨으므로 입력줄 바로 위에 같은 알약을 띄운다
   const pill=/<button type=button class="dm-allback"[^>]*>[\s\S]*?<\/button>/.exec(app.innerHTML);
   assert.ok(pill,name+' DM 돌아가기 알약');
   assert.ok(pill[0].includes('onclick="allBack()"'));
   assert.ok(pill[0].includes('aria-label="모아보기로 돌아가기"'));
   assert.ok(pill[0].includes('<span>모아보기</span>'));
   // DM 대화방에서는 아래 바가 그대로 숨는다(CSS) — 그래서 입력줄 위 알약이 돌아가기 버튼이다
   assert.equal(app.classList.contains('dm-thread'),true);
   assert.ok(css.includes('#app.dm-thread nav{display:none}'),'DM 대화방 아래 바는 그대로 숨는다');
  }else{
   const bar=barOf(app.innerHTML),btn=allbackBtnOf(app.innerHTML);
   assert.ok(btn,name+' 아래 바 ← 모아보기 버튼');
   assert.ok(btn.includes('type=button'));
   assert.ok(btn.includes('aria-label="모아보기로 돌아가기"'));
   assert.ok(btn.includes('onclick="allBack()"'));
   assert.equal(btn.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,'').trim(),'모아보기');
   assert.ok(btn.includes('<svg'),'뒤로 화살표 아이콘');
   // 홈 왼쪽(바로 앞)에 붙고, 홈 버튼은 그대로 있다
   const backAt=bar.indexOf('<button class="hbtn hbtn-allback"'),homeAt=bar.indexOf('<button class="hbtn" type=button aria-label="홈으로"');
   assert.ok(backAt>=0&&homeAt>backAt,'← 모아보기 버튼이 홈 왼쪽에 있다');
   assert.equal(bar.slice(backAt,homeAt).match(/<button/g).length,1,'홈 바로 옆(사이에 다른 버튼 없음)');
   assert.equal(bar.includes('hbtn-reg'),false,'다른 앱 아래 바에 등록 버튼은 없다');
  }
  const before=backs.length;
  run('allBack()');
  assert.equal(backs.length,before+1,name+' 누르면 viewState.back()');
 }
});

test('v87: 모아보기에서 열지 않았거나 다른 화면으로 더 들어가면 버튼이 사라지고, 돌아오면 다시 보인다',()=>{
 const {run,app}=fixture();
 seedAll(run);
 const ig=run("W().posts.find(p=>p.platform==='ig'&&!p.mumu).id");
 // 모아보기를 거치지 않은 보통 진입: 홈 → 인스타 → 글
 run("homeOpen('ig')");
 assert.equal(run('ui.fromAll'),null);
 run(`ui.view={t:'igpost',id:'${ig}'};render()`);
 assert.equal(run('allBackOn()'),false);
 assert.equal(barOf(app.innerHTML).includes('hbtn-allback'),false,'모아보기에서 온 게 아니면 버튼이 없다');
 assert.ok(barOf(app.innerHTML).includes('aria-label="홈으로"'));
 // 모아보기에서 연 글: 버튼이 있고
 run("ui.tab='all';ui.view=null;render()");
 run(`allOpen('post','${ig}')`);
 assert.equal(run('allBackOn()'),true);
 assert.ok(allbackBtnOf(app.innerHTML));
 // 글 안에서 프로필로 더 들어가면(경로가 달라지면) 자동으로 숨는다
 run("ui.view={t:'prof',id:'yuha.zip',pl:'ig'};render()");
 assert.equal(run('allBackOn()'),false);
 assert.equal(barOf(app.innerHTML).includes('hbtn-allback'),false);
 // 그 글 화면으로 다시 돌아오면 버튼이 다시 보인다
 run(`ui.view={t:'igpost',id:'${ig}'};render()`);
 assert.equal(run('allBackOn()'),true);
 assert.ok(allbackBtnOf(app.innerHTML));
 // 홈으로 가면 지워지고, 다시 들어가도 없다
 run('goHome()');
 assert.equal(run('ui.fromAll'),null);
 assert.equal(app.innerHTML.includes('hbtn-allback'),false);
 run(`ui.tab='ig';ui.view={t:'igpost',id:'${ig}'};render()`);
 assert.equal(run('allBackOn()'),false);
 assert.equal(barOf(app.innerHTML).includes('hbtn-allback'),false);
 // 관리 화면(등록 버튼·홈 → 관리)에도 돌아가기 버튼은 없다
 run("ui.tab='all';ui.view=null;render()");
 run('allRegOpen()');
 assert.equal(run('ui.tab'),'ad');
 assert.equal(run('allBackOn()'),false);
 assert.equal(barOf(app.innerHTML).includes('hbtn-allback'),false);
});

test('v87 CSS: ← 모아보기 아래 바 버튼(.hbtn-allback)은 강조색 알약이고, DM 알약(.dm-allback)은 입력줄 위에 떠 있는 썸버튼이다',()=>{
 const b=cssRule('nav .homebar button.hbtn.hbtn-allback');
 assert.ok(b,'.hbtn-allback 규칙이 있다');
 assert.match(b,/color:var\(--ac\)/);
 assert.match(b,/background:color-mix\(in srgb,var\(--ac\) 13%,var\(--bg\)\)/);
 assert.match(b,/padding:8px 16px/);
 // 기본 .hbtn은 알약(999px)·최소 38px 손가락 크기
 const base=cssRule('nav .homebar button.hbtn');
 assert.match(base,/border-radius:999px/);
 assert.match(base,/min-height:38px/);
 const dm=cssRule('.dm-allback');
 assert.ok(dm,'.dm-allback 규칙이 있다');
 assert.match(dm,/position:fixed/);
 assert.match(dm,/bottom:calc\(68px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(dm,/border-radius:999px/);
 assert.match(dm,/min-height:38px/);
 assert.match(dm,/color:var\(--ac\)/);
});

/* ---------- v87: 진짜 view-state.js로 스크롤 위치 복원 확인 ---------- */
function scrollFixture(){
 const store=new Map(),elements={},listeners={},raf=[];
 let rafId=0;
 const app={innerHTML:'',children:[],classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}},querySelector:()=>null,querySelectorAll:()=>[]};
 const win={scrollY:0,addEventListener:(t,fn)=>{(listeners[t]??=[]).push(fn)},scrollTo(arg){const top=typeof arg==='object'?arg.top:arg;win.scrollY=Math.max(0,Number(top)||0)}};
 const history={state:null,scrollRestoration:'auto',entries:[],index:-1,
  replaceState(state){this.state=state;if(this.index<0)this.index=0;this.entries[this.index]=state},
  pushState(state){this.state=state;this.entries.splice(++this.index);this.entries[this.index]=state},
  back(){if(this.index>0){this.state=this.entries[--this.index];for(const fn of listeners.popstate||[])fn({state:this.state})}}
 };
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,window:win,history,localStorage,alert(){},navigator:{},document,
  ResizeObserver:class{observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{raf.push(fn);return ++rafId},cancelAnimationFrame(){},
  setTimeout:()=>0,clearTimeout(){}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8'),context);
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],seen:{},last:{},dms:[],seq:0}]};
mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
`);
 return {run,app,win,history};
}

// v88: 이 픽스처의 setTimeout은 실행되지 않으므로 60ms 예약(allJumpToFocus) 전 상태를 본다 —
// regGoAll 직후에는 viewState.after가 저장해 둔 모아보기 위치가 먼저 복원되고(850), 60ms 뒤 v88 점프가
// 방금 등록한 카드로 옮긴다(v88-reg-jump-card.test.cjs의 진짜 viewState 통합 테스트에서 확인).
test('v87/v88: 모아보기 보기 직후에는 저장해 둔 모아보기 위치가 먼저 복원되고, 60ms 예약 전에는 맨 위로 튀지 않는다 (진짜 viewState)',()=>{
 const f=scrollFixture();
 f.run("ui.tab='all';ui.view=null;render()");
 f.win.scrollY=850;
 f.run('allRegOpen()');
 assert.equal(f.run('ui.tab'),'ad');
 assert.equal(f.win.scrollY,0,'관리 화면은 맨 위에서 시작(v85)');
 f.run(`ui.pv={blocks:[${JSON.stringify(POST)}]};ui.msg='';ui.regGo=false;render()`);
 f.run('doReg()');
 assert.equal(f.win.scrollY,0,'등록 결과는 관리 화면 맨 위(v86)');
 assert.equal(f.run('ui.regGo'),true);
 f.run('regGoAll()');
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.run('ui.view'),null);
 assert.equal(f.run('ui.allJumpPending'),true,'v88: 60ms 뒤 새 카드로 옮기는 예약이 걸린다');
 assert.equal(f.win.scrollY,850,'예약 전에는 등록하러 떠나기 전 읽던 모아보기 위치로 복원된다 — 맨 위가 아니다');
 assert.ok(f.app.innerHTML.includes('첫 글'),'방금 등록한 글이 모아보기에 보인다');
 assert.equal(f.app.innerHTML.includes('hbtn-allback'),false);
 // 한 번 더 그려도(이미지 로딩 보정 등) 그 위치를 지킨다
 f.run('render()');
 assert.equal(f.win.scrollY,850);
});

test('v87: 모아보기 아래 바 홈 → 홈 화면의 모아보기로 다시 들어가도 위치가 유지된다',()=>{
 const f=scrollFixture();
 f.run("ui.tab='all';ui.view=null;render()");
 f.win.scrollY=640;
 f.run('goHome()');
 assert.equal(f.run('ui.tab'),'home');
 assert.equal(f.win.scrollY,0);
 f.run("homeOpen('all')");
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.win.scrollY,640,'홈을 거쳐 돌아와도 모아보기 위치 유지');
});

test('v87: 모아보기에서 연 글의 ← 모아보기(allBack → viewState.back)를 누르면 저장된 위치 그대로 돌아오고 버튼이 사라진다',()=>{
 const f=scrollFixture();
 seedAll(f.run);
 f.run("ui.tab='all';ui.view=null;render()");
 f.win.scrollY=920;
 const ig=f.run("W().posts.find(p=>p.platform==='ig'&&!p.mumu).id");
 assert.equal(f.run('allBackOn()'),false);
 f.run(`allOpen('post','${ig}')`);
 assert.equal(f.run('ui.tab'),'ig');
 assert.equal(f.run('ui.view.t'),'igpost');
 assert.equal(f.run('allBackOn()'),true);
 assert.ok(f.app.innerHTML.includes('hbtn-allback'));
 assert.equal(f.win.scrollY,0,'새 화면은 맨 위에서 시작');
 f.run('allBack()');
 assert.equal(f.run('ui.tab'),'all');
 assert.equal(f.run('ui.view'),null);
 assert.equal(f.win.scrollY,920,'저장된 모아보기 위치 복원');
 assert.equal(f.run('allBackOn()'),false,'돌아오면 버튼이 사라진다');
 assert.equal(f.app.innerHTML.includes('hbtn-allback'),false);
});

test('v87: 모아보기에서 연 글 안에서 프로필로 더 들어가면 버튼이 숨고, 뒤로 돌아오면 다시 보인다 (history 항목의 fromAll)',()=>{
 const f=scrollFixture();
 seedAll(f.run);
 f.run("ui.tab='all';ui.view=null;render()");
 f.win.scrollY=700;
 const ig=f.run("W().posts.find(p=>p.platform==='ig'&&!p.mumu).id");
 f.run(`allOpen('post','${ig}')`);
 assert.equal(f.run('allBackOn()'),true);
 f.run("ui.view={t:'prof',id:'yuha.zip',pl:'ig'};render()");
 assert.equal(f.run('allBackOn()'),false);
 assert.equal(f.app.innerHTML.includes('hbtn-allback'),false);
 f.run('allBack()');
 assert.equal(f.run('ui.view.t'),'igpost');
 assert.equal(f.run('allBackOn()'),true,'글 화면으로 돌아오면 버튼이 다시 보인다');
 assert.ok(f.app.innerHTML.includes('hbtn-allback'));
});
