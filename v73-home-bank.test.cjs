const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const js=v=>JSON.stringify(v);
const D=(y,m,d,h=0,mi=0)=>new Date(y,m-1,d,h,mi).getTime();

// MYVERSE v73 — 폰 홈화면(home) + 가상 은행 앱(bank)
// 기본 진입이 홈 화면이고, 각 앱 안에서는 미니멀 홈 바로 돌아간다.
// 은행 데이터는 w.bank={accounts,txns}에 선택적으로 저장돼 예전 세계관(w.bank 없음)과 100% 호환된다.
function fixture(){
 const store=new Map(),elements={},alerts=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage,alert:m=>alerts.push(m),navigator:{},document,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){},before:()=>[],after(){}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];S={cur:'w',worlds:[{id:'w',name:'루나 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}]};
 mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
 save=async()=>{};ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.hws=false;ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';`);
 const field=(id,value)=>{elements[id]={id,value:String(value),checked:false,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements,alerts,context,app};
}
const P=(run,block)=>JSON.parse(run(`JSON.stringify(parse(${js(block)}))`));

const BLOCK=`@: 은행
통장: 생활비 통장 (루나뱅크 | 1002-123-456789)
예금주: 이설
초기잔액: 1500000
---
2026-12-25 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼
2026-12-25 09:00 | +2,400,000 | 구단 급여 | 12월 월급`;

function seedBank(run){
 run(`W().bank={accounts:[
  {id:'a1',name:'생활비 통장',owner:'이설',bank:'루나뱅크',number:'1002-123-456789',baseBalance:1500000,color:'#3182f6'},
  {id:'a2',name:'적금 통장',owner:'이설',bank:'루나뱅크',number:'1002-555-123456',baseBalance:300000,color:'#00b887'}
 ],txns:[
  {id:'t1',accountId:'a1',amount:2400000,title:'구단 급여',memo:'12월 월급',cat:'급여',time:${D(2026,12,25,9,0)}},
  {id:'t2',accountId:'a1',amount:-6500,title:'스타벅스',memo:'아아, 딸기라떼',cat:'카페',time:${D(2026,12,25,14,20)}},
  {id:'t3',accountId:'a2',amount:100000,title:'이체',memo:'',cat:'이체',time:${D(2026,12,24,10,0)}},
  {id:'t4',accountId:'a1',amount:-4500,title:'편의점',memo:'',cat:'',time:${D(2026,12,24,21,10)}}
 ]}`);
}

/* ---------- 1. 기본 진입 탭 · 홈 화면 ---------- */
test('기본 탭은 home이고, 진입하면 10개 SVG 앱 아이콘·위젯·독·홈 바가 있는 폰 홈화면이 그려진다',()=>{
 const {run,app}=fixture();
 assert.equal(run('ui.tab'),'home');
 run('render()');
 const h=app.innerHTML;
 assert.match(h,/<main class="hm">/);
 assert.ok(app.classList.contains('hm-on'));
 // 10개 앱 아이콘(모아보기·인스타·X·커뮤니티·에타·유튜브·M스포츠·이야기·은행·관리) — v80에서 모아보기 추가
 for(const k of ['all','ig','x','cm','eta','yt','ms','story','bank','ad'])assert.ok(h.includes(`class="hm-app" type=button data-app="${k}"`),k);
 assert.equal((h.match(/class="hm-app"/g)||[]).length,10);
 const apps=h.match(/<button class="hm-app"[\s\S]*?<\/button>/g)||[];
 assert.equal(apps.length,10);
 for(const b of apps)assert.ok(b.includes('<svg'),'앱 아이콘은 인라인 SVG');
 for(const label of ['모아보기','인스타','X','커뮤니티','에타','유튜브','M스포츠','이야기','은행','관리'])assert.ok(h.includes(`<span class="hm-lb">${label}</span>`),label);
 // v74: 하단 독 5개(인스타·커뮤니티·X·은행·관리) — 사용자가 정한 순서 그대로
 assert.ok(h.includes('<nav><div class="hdock">'));
 const dock=h.match(/<div class="hdock">([\s\S]*?)<\/div><\/nav>/);
 assert.ok(dock);
 assert.equal((dock[1].match(/class="hd-btn"/g)||[]).length,5);
 assert.deepEqual([...dock[1].matchAll(/class="hd-btn" type=button data-app="([^"]+)"/g)].map(m=>m[1]),['ig','cm','x','bank','ad']);
 for(const label of ['인스타','커뮤니티','X','은행','관리'])assert.ok(dock[1].includes(`aria-label="${label}"`),label);
 // 홈에서는 +·연필 FAB와 예전 8탭 바를 그리지 않는다
 assert.equal(h.includes('class="fab'),false);
 assert.equal(h.includes('<span>커뮤니티</span>'),false);
 // 위젯: MYVERSE·세계관 이름·오늘 날짜·게시물 수
 assert.ok(h.includes('MYVERSE'));
 assert.ok(h.includes('루나 세계관'));
 assert.match(h,/\d{4}년 \d{1,2}월 \d{1,2}일 [일월화수목금토]요일/);
 assert.ok(h.includes('<b>0</b><span>게시물</span>'));
 assert.ok(h.includes('세계관 전환'));
});

test('홈 위젯: 게시물 수·은행 잔액·에타 안 읽음 N 배지를 보여 주고, 읽으면 배지가 사라진다',()=>{
 const {run}=fixture();
 seedBank(run);
 run(`W().posts=[
  {id:'p1',platform:'ig',author:'a',body:'x',time:1,comments:[]},
  {id:'e1',platform:'eta',author:'익명',title:'안 읽은 글',body:'x',time:2,unread:true,comments:[]},
  {id:'e2',platform:'eta',author:'익명',title:'안 읽은 댓글',body:'x',time:3,comments:[{a:'익명',t:'댓글',re:-1,unread:true}]},
  {id:'e3',platform:'eta',author:'익명',title:'읽은 글',body:'x',time:4,comments:[]}
 ]`);
 assert.equal(run('etaUnreadCount(W())'),2);
 const home=run('homeView(W())');
 assert.ok(home.includes('<b>4</b><span>게시물</span>'));
 assert.ok(home.includes('<b>4,289,000원</b>'));
 // 에타 앱 아이콘과 독 아이콘 모두에 unread 2 배지
 const etaBtn=home.match(/<button class="hm-app" type=button data-app="eta"[\s\S]*?<\/button>/)[0];
 assert.ok(etaBtn.includes('class="hm-badge"'));
 assert.ok(etaBtn.includes('aria-label="안 읽은 에타 2개"'));
 assert.ok(etaBtn.includes('>2</span>'));
 const dockAll=run('homeDockHtml(W())');
 const dock=dockAll.match(/<div class="hdock">([\s\S]*?)<\/div><\/nav>/);
 assert.ok(dock);
 assert.equal((dock[1].match(/class="hd-btn"/g)||[]).length,5);
 assert.deepEqual([...dock[1].matchAll(/class="hd-btn" type=button data-app="([^"]+)"/g)].map(m=>m[1]),['ig','cm','x','bank','ad']);
 // v74: 에타는 독에서 빠졌으므로 독에는 배지가 없다(에타 그리드 아이콘에만 배지)
 assert.equal(dockAll.includes('hm-badge'),false);
 assert.ok(home.includes('<b class="hmw-red">2</b><span>에타 안 읽음</span>'));
 // 다 읽으면 배지·안 읽음 통계가 사라진다
 run(`W().posts.forEach(p=>{delete p.unread;(p.comments||[]).forEach(c=>delete c.unread)})`);
 const home2=run('homeView(W())');
 assert.equal(home2.includes('hm-badge'),false);
 assert.equal(run('homeDockHtml(W())').includes('hm-badge'),false);
 assert.equal(home2.includes('에타 안 읽음'),false);
 // 100개가 넘으면 99+
 run(`for(let i=0;i<101;i++)W().posts.push({id:'u'+i,platform:'eta',title:'t'+i,body:'x',time:10+i,unread:true,comments:[]})`);
 assert.ok(run('homeView(W())').includes('>99+</span>'));
});

test('홈 화면에서 앱을 열면 홈 바로 들어가고, 세계관 전환 시트로 다른 세계관을 고를 수 있다',()=>{
 const {run,app}=fixture();
 run(`S.worlds.push({id:'w2',name:'두 번째 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]})`);
 run(`ui.msBack={tab:'ig',view:null};ui.epBack={ep:'e1',card:'p1'};ui.edit=true;ui.view={t:'prof',id:'x'};ui.story={a:'x',i:0}`);
 run("homeOpen('ig')");
 assert.equal(run('ui.tab'),'ig');
 assert.equal(run('ui.view'),null);
 assert.equal(run('ui.story'),null);
 assert.equal(run('ui.edit'),false);
 assert.equal(run('ui.msBack'),null);
 assert.equal(run('ui.epBack'),null);
 // 세계관 전환 시트
 run(`ui.tab='home';ui.hws=true;render()`);
 const sheet=app.innerHTML;
 assert.match(sheet,/role=dialog aria-modal=true aria-label="세계관 전환"/);
 assert.ok(sheet.includes("homeSetWorld('w')"));
 assert.ok(sheet.includes("homeSetWorld('w2')"));
 assert.ok(sheet.includes('두 번째 세계관'));
 run("homeSetWorld('w2')");
 assert.equal(run('S.cur'),'w2');
 assert.equal(run('ui.hws'),false);
 run("homeSetWorld('nope')");
 assert.equal(run('S.cur'),'w2');
});

/* ---------- 2. 앱 안 미니멀 홈 바 ---------- */
test('앱 안에서는 8탭 바 대신 홈 버튼 하나짜리 미니멀 홈 바만 그리고, 누르면 msBack·epBack을 지우고 홈으로 돌아간다',()=>{
 const {run,app}=fixture();
 assert.ok(run('homeBarHtml()').includes('ui.msBack=null;ui.epBack=null;goHome()'));
 assert.ok(run('homeBarHtml()').includes('<nav><div class="homebar">'));
 assert.equal((run('homeBarHtml()').match(/<button/g)||[]).length,1);
 // 인스타 탭 렌더: 홈 바 1개 버튼, 예전 8탭 버튼 없음, FAB는 그대로
 run(`ui.tab='ig';render()`);
 const ig=app.innerHTML;
 assert.ok(ig.includes('<nav><div class="homebar">'));
 assert.equal((ig.match(/<nav>/g)||[]).length,1);
 assert.equal((ig.match(/<button class="hbtn"/g)||[]).length,1);
 assert.equal(ig.includes('msGo(\'story\',null)'),false);
 assert.ok(ig.includes('class="fab f2"'));
 assert.ok(ig.includes('ui.edit=!ui.edit;render()'));
 // 호환용 navHtml()는 예전 8탭 그대로 남아 있다
 assert.equal((run('navHtml()').match(/<button/g)||[]).length,8);
 // 홈으로 돌아가기: back 상태·상세 화면을 지우고 home
 run(`ui.msBack={tab:'x'};ui.epBack={ep:'e1',card:'p1'};ui.view={t:'prof',id:'x'};ui.story={a:'x',i:0};goHome()`);
 assert.equal(run('ui.tab'),'home');
 assert.equal(run('ui.msBack'),null);
 assert.equal(run('ui.epBack'),null);
 assert.equal(run('ui.view'),null);
 assert.equal(run('ui.story'),null);
 assert.ok(app.innerHTML.includes('<main class="hm">'));
 // 관리 탭에는 홈 바와 동기화 배지가 함께 있고, 다른 탭에는 배지가 없다
 run(`ui.tab='ad';render()`);
 assert.ok(app.innerHTML.includes('homebar'));
 assert.ok(app.innerHTML.includes('class=mv-dock'));
 run(`ui.tab='story';render()`);
 assert.equal(app.innerHTML.includes('mv-dock'),false);
 assert.ok(app.innerHTML.includes('homebar'));
});

/* ---------- 3. 은행 데이터 모델·호환 ---------- */
test('w.bank가 없는 예전 세계관도 오류 없이 열리고, 보기만 해서는 세계관에 bank 키를 만들지 않는다',()=>{
 const {run}=fixture();
 const w0=JSON.parse(run('JSON.stringify(W())'));
 assert.equal('bank' in w0,false);
 assert.equal(run('bankData(W())'),null);
 assert.equal(run('bankAccs(W())').length,0);
 assert.equal(run('bankTotal(W())'),0);
 assert.equal(run('bankSummary(W()).count'),0);
 assert.equal(run('bankRows(W(),"a1").length'),0);
 assert.equal(run('bankBalance(W(),{id:"x",baseBalance:1200})'),1200);
 const view=run('bankView(W())');
 assert.ok(view.includes('아직 통장이 없어요'));
 assert.ok(view.includes("bkAccNew()"));
 assert.equal(run(`'bank' in W()`),false,'보기만 해서는 bank 키를 만들지 않는다');
 assert.equal(run("'bank' in mkWorld('새 세계관')"),false,'새 세계관 기본값에 bank 없음');
 // 잘못된 통장 id로 상세를 열려 하면 개요로 돌아온다
 run(`ui.view={t:'bankacc',id:'nope'}`);
 const v2=run('bankView(W())');
 assert.equal(run('ui.view'),null);
 assert.ok(v2.includes('전체 잔액'));
 // bankEnsure는 쓸 때만 만들고 기본 구조를 채운다
 run('bankEnsure(W())');
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().bank)')),{accounts:[],txns:[]});
});

test('잔액 계산·입출금 합계·날짜별 그룹·거래 후 잔액(원장)이 정확하다',()=>{
 const {run}=fixture();
 seedBank(run);
 assert.equal(run('bankBalance(W(),bankAccs(W())[0])'),3889000);
 assert.equal(run('bankBalance(W(),bankAccs(W())[1])'),400000);
 assert.equal(run('bankTotal(W())'),4289000);
 assert.deepEqual(JSON.parse(run('JSON.stringify(bankSummary(W(),null))')),{income:2500000,expense:11000,count:4});
 assert.deepEqual(JSON.parse(run('JSON.stringify(bankSummary(W(),"a1"))')),{income:2400000,expense:11000,count:3});
 // a1 원장: 최신순 t2 → t1 → t4, 거래 후 잔액
 const ledger=JSON.parse(run('JSON.stringify(bankLedger(W(),bankAccs(W())[0]))'));
 assert.deepEqual(ledger.map(t=>[t.id,t.amount,t.after]),[['t2',-6500,3889000],['t1',2400000,3895500],['t4',-4500,1495500]]);
 // 날짜 그룹(최신 날짜가 위, 같은 날은 최신 시간 순)
 const groups=JSON.parse(run('JSON.stringify(bkGroups(bankLedger(W(),bankAccs(W())[0])))'));
 assert.equal(groups.length,2);
 assert.match(groups[0].label,/2026년 12월 25일 금요일/);
 assert.match(groups[1].label,/2026년 12월 24일 목요일/);
 assert.deepEqual(groups[0].items.map(t=>t.id),['t2','t1']);
 assert.deepEqual(groups[1].items.map(t=>t.id),['t4']);
 // 통장별 거래 필터
 assert.deepEqual(JSON.parse(run('JSON.stringify(bankRows(W(),"a2").map(t=>t.id))')),['t3']);
 assert.equal(run('bkParseInt("-6,500원")'),-6500);
 assert.equal(run('bkParseInt("+2,400,000")'),2400000);
 assert.equal(run('bkParseInt("(500)")'),-500);
 assert.equal(run('bkParseInt("abc")'),null);
});

/* ---------- 4. 은행 화면 ---------- */
test('은행 개요: 전체 잔액 히어로·입출금 합계·통장 카드·일괄 등록 버튼, 통장을 누르면 상세로',()=>{
 const {run,app}=fixture();
 seedBank(run);
 run(`ui.tab='bank';render()`);
 const h=app.innerHTML;
 assert.match(h,/<main class="bank">/);
 assert.ok(h.includes('전체 잔액'));
 assert.ok(h.includes('4,289,000<span>원</span>'));
 assert.ok(h.includes('+2,500,000원'));
 assert.ok(h.includes('-11,000원'));
 assert.ok(h.includes('내 통장'));
 assert.equal((h.match(/class="bk-acc" /g)||[]).length,2);
 assert.ok(h.includes('생활비 통장'));
 assert.ok(h.includes('적금 통장'));
 assert.ok(h.includes('루나뱅크 · 이설 · 1002-123-456789'));
 assert.ok(h.includes('3,889,000원'));
 assert.ok(h.includes('400,000원'));
 assert.ok(h.includes("bkOpenAcc('a1')"));
 assert.ok(h.includes('일괄 등록'));
 // 은행 탭 FAB는 + 거래 추가(bankFabPlus)와 연필(편집) 두 개
 assert.ok(h.includes('onclick="bankFabPlus()"'));
 assert.ok(h.includes('ui.edit=!ui.edit;render()'));
 // 통장 열기 → 상세
 run("bkOpenAcc('a1')");
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'bankacc',id:'a1'});
 const d=app.innerHTML;
 assert.ok(d.includes('aria-label="뒤로" onclick="viewState.back()"'));
 assert.ok(d.includes('<div class="bk-hd-title">생활비 통장</div>'));
 assert.ok(d.includes('통장 잔액'));
 assert.ok(d.includes('3,889,000<span>원</span>'));
 assert.ok(d.includes('+2,400,000원'));
 assert.ok(d.includes('-11,000원'));
 // 날짜별 그룹·시간·메모·부호 금액·거래 후 잔액
 assert.ok(d.includes('2026년 12월 25일 금요일'));
 assert.ok(d.includes('2026년 12월 24일 목요일'));
 assert.ok(d.includes('14:20'));
 assert.ok(d.includes('+2,400,000원'));
 assert.ok(d.includes('-6,500원'));
 assert.ok(d.includes('-4,500원'));
 assert.ok(d.includes('아아, 딸기라떼'));
 assert.ok(d.includes('잔액 3,889,000원'));
 assert.ok(d.includes('잔액 3,895,500원'));
 assert.ok(d.includes('잔액 1,495,500원'));
 assert.ok(d.includes("bkTxNew('a1')"));
 // 통장 상세에서는 CSS로 FAB를 숨겨 금액을 가리지 않는다(상단 편집·+ 거래 추가로 조작)
 assert.ok(d.includes('<main class="bank bk-detail">'));
 assert.ok(html.includes('main.bk-detail~button.fab{display:none}'));
 assert.ok(d.includes('aria-label="편집" aria-pressed="false"'));
 // 편집 모드에서만 거래 수정/삭제 버튼과 통장 정보 수정
 assert.equal(d.includes("bkTxEdit('t2')"),false);
 run('ui.edit=true;render()');
 const de=app.innerHTML;
 assert.ok(de.includes("bkTxEdit('t2')"));
 assert.ok(de.includes("bkTxDel('t2')"));
 assert.ok(de.includes('통장 정보 수정'));
 assert.ok(de.includes("bkAccEdit('a1')"));
 assert.ok(de.includes('aria-label="편집" aria-pressed="true"'));
 // 거래가 없는 통장은 빈 안내
 run("W().bank.accounts.push({id:'a3',name:'새 통장',baseBalance:0});ui.view={t:'bankacc',id:'a3'};ui.edit=false;render()");
 assert.ok(app.innerHTML.includes('거래 내역이 아직 없어요'));
});

/* ---------- 5. 통장·거래 추가/수정/삭제 ---------- */
test('통장 추가·수정·삭제와 입력 검증',()=>{
 const {run,field,app}=fixture();
 run("ui.tab='bank'");
 run('bkAccNew()');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.bkAc)')),{id:null});
 let form=app.innerHTML;
 assert.match(form,/role=dialog aria-modal=true aria-label="새 통장"/);
 for(const id of ['bk_a_name','bk_a_owner','bk_a_bank','bk_a_number','bk_a_base','bk_a_color'])assert.ok(form.includes(`id="${id}"`),id);
 // 이름 없음 → 안내
 field('bk_a_name','');run('bkAccSave()');
 assert.ok(run('ui.bkMsg').includes('통장 이름'));
 assert.equal(run('bankAccs(W()).length'),0);
 assert.ok(run('ui.bkAc'),'검증 실패 시 시트는 열려 있다');
 // 초기 잔액 숫자 오류
 field('bk_a_name','생활비 통장');field('bk_a_base','abc');run('bkAccSave()');
 assert.ok(run('ui.bkMsg').includes('초기 잔액'));
 assert.equal(run('bankAccs(W()).length'),0);
 // 정상 저장
 field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-123-456789');field('bk_a_base','1,500,000');field('bk_a_color','#3182f6');
 run('bkAccSave()');
 assert.equal(run('ui.bkAc'),null);
 let accs=JSON.parse(run('JSON.stringify(bankAccs(W()))'));
 assert.equal(accs.length,1);
 assert.equal(accs[0].name,'생활비 통장');assert.equal(accs[0].owner,'이설');assert.equal(accs[0].bank,'루나뱅크');assert.equal(accs[0].number,'1002-123-456789');assert.equal(accs[0].baseBalance,1500000);assert.equal(accs[0].color,'#3182f6');
 const id=accs[0].id;
 // 수정은 같은 id를 유지한다
 run(`bkAccEdit('${id}')`);
 assert.equal(run('ui.bkAc.id'),id);
 form=app.innerHTML;
 assert.match(form,/role=dialog aria-modal=true aria-label="통장 수정"/);
 assert.ok(form.includes('value="생활비 통장"'));
 assert.ok(form.includes('통장 삭제'));
 field('bk_a_name','생활비 통장2');field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-123-456789');field('bk_a_base','2,000,000');field('bk_a_color','#00b887');
 run('bkAccSave()');
 accs=JSON.parse(run('JSON.stringify(bankAccs(W()))'));
 assert.equal(accs.length,1);assert.equal(accs[0].id,id);assert.equal(accs[0].name,'생활비 통장2');assert.equal(accs[0].baseBalance,2000000);assert.equal(accs[0].color,'#00b887');
 // 삭제는 두 번 눌러 확인, 거래도 함께 지운다
 run(`W().bank.txns.push({id:'tx1',accountId:'${id}',amount:-1000,title:'x',memo:'',cat:'',time:1})`);
 run('ui.edit=true');
 run(`bkAccDel('${id}')`);
 assert.equal(run('bankAccs(W()).length'),1);
 assert.equal(run('ui.arm'),'bkd'+id);
 assert.ok(app.innerHTML.includes('정말 삭제'));
 run(`bkAccDel('${id}')`);
 assert.equal(run('bankAccs(W()).length'),0);
 assert.equal(run('bankTxAll(W()).length'),0);
 assert.equal(run(`'bank' in W()`),false,'마지막 통장을 지우면 bank 키도 정리');
 assert.equal(run('ui.arm'),'');
});

test('거래 추가·수정·삭제: 입금/출금 부호, 금액·날짜·분류·메모, 편집 시트와 FAB',()=>{
 const {run,field,app}=fixture();
 run(`W().bank={accounts:[{id:'a1',name:'생활비 통장',owner:'이설',bank:'루나뱅크',number:'1002-123-456789',baseBalance:1500000,color:'#3182f6'},{id:'a2',name:'적금 통장',baseBalance:0}],txns:[]}`);
 run("ui.tab='bank'");
 // 통장이 있으면 FAB +는 첫 통장의 새 거래를 연다
 run('bankFabPlus()');
 assert.equal(run('ui.bkTx.accountId'),'a1');
 assert.equal(run('ui.bkTx.id'),null);
 let form=app.innerHTML;
 assert.match(form,/role=dialog aria-modal=true aria-label="새 거래"/);
 for(const id of ['bk_t_kind','bk_t_acc','bk_t_amt','bk_t_title','bk_t_cat','bk_t_date','bk_t_memo'])assert.ok(form.includes(`id="${id}"`),id);
 assert.ok(form.includes('<option value="a1" selected>생활비 통장</option>'));
 // 출금 저장
 field('bk_t_kind','out');field('bk_t_acc','a1');field('bk_t_amt','6,500');field('bk_t_title','스타벅스');field('bk_t_cat','카페');field('bk_t_date','2026-12-25T14:20');field('bk_t_memo','아아, 딸기라떼');
 run('bkTxSave()');
 assert.equal(run('ui.bkTx'),null);
 let txns=JSON.parse(run('JSON.stringify(bankTxAll(W()))'));
 assert.equal(txns.length,1);
 assert.equal(txns[0].accountId,'a1');assert.equal(txns[0].amount,-6500);assert.equal(txns[0].title,'스타벅스');assert.equal(txns[0].cat,'카페');assert.equal(txns[0].memo,'아아, 딸기라떼');
 assert.deepEqual(JSON.parse(run(`(()=>{const d=new Date(W().bank.txns[0].time);return JSON.stringify([d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()])})()`)),[2026,12,25,14,20]);
 assert.equal(run('bankBalance(W(),bankAccs(W())[0])'),1493500);
 const firstId=txns[0].id;
 // 입금 저장(원·쉼표 허용, 다른 통장)
 run('bkTxNew("a2")');
 field('bk_t_kind','in');field('bk_t_acc','a2');field('bk_t_amt','2,400,000원');field('bk_t_title','구단 급여');field('bk_t_cat','급여');field('bk_t_date','2026-12-25T09:00');field('bk_t_memo','12월 월급');
 run('bkTxSave()');
 txns=JSON.parse(run('JSON.stringify(bankTxAll(W()))'));
 assert.equal(txns.length,2);
 assert.equal(txns[1].accountId,'a2');assert.equal(txns[1].amount,2400000);
 // 검증: 금액·거래처
 run('bkTxNew("a1")');
 field('bk_t_kind','out');field('bk_t_acc','a1');field('bk_t_amt','abc');field('bk_t_title','x');field('bk_t_date','2026-12-25T10:00');field('bk_t_memo','');
 run('bkTxSave()');assert.ok(run('ui.bkMsg').includes('금액'));
 field('bk_t_amt','0');run('bkTxSave()');assert.ok(run('ui.bkMsg').includes('금액'));
 field('bk_t_amt','1000');field('bk_t_title','');run('bkTxSave()');assert.ok(run('ui.bkMsg').includes('거래처'));
 assert.equal(run('bankTxAll(W()).length'),2);
 run('ui.bkTx=null;ui.bkMsg=""');
 // 수정: 칸이 미리 채워지고 id·개수 유지
 run(`bkTxEdit('${firstId}')`);
 form=app.innerHTML;
 assert.match(form,/aria-label="거래 수정"/);
 assert.ok(form.includes('value="6,500"'));
 assert.ok(form.includes('value="스타벅스"'));
 assert.ok(form.includes('value="카페"'));
 assert.ok(form.includes('거래 삭제'));
 field('bk_t_kind','out');field('bk_t_acc','a1');field('bk_t_amt','7,000');field('bk_t_title','스타벅스 리저브');field('bk_t_cat','카페');field('bk_t_date','2026-12-25T14:30');field('bk_t_memo','아아');
 run('bkTxSave()');
 txns=JSON.parse(run('JSON.stringify(bankTxAll(W()))'));
 assert.equal(txns.length,2);
 assert.equal(txns[0].id,firstId);assert.equal(txns[0].amount,-7000);assert.equal(txns[0].title,'스타벅스 리저브');assert.equal(txns[0].memo,'아아');
 // 삭제는 두 번 눌러 확인
 run(`bkTxDel('${firstId}')`);
 assert.equal(run('bankTxAll(W()).length'),2);
 assert.equal(run('ui.arm'),'bkt'+firstId);
 run(`bkTxDel('${firstId}')`);
 assert.equal(run('bankTxAll(W()).length'),1);
 // 통장이 하나도 없으면 FAB +는 통장 만들기를 연다
 run(`W().bank={accounts:[],txns:[]};ui.bkAc=null;bankFabPlus()`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.bkAc)')),{id:null});
});

/* ---------- 6. 은행 일괄 등록 파서 ---------- */
test('은행 일괄 양식: 통장 머리줄·초기잔액·거래 줄(날짜 | 금액 | 거래처 | 메모)을 읽는다',()=>{
 const {run}=fixture();
 const p=P(run,BLOCK);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'bank');
 assert.deepEqual(p.warns||[],[]);
 assert.equal(p.accounts.length,1);
 const a=p.accounts[0];
 assert.equal(a.name,'생활비 통장');assert.equal(a.bank,'루나뱅크');assert.equal(a.number,'1002-123-456789');assert.equal(a.owner,'이설');assert.equal(a.baseBalance,1500000);
 assert.equal(a.txns.length,2);
 assert.deepEqual(a.txns.map(t=>t.amount),[-6500,2400000]);
 assert.equal(a.txns[0].title,'스타벅스');assert.equal(a.txns[0].memo,'아아, 딸기라떼');
 assert.equal(a.txns[1].title,'구단 급여');assert.equal(a.txns[1].memo,'12월 월급');
 const parts=a.txns.map(t=>{const d=new Date(t.time);return [d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()]});
 assert.deepEqual(parts,[[2026,12,25,14,20],[2026,12,25,9,0]]);
});

test('은행 파서 관대함: 볼드·쉼표·원·입금/출금·시간/메모/날짜 생략·여러 통장·잘못된 줄 경고',()=>{
 const {run}=fixture();
 const tolerant=`@: **은행**
**통장**: 적금 통장 | 루나뱅크 | 1002-555-123456 | 예금주: 이설 | 초기잔액: 300,000원
2026.12.25 | 출금 50,000원 | 편의점
2026/12/24 08:05 | 입금 100,000 | 이체 | 적금 자동이체
2026-12-23 | -1,000 | 버스 |
-2,000 | 커피`;
 const p=P(run,tolerant);
 assert.equal(p.bad,undefined);assert.deepEqual(p.warns||[],[]);
 const a=p.accounts[0];
 assert.equal(a.name,'적금 통장');assert.equal(a.bank,'루나뱅크');assert.equal(a.number,'1002-555-123456');assert.equal(a.owner,'이설');assert.equal(a.baseBalance,300000);
 assert.equal(a.txns.length,4);
 assert.deepEqual(a.txns.map(t=>t.amount),[-50000,100000,-1000,-2000]);
 assert.deepEqual(a.txns.map(t=>t.title),['편의점','이체','버스','커피']);
 assert.equal(a.txns[1].memo,'적금 자동이체');
 assert.equal(a.txns[2].memo,'');
 const part=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()]};
 assert.deepEqual(part(a.txns[0].time),[2026,12,25,0,0]);
 assert.deepEqual(part(a.txns[1].time),[2026,12,24,8,5]);
 assert.ok(Number.isFinite(a.txns[3].time));
 // 여러 통장: 통장: 줄이 새로 나오면 새 통장
 const multi=`@: 은행
통장: 생활비 통장 (루나뱅크 | 1002-123-456789)
예금주: 이설
초기잔액: 1500000
2026-12-25 14:20 | -6,500 | 스타벅스
---
통장: 비밀 통장 (루나뱅크 | 1002-999-000111)
예금주: 한유나
초기잔액: 50000
2026-12-25 12:00 | +10,000 | 용돈`;
 const m=P(run,multi);
 assert.equal(m.accounts.length,2);
 assert.deepEqual(m.accounts.map(x=>[x.name,x.owner,x.baseBalance,x.number,x.txns.length]),[['생활비 통장','이설',1500000,'1002-123-456789',1],['비밀 통장','한유나',50000,'1002-999-000111',1]]);
 assert.equal(m.accounts[1].txns[0].amount,10000);
 // 이름 없는 통장은 기본 이름, 잘못된 줄은 경고만 하고 나머지를 살린다
 const noname=P(run,`@: 은행\n2026-12-25 10:00 | +5,000 | 이자`);
 assert.equal(noname.accounts[0].name,'내 통장');assert.equal(noname.accounts[0].txns.length,1);
 assert.equal(noname.accounts[0].baseBalance,0);
 const bad=P(run,`@: 은행\n통장: 테스트 통장\n초기잔액: abc\n2026-12-25 10:00 | 금액아님 | 어딘가\n2026-12-25 11:00 | -3,000 | 제대로`);
 assert.equal(bad.bad,undefined);
 assert.equal(bad.accounts[0].txns.length,1);
 assert.equal(bad.accounts[0].txns[0].amount,-3000);
 assert.ok((bad.warns||[]).some(w=>w.includes('초기잔액')));
 assert.ok((bad.warns||[]).some(w=>w.includes('거래 줄을 읽지 못했어요')));
 // 아무 내용도 없는 블록은 인식 실패
 assert.ok(P(run,'@: 은행').bad);
 // `@: 은행 | 이름`은 이름 없는 블록의 기본 이름
 const tail=P(run,`@: 은행 | 용돈 통장\n2026-12-25 10:00 | +1,000 | 세뱃돈`);
 assert.equal(tail.accounts[0].name,'용돈 통장');
});

/* ---------- 7. 관리 탭 일괄 등록·미리보기·되돌리기 ---------- */
test('일괄 등록: 은행 블록은 통장·거래로 들어가고, 같은 양식은 중복 건너뜀, 같은 통장 이름이면 거래만 이어 붙인다',()=>{
 const {run}=fixture();
 // 관리 탭에서는 --- 로 블록을 나누지만, 은행 블록 안의 --- 는 구분선으로 유지된다
 const paste=BLOCK+'\n\n---\n\n@: 은행\n통장: 적금 통장\n초기잔액: 0\n2026-12-24 09:00 | +100,000 | 이체 | 적금';
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(${js(paste)}))`));
 assert.equal(blocks.length,2);
 assert.ok(blocks.every(b=>P(run,b).platform==='bank'));
 const res=JSON.parse(run(`(()=>{const u=reg(W(),${js(blocks)},postNow(),'붙여넣기');return JSON.stringify({ids:u.ids.length,skip:u.skip,newAccs:(u.bankNewAccs||[]).length,txns:(u.bankTxns||[]).length,uploads:W().uploads.length})})()`));
 assert.equal(res.ids,2);assert.equal(res.skip,0);assert.equal(res.newAccs,2);assert.equal(res.txns,3);assert.equal(res.uploads,1);
 let bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.accounts.length,2);
 assert.equal(bank.txns.length,3);
 assert.equal(bank.accounts[0].name,'생활비 통장');assert.equal(bank.accounts[0].baseBalance,1500000);
 assert.equal(bank.accounts[1].name,'적금 통장');
 assert.equal(run('bankBalance(W(),bankAccs(W())[0])'),3893500);
 assert.equal(run('W().posts.length'),0,'은행 블록은 게시물을 만들지 않는다');
 // 같은 붙여넣기 다시 → 중복 건너뜀
 const dup=JSON.parse(run(`(()=>{const u=reg(W(),${js(blocks)},postNow(),'붙여넣기');return JSON.stringify({ids:u.ids.length,skip:u.skip})})()`));
 assert.equal(dup.ids,0);assert.equal(dup.skip,2);
 assert.equal(run('bankTxAll(W()).length'),3);
 // 같은 통장 이름으로 새 거래만 → 통장은 늘지 않고 거래만 이어 붙음
 const append=`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n2026-12-24 18:00 | -1,500 | 버스`;
 const r2=JSON.parse(run(`(()=>{const u=reg(W(),[${js(append)}],postNow(),'붙여넣기');return JSON.stringify({newAccs:(u.bankNewAccs||[]).length,txns:(u.bankTxns||[]).length,uploads:W().uploads.length})})()`));
 assert.equal(r2.newAccs,0);assert.equal(r2.txns,1);assert.equal(r2.uploads,2);
 bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.accounts.length,2);
 assert.equal(bank.txns.length,4);
 assert.equal(run('W().uploads[0].ids.length'),1);
 // 일괄 취소(두 번): 이어 붙인 거래만 지워지고 기존 통장은 남는다
 const up2=run('W().uploads[0].id');
 run(`undo('${up2}')`);run(`undo('${up2}')`);
 assert.equal(run('bankTxAll(W()).length'),3);
 assert.equal(run('bankAccs(W()).length'),2);
 // 첫 배치 취소: 그 배치로 만든 통장·거래가 사라진다
 const up1=run('W().uploads[0].id');
 run(`undo('${up1}')`);run(`undo('${up1}')`);
 assert.equal(run('bankData(W())'),null);
 assert.equal(run('W().posts.length'),0);
});

test('관리 탭 미리보기·전체 등록: 은행 블록이 미인식 0개로 요약되고 등록된다',()=>{
 const {run}=fixture();
 run(`ui.pv={blocks:${js([BLOCK])}}`);
 const pv=run('pvHtml(W())');
 assert.ok(pv.includes('미인식 0'));
 assert.ok(pv.includes('은행 1개(거래 2건)'));
 assert.ok(pv.includes('<span class=tag>은행</span>'));
 assert.ok(pv.includes('생활비 통장'));
 assert.ok(pv.includes('예금주 이설'));
 assert.ok(pv.includes('초기 1,500,000원 · 거래 2건'));
 assert.ok(pv.includes('스타벅스'));
 assert.equal(pv.includes('pv-warn"'),false);
 run('doReg()');
 assert.ok(run('ui.msg').includes('등록 1개'));
 assert.ok(run('ui.msg').includes('미인식 0개'));
 assert.equal(run('bankAccs(W()).length'),1);
 assert.equal(run('bankTxAll(W()).length'),2);
});

/* ---------- 8. 은행 앱 안 빠른 일괄 등록 ---------- */
test('은행 앱의 일괄 등록 시트에서 붙여넣으면 통장·거래가 등록되고, 잘못된 입력은 안내를 띄운다',()=>{
 const {run,field,app}=fixture();
 run("ui.tab='bank';ui.bkPaste=true;render()");
 let h=app.innerHTML;
 assert.match(h,/aria-label="은행 일괄 등록"/);
 assert.ok(h.includes('id="bk_paste_t"'));
 assert.ok(h.includes('통장: 생활비 통장 (루나뱅크 | 1002-123-456789)'));
 // 잘못된 입력
 field('bk_paste_t','그냥 아무 텍스트');
 run('bkPasteApply()');
 assert.equal(run('ui.bkPaste'),true);
 assert.ok(run('ui.bkMsg').includes('은행 양식'));
 assert.equal(run('bankAccs(W()).length'),0);
 // 정상 입력
 field('bk_paste_t',BLOCK);
 run('bkPasteApply()');
 assert.equal(run('ui.bkPaste'),false);
 assert.ok(run('ui.bkFlash').includes('통장 1개'));
 assert.ok(run('ui.bkFlash').includes('거래 2건'));
 assert.equal(run('bankAccs(W()).length'),1);
 assert.equal(run('bankTxAll(W()).length'),2);
 assert.ok(app.innerHTML.includes('class="bk-flash"'));
 assert.ok(app.innerHTML.includes('통장 1개 · 거래 2건을 등록했어요'));
});

/* ---------- 9. 전체 양식·버전 ---------- */
test('전체 양식(v74)에 은행 안내와 16번 예시가 들어 있고, 16번 예시가 경고 없이 파싱된다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v84 기준\)\]/);
 assert.ok(form.includes('은행(통장 놀이)'));
 assert.ok(form.includes('16) 은행 (통장 놀이)'));
 assert.ok(form.includes('통장: 생활비 통장 (루나뱅크 | 1002-123-456789)'));
 const sec16=form.split(/\n\n---\n\n(?=\d+\) )/).map(c=>c.replace(/^\d+\) [^\n]*\n/,'')).find(c=>c.startsWith('@: 은행'));
 assert.ok(sec16);
 const p=P(run,sec16);
 assert.equal(p.platform,'bank');assert.equal(p.bad,undefined);assert.deepEqual(p.warns||[],[]);
 assert.equal(p.accounts[0].name,'생활비 통장');assert.equal(p.accounts[0].baseBalance,1500000);
 // v74: 멤버 2명이면 자동 공유통장, 다섯 번째 칸은 결제자/입금자
 assert.equal(p.accounts[0].shared,true);assert.deepEqual(p.accounts[0].members,['이설','강현우']);
 assert.deepEqual(p.accounts[0].txns.map(t=>t.amount),[-6500,-18000,2400000]);
 assert.equal(p.accounts[0].txns[1].by,'강현우');assert.equal(p.accounts[0].txns[1].memo,'생일 축하');
 assert.equal(p.accounts[0].txns[0].by,undefined);assert.equal(p.accounts[0].txns[2].by,undefined);
 // 관리 탭 안내 접기 + 실행 코드
 const admin=run('adminView(W())');
 assert.ok(admin.includes('은행 (통장 놀이) 함께 붙여넣기'));
 // 서비스워커 캐시 버전
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v84';"));
});

/* ---------- 10. view-state 호환 ---------- */
test('view-state는 은행 통장 상세(bankacc)를 되돌아갈 때 유지하고, 화면 이동 시 은행 시트 상태를 정리한다',()=>{
 const vs=fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8');
 assert.ok(vs.includes("r.view.t==='bankacc'"));
 assert.ok(vs.includes('w.bank'));
 assert.ok(vs.includes('ui.bkAc=null'));
 const index=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 assert.ok(index.includes("ui.tab=='home'?homeView(w):ui.tab=='bank'?bankView(w):"));
 assert.ok(/ui={tab:'home'/.test(fs.readFileSync(path.join(__dirname,'sync.mjs'),'utf8')),'로그아웃 뒤 다시 열 때도 홈에서 시작');
});
