const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];

// MYVERSE v85 — 세계관 전환 시트 스크롤 수정
// 세계관이 15~20개로 많아도 시트가 화면 위(상태바·다이내믹 아일랜드)로 넘치지 않게
// 카드를 flex 열 + 안전한 max-height로 묶고, 머리글(세계관)과 아래 버튼(관리에서 새 세계관 만들기·닫기)은
// 고정한 채 목록(.hmw-list)만 스크롤한다.
const WORLDS=['우승','한재윤','한유주','소꿉친구','네임드','우쥬?아이두','한서준서이안','유은','재하은','유주도하',
 '유주도하같은팀','메이저리거','새봄이','지헌이서','서준이안','루나 래빗츠','강현우 윤하연','이설','세계관 A','세계관 B'];

function cssRule(selector){
 const i=css.indexOf('\n'+selector+'{');
 if(i<0)return '';
 const j=css.indexOf('}',i);
 return css.slice(i+1,j+1);
}

function fixture(){
 const store=new Map(),elements={},topCalls=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage,alert(){},navigator:{},document,
  viewState:{top(){topCalls.push(1)},clearComposer(){},focusReply(){},back(){},before:()=>[],after:()=>{}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 const worlds=WORLDS.map((name,i)=>({id:'w'+(i+1),name})).map(w=>JSON.stringify(w)).join(',');
 run(`saved=[];S={cur:'w15',worlds:[${worlds}].map(x=>({...x,posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}))};
 mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
 ui.tab='home';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';`);
 return {run,app,elements,topCalls};
}

test('세계관 전환 시트: 세계관 20개가 모두 전용 스크롤 목록(.hmw-list) 안에 들어가고, 머리글(세계관)과 아래 버튼은 목록 밖에 고정된다',()=>{
 const {run,app}=fixture();
 run('homeWorldOpen();render()');
 const h=app.innerHTML;
 // 시트가 열렸고 세계관 20개 행이 모두 있다
 assert.match(h,/role=dialog aria-modal=true aria-label="세계관 전환"/);
 assert.match(h,/<div class="hmwsheet" role=dialog aria-modal=true aria-label="세계관 전환"/);
 assert.equal((h.match(/class="hmw-row/g)||[]).length,20);
 for(const name of WORLDS)assert.ok(h.includes(`<span class="hmw-name">${name}</span>`),name);
 // 현재 세계관 행은 .on
 assert.ok(h.includes('class="hmw-row on"'));
 // 머리글 → 목록 → 아래 버튼 차례
 const grab=h.indexOf('<div class="hmw-grab"></div>');
 const h2=h.indexOf('<h2>세계관</h2>');
 const listStart=h.indexOf('<div class="hmw-list">');
 const listEnd=h.indexOf('</div><div class="row hmw-foot">');
 const footEnd=h.indexOf('</div></div></div>',listEnd);
 assert.ok(grab>=0&&h2>grab,'머리글(그랩·제목)이 시트 맨 위에 있다');
 assert.ok(listStart>h2,'목록은 머리글 아래에 있다');
 assert.ok(listEnd>listStart,'목록 컨테이너가 닫히고 그 뒤에 아래 버튼 줄이 온다');
 assert.ok(footEnd>listEnd);
 // 목록 안에 세계관 행 20개 전부(목록 밖에 떠도는 행이 없다)
 const listHtml=h.slice(listStart,listEnd);
 assert.equal((listHtml.match(/class="hmw-row/g)||[]).length,20,'세계관 행 20개가 모두 .hmw-list 안에 있다');
 for(const name of WORLDS)assert.ok(listHtml.includes(`<span class="hmw-name">${name}</span>`),name+' 행은 목록 안');
 // 머리글과 아래 버튼은 목록 밖(고정 요소)이다
 assert.equal(listHtml.includes('<h2>세계관</h2>'),false);
 assert.equal(listHtml.includes('관리에서 새 세계관 만들기'),false);
 assert.equal(listHtml.includes('>닫기<'),false);
 // 아래 버튼 두 개는 .hmw-foot 안에 있다
 const footHtml=h.slice(listEnd,footEnd);
 assert.ok(footHtml.includes('<div class="row hmw-foot">'));
 assert.ok(footHtml.includes(`<button type=button onclick="homeOpen('ad')">관리에서 새 세계관 만들기</button>`));
 assert.ok(footHtml.includes('<button type=button onclick="homeWorldClose()">닫기</button>'));
 // 각 행의 선택·이름 수정 버튼은 그대로다
 assert.ok(listHtml.includes(`homeSetWorld('w1')`));
 assert.ok(listHtml.includes(`worldRenameStart('w1','home')`));
 assert.ok(listHtml.includes('aria-label="우승 이름 수정"'));
 // 닫기·바깥 누르기 동작은 그대로
 assert.ok(h.includes('onclick="if(event.target===this){homeWorldClose()}"'));
 run('homeWorldClose()');
 assert.equal(run('ui.hws'),false);
});

test('v85 CSS: 세계관 시트 카드는 flex 열 + 안전 영역만큼 뺀 max-height(85vh → 100vh → 100dvh)에 overflow:hidden으로 화면 위로 넘치지 않는다',()=>{
 const sheet=cssRule('.hmwsheet');
 assert.ok(sheet,'.hmwsheet 규칙이 있다');
 assert.match(sheet,/position:fixed;inset:0/);
 assert.match(sheet,/align-items:flex-end/);
 assert.match(sheet,/padding:calc\(env\(safe-area-inset-top,0px\) \+ 12px\) 0 0/,'상태바·다이내믹 아일랜드 아래에서 시작한다');
 assert.match(sheet,/overflow:hidden/);
 assert.match(sheet,/overscroll-behavior:contain/);

 const card=cssRule('.hmwsheet .hmw-cardbox');
 assert.ok(card,'.hmw-cardbox 규칙이 있다');
 assert.match(card,/display:flex/);
 assert.match(card,/flex-direction:column/);
 assert.match(card,/overflow:hidden/);
 // 85vh 폴백이 먼저, 그다음 100vh·100dvh가 뒤에 온다
 const i85=card.indexOf('max-height:85vh');
 const ivh=card.indexOf('max-height:calc(100vh - env(safe-area-inset-top,0px) - 24px)');
 const idvh=card.indexOf('max-height:calc(100dvh - env(safe-area-inset-top,0px) - 24px)');
 assert.ok(i85>=0,'85vh 폴백이 있다');
 assert.ok(ivh>i85&&idvh>ivh,'100dvh 규칙이 85vh·100vh 폴백 뒤에 선언된다');
 // 카드는 좌우 패딩 대신 목록·버튼이 각자 좌우 여백을 가진다
 assert.match(card,/padding:10px 0 0/);

 const kb=cssRule('html.mv-keyboard .hmwsheet .hmw-cardbox');
 assert.ok(kb,'키보드가 열린 화면 높이(--mv-screen)에도 카드가 묶인다');
 assert.match(kb,/max-height:calc\(var\(--mv-screen,100dvh\) - env\(safe-area-inset-top,0px\) - 24px\)/);
});

test('v85 CSS: 머리글·아래 버튼은 flex:none으로 고정, 목록(.hmw-list)은 flex:1 + min-height:0 + overflow-y:auto로 스크롤된다',()=>{
 const h2=cssRule('.hmwsheet h2');
 assert.match(h2,/flex:none/);
 assert.match(h2,/padding:0 16px/);
 const grab=cssRule('.hmwsheet .hmw-grab');
 assert.match(grab,/flex:none/);
 const note=cssRule('.hmwsheet .hmw-note');
 assert.match(note,/flex:none/);
 assert.match(note,/padding:0 16px/);

 const list=cssRule('.hmwsheet .hmw-list');
 assert.ok(list,'.hmw-list 규칙이 있다');
 assert.match(list,/flex:1 1 auto/);
 assert.match(list,/min-height:0/);
 assert.match(list,/overflow-y:auto/);
 assert.match(list,/-webkit-overflow-scrolling:touch/);
 assert.match(list,/overscroll-behavior:contain/);
 assert.match(list,/touch-action:pan-y/);
 assert.match(list,/padding:0 16px/);

 const foot=cssRule('.hmwsheet .hmw-foot');
 assert.ok(foot,'.hmw-foot 규칙이 있다');
 assert.match(foot,/flex:none/);
 assert.match(foot,/padding:10px 16px calc\(14px \+ env\(safe-area-inset-bottom,0px\)\)/,'아래 버튼이 홈 인디케이터만큼 띄워진다');
 assert.match(foot,/background:var\(--bg\)/);
 const footBtn=cssRule('.hmwsheet .hmw-foot button');
 assert.match(footBtn,/min-height:44px/);
 assert.match(footBtn,/white-space:nowrap/);
});

test('세계관 이름 수정 시트(v74): 이름 입력 폼도 같은 카드 안에서 스크롤 가능하고 저장·취소 버튼이 그대로다',()=>{
 const {run,app}=fixture();
 run(`homeWorldOpen();worldRenameStart('w15','home');render()`);
 const h=app.innerHTML;
 assert.match(h,/role=dialog aria-modal=true aria-label="세계관 이름 수정"/);
 assert.ok(h.includes('<div class="hmw-cardbox"><div class="hmw-grab"></div><h2>세계관 이름 수정</h2>'));
 assert.ok(h.includes('<form class="hmw-rename" onsubmit="event.preventDefault();worldRenameSave()">'));
 assert.ok(h.includes('id="wr_name"'));
 assert.ok(h.includes('value="서준이안"'));
 assert.ok(h.includes('class="row hmw-actions"'));
 assert.ok(h.includes('worldRenameCancel()'));
 assert.ok(h.includes('type=submit class=p>저장</button>'));
 // 이름 수정 폼은 카드 좌우 패딩을 대신하는 자기 여백과 세이프 에어리어 아래 여백을 갖는다
 const rn=cssRule('.hmwsheet .hmw-rename');
 assert.ok(rn.includes('overflow-y:auto'));
 assert.ok(rn.includes('padding:0 16px calc(18px + env(safe-area-inset-bottom,0px))'));
 // 이름 저장 뒤 돌아온 목록 시트에서도 완료 안내가 목록 밖(고정)에 있다
 run(`ui.wr=null;ui.wrDone='서준이안';render()`);
 const h2=app.innerHTML;
 const noteAt=h2.indexOf('class="hmw-note"');
 const listAt=h2.indexOf('<div class="hmw-list">');
 assert.ok(noteAt>=0&&listAt>noteAt,'완료 안내는 목록 위에 고정된다');
 assert.ok(h2.includes('<div class="hmw-list">'));
});

test('다른 시트·오버레이는 그대로다: 전체 화면 .ov2 시트는 자체 스크롤과 세이프 에어리어 여백, 은행 시트는 스티키 머리글 유지',()=>{
 const ov2=(css.match(/\.ov2\{position:fixed[^}]*\}/)||[''])[0];
 assert.ok(ov2,'.ov2 전체 화면 시트 규칙이 있다');
 assert.match(ov2,/position:fixed;inset:0/);
 assert.match(ov2,/overflow-y:auto/);
 assert.match(ov2,/padding:env\(safe-area-inset-top,0px\) 0 env\(safe-area-inset-bottom,0px\)/);
 const bk=cssRule('.ov2.bk-sheet');
 assert.match(bk,/z-index:40/);
 const bkHd=cssRule('.bk-sheet-hd');
 assert.match(bkHd,/position:sticky;top:env\(safe-area-inset-top,0px\)/);
 // 은행 시트 마크업: .ov2.bk-sheet + .bk-sheet-hd
 const {run}=fixture();
 const accHtml=run('ui.bkAc={};bkAccFormHtml(W())');
 assert.ok(accHtml.includes('class="ov2 bk-sheet"'));
 assert.ok(accHtml.includes('class="bk-sheet-hd"'));
 // 공동작업자 바텀시트(.igc-sheet)는 자체 max-height와 스크롤을 유지한다
 const igc=cssRule('.igc-sheet');
 assert.match(igc,/max-height:72vh/);
 assert.match(igc,/overflow-y:auto/);
 // 스토리 오버레이(.ov)는 세이프 에어리어 패딩을 유지한다
 const ov=(css.match(/\.ov\{position:fixed[^}]*\}/)||[''])[0];
 assert.ok(ov,'.ov 스토리 오버레이 규칙이 있다');
 assert.match(ov,/padding:env\(safe-area-inset-top,0px\) 0 env\(safe-area-inset-bottom,0px\)/);
});

test('서비스워커 캐시는 myverse-cloud-shell-v87, 전체 양식은 v87 기준이다',()=>{
 const sw=fs.readFileSync(path.join(__dirname,'sw.js'),'utf8');
 assert.ok(sw.includes("const cacheName='myverse-cloud-shell-v87';"));
 assert.match(sw,/const cacheName='myverse-cloud-shell-v\d+';/);
 const {run}=fixture();
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v87 기준\)\]/);
});

test('모아보기 아래 바: 홈 오른쪽에 등록 버튼이 있고, 누르면 텍스트 일괄 업로드가 있는 관리 화면 맨 위로 간다',()=>{
 const {run,app,topCalls}=fixture();
 // 다른 탭(예: 인스타)에는 등록 버튼이 없다
 run(`ui.tab='ig';ui.view=null;render()`);
 let h=app.innerHTML;
 let bar=h.slice(h.indexOf('<div class="homebar">'),h.indexOf('</div></nav>'));
 assert.ok(bar.includes('aria-label="홈으로"'));
 assert.equal(bar.includes('hbtn-reg'),false,'다른 앱 아래 바에는 등록을 넣지 않는다');
 assert.equal(bar.includes('aria-label="등록"'),false);
 // 모아보기: 같은 .homebar 안에서 홈 바로 오른쪽에 등록
 run(`ui.tab='all';ui.view=null;render()`);
 h=app.innerHTML;
 bar=h.slice(h.indexOf('<div class="homebar">'),h.indexOf('</div></nav>'));
 const homeAt=bar.indexOf('<button class="hbtn" type=button aria-label="홈으로"');
 const regAt=bar.indexOf('<button class="hbtn hbtn-reg" type=button aria-label="등록"');
 assert.ok(homeAt>=0,'홈 버튼이 있다');
 assert.ok(regAt>homeAt,'등록 버튼이 홈 버튼 오른쪽(뒤)에 있다');
 assert.ok(bar.includes('onclick="allRegOpen()"'));
 assert.ok(bar.includes('<span>등록</span>'));
 // 홈과 등록 사이에 다른 버튼이 없다(홈 버튼 하나뿐)
 assert.equal((bar.slice(homeAt,regAt).match(/<button/g)||[]).length,1,'홈과 등록 사이에 다른 버튼이 없다');
 assert.ok(bar.slice(regAt).includes('</button>'),'등록 버튼이 homebar 안에서 닫힌다');
 // 등록 버튼은 홈과 같은 hbtn 필(pill) 모양이고 강조색(.hbtn-reg)을 쓴다
 const regCss=cssRule('nav .homebar button.hbtn.hbtn-reg');
 assert.ok(regCss.includes('background:var(--ac)')&&regCss.includes('color:#fff'));
 // 누르면 관리 화면(텍스트 일괄 업로드)으로 가고 맨 위로 스크롤한다
 const before=topCalls.length;
 run('allRegOpen()');
 assert.equal(run('ui.tab'),'ad');
 assert.equal(run('ui.view'),null);
 assert.ok(app.innerHTML.includes('텍스트 일괄 업로드'));
 assert.ok(app.innerHTML.includes('id=ut'));
 assert.ok(app.innerHTML.includes('전체 양식 복사'));
 assert.equal(topCalls.length,before+1,'이전 관리 스크롤 위치로 되돌리지 않고 맨 위로 간다');
 assert.equal(run('ui.edit'),false);
 // 관리 화면 아래 바에는 다시 홈만 있다
 const adBar=app.innerHTML.slice(app.innerHTML.indexOf('<div class="homebar">'),app.innerHTML.indexOf('</div></nav>'));
 assert.ok(adBar.includes('aria-label="홈으로"'));
 assert.equal(adBar.includes('aria-label="등록"'),false);
});
