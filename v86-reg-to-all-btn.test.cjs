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
 const store=new Map(),elements={},tops=[],scrolls=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const win={};
 if(scrollTo)win.scrollTo=arg=>scrolls.push(arg);
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const vs={before:()=>[],after:()=>{},clearComposer(){},focusReply(){},back(){}};
 if(viewState==='real')vs.top=()=>tops.push(1);
 if(viewState==='broken')vs.top=undefined;
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:win,localStorage,alert(){},navigator:{},viewState:vs,document});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{},dms:[],seq:0}]};
mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
ui.tab='ad';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.regGo=false;ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';ui.allPlat='all';ui.allSort='date_asc';ui.ur=0;ui.uo='';`);
 return {run,app,elements,tops,scrolls,win};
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

test('버튼을 누르면(regGoAll) 모아보기 탭이 열리고 맨 위로 올라가며, v85 모아보기 아래 바(홈·등록)는 그대로다',()=>{
 const {run,app,tops}=fixture();
 prep(run,[POST]);
 run('doReg()');
 const before=tops.length;
 assert.equal(run('ui.tab'),'ad');
 run('regGoAll()');
 assert.equal(run('ui.tab'),'all','모아보기 탭으로 바뀐다');
 assert.equal(run('ui.view'),null);
 assert.equal(tops.length,before+1,'모아보기 맨 위로 스크롤한다');
 const h=app.innerHTML;
 assert.match(h,/<span class=g>모아보기<\/span>/);
 assert.ok(h.includes('class=all-count'));
 assert.ok(h.includes('총 1개'),'방금 등록한 글이 모아보기에 보인다');
 assert.ok(h.includes('첫 글'));
 // 모아보기 아래 바: 홈 + 등록(v85) 그대로
 const bar=h.slice(h.indexOf('<div class="homebar">'),h.indexOf('</div></nav>'));
 assert.ok(bar.includes('aria-label="홈으로"'));
 assert.ok(bar.includes('class="hbtn hbtn-reg"'));
 assert.ok(bar.includes('onclick="allRegOpen()"'));
});

test('viewState.top이 없으면 window.scrollTo로 모아보기 맨 위로 올라간다',()=>{
 const {run,tops,scrolls}=fixture({viewState:'broken'});
 prep(run,[POST]);
 run('doReg()');
 assert.equal(tops.length,0);
 const before=scrolls.length;
 run('regGoAll()');
 assert.equal(run('ui.tab'),'all');
 assert.equal(scrolls.length,before+1);
 assert.deepEqual(JSON.parse(JSON.stringify(scrolls[scrolls.length-1])),{top:0,left:0,behavior:'instant'});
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

test('서비스워커 캐시는 myverse-cloud-shell-v86, 전체 양식은 v86 기준이다',()=>{
 assert.ok(sw.includes("const cacheName='myverse-cloud-shell-v86';"));
 assert.match(sw,/const cacheName='myverse-cloud-shell-v\d+';/);
 const {run}=fixture();
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v86 기준\)\]/);
});
