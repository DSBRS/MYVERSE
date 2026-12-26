const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v80 — 폰 홈 앱 `모아보기`: 인스타·인스스·커뮤니티·에타·X·유튜브·M스포츠·은행을
// 우주 안 날짜(p.time)가 아니라 등록한 차례(#1→#N) 한 줄로 이어 보여 주고, 카드를 누르면 원래 화면으로 간다.
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];rendered=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'seojun',nick:'한서준',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='all';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.allSort='asc';ui.allPlat='all';`);
 return {run,elements};
}
// v83: 실제 기본값은 날짜순(ui.allSort='date_asc')이다(v83-dm-jump-top.test.cjs에서 확인).
// 이 파일은 예전처럼 등록한 차례(ui.allSort='asc')를 바탕으로 모아보기 카드·필터·열기 동작을 확인한다.

// 서로 다른 플랫폼 글. 우주 안 날짜(작성일)는 등록한 차례와 일부러 어긋나게 둔다.
const BLOCKS={
 IG:`@: Instagram | yuha.zip\n**작성일** 2030-11-23 10:00\n**좋아요** 128\n\n오늘 유니폼 공개했어요 🤍\n\n[이미지 1: 유니폼을 든 유하]`,
 CM:`@: **커뮤니티**\n**작성일** 2030-11-10 09:00\n\n**[루나 래빗츠] 유하님 유니폼 미쳤다**\n\n작성자 | **루나팬**\n\n이게 실화냐 진짜 예쁘다\n\n**조회수** 1240\n**추천수** 48\n\n**댓글**\n**레빗팬** 인정합니다`,
 X:`@: X | seojun\n**작성일** 2030-11-20 21:30\n**좋아요** 320\n**리트윗** 45\n**조회수** 12000\n\n오늘 경기 끝! 다들 수고했어요`,
 BANK:`@: 은행\n통장: 생활비 통장 (루나뱅크 | 1002-123-456789)\n예금주: 정유하\n초기잔액: 1500000\n---\n2030-11-21 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼\n2030-11-21 09:00 | +2,400,000 | 구단 급여 | 11월 월급`,
 IGS:`@: Instagram Story | yuha.zip\n**작성일** 2030-11-01 02:30\n[질문: 유하님 유니폼 너무 예뻐요 ㅠㅠ]\n\n고마워요 🤍 좋은 꿈 꾸세요`,
 ETA:`@: 에타 | 자유게시판\n**작성일** 2030-11-05 12:00\n\n**중간고사 기간 도서관 자리**\n\n작성자 | **익명** [인물: writer]\n\n오늘도 만석이다.\n[이미지 1: 열람실]\n\n**공감** 12 | **스크랩** 3\n\n**댓글**\n**익명** 이건 좀 심하네`,
 YT:`@: YouTube | 브루인스 TV\n**작성일** 2030-11-02 18:00\n**제목** 하이라이트 영상\n**조회수** 52000\n**좋아요** 3400\n[썸네일: 경기 하이라이트]\n**설명**\n오늘 경기 하이라이트입니다.\n\n**댓글**\n**시청자** 좋네요`,
 YTC:`@: YouTube Community | 브루인스 TV\n**작성일** 2030-11-03 11:00\n**좋아요** 1200\n다음 주 응원 일정 공지!\n\n**댓글**\n**시청자** 기대돼요`,
 MS:`@: **M SPORTS | 스포츠서울 | 김기자**\n**기사 ID** luna-uniform\n**제목** 루나 래빗츠 새 유니폼 공개\n**입력** 2030-11-22 09:00\n**조회수** 8600\n**댓글 허용** ON\n**본문**\n루나 래빗츠가 새 유니폼을 공개했다.\n\n**댓글**\n**팬** 예쁘다`
};

function add(run,src,label='v80'){return run(`(()=>{const r=reg(W(),[${JSON.stringify(src)}],postNow(W()),${JSON.stringify(label)});return r.errors||null})()`)}

// 첫 다섯: 인스타 → 커뮤 → X → 은행(통장·거래 2개) → 인스스 (v80 대표 순서)
function seedMain(run){
 add(run,BLOCKS.IG);add(run,BLOCKS.CM);add(run,BLOCKS.X);add(run,BLOCKS.BANK);add(run,BLOCKS.IGS);
}

const nos=h=>[...h.matchAll(/class="all-no">#(\d+)</g)].map(m=>Number(m[1]));
const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const cards=h=>h.match(/<button type="button" class="all-card[\s\S]*?<\/button>/g)||[];
const kinds=h=>[...h.matchAll(/class="all-card[^"]*" data-all="([^"]+)"(?: data-all-(post|bankacc|banktx)="([^"]*)")?/g)].map(m=>[m[1],m[2]||'',m[3]||'']);
const plain=c=>c.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();

/* ---------- 1. 홈 화면 앱 · 독 ---------- */

test('모아보기 앱이 폰 홈화면 격자에 있고, 하단 독은 그대로 5개(인스타·커뮤니티·X·은행·관리)다',()=>{
 const {run}=fixture();
 const app=run("HOME_APPS.find(a=>a.k==='all')");
 assert.equal(app.label,'모아보기');
 assert.match(app.bg,/linear-gradient/);
 assert.match(run('HOME_GLYPH.all'),/<path/);
 const home=run('homeView(W())');
 assert.ok(home.includes('class="hm-app" type=button data-app="all"'));
 assert.ok(home.includes('<span class="hm-lb">모아보기</span>'));
 // 기존 9개 앱도 그대로 있고 합쳐서 10개
 for(const k of ['ig','x','cm','eta','yt','ms','story','bank','ad'])assert.ok(home.includes(`class="hm-app" type=button data-app="${k}"`),k);
 assert.equal((home.match(/class="hm-app"/g)||[]).length,10);
 // 독은 5개 그대로 — 모아보기는 독에 넣지 않는다
 assert.equal(run('HOME_DOCK.join(",")'),'ig,cm,x,bank,ad');
 const dock=run('homeDockHtml(W())').match(/<div class="hdock">([\s\S]*?)<\/div><\/nav>/);
 assert.equal((dock[1].match(/class="hd-btn"/g)||[]).length,5);
 assert.deepEqual([...dock[1].matchAll(/class="hd-btn" type=button data-app="([^"]+)"/g)].map(m=>m[1]),['ig','cm','x','bank','ad']);
 assert.ok(!dock[1].includes('data-app="all"'));
 // 홈에서 모아보기를 누르면 새 화면으로 가고 +·연필 FAB는 없다
 assert.ok(index_src().includes("ui.tab=='all'?allView(w)"));
 run("homeOpen('all')");
 assert.equal(run('ui.tab'),'all');
 assert.equal(run('ui.view'),null);
 assert.equal(run('fabHtml()'),'');
 const h=run('allView(W())');
 assert.ok(h.includes('<span class=g>모아보기</span>'));
 assert.ok(h.includes('class=all-count>총 0개</span>'));
 assert.ok(h.includes('아직 등록된 게시물이 없어요.'));
});
function index_src(){return html;}

/* ---------- 2. 등록한 순서(1→N) · 최근 등록순(N→1) ---------- */

test('우주 안 날짜(time)가 뒤죽박죽이어도 등록한 차례대로 #1→#7 (인스타 → 커뮤 → X → 은행 거래 → 인스스)로 보여 준다',()=>{
 const {run}=fixture();
 assert.equal(run('ui.allSort'),'asc');
 seedMain(run);
 // 우주 안 날짜는 등록 순서와 다르다: 인스스(11-01)가 가장 먼저, X(11-20)·인스타(11-23)가 그 뒤.
 const times=run('W().posts.map(p=>p.platform+":"+p.time)');
 assert.ok(times[0].startsWith('ig:'));
 assert.ok(times[3].startsWith('igs:'));
 assert.ok(run('W().posts[3].time')<run('W().posts[0].time'));
 const h=run('allView(W())');
 assert.ok(h.includes('총 7개'));
 // v84 전체 차례: #1 인스타 → #2 커뮤 → #3 X → #5·#6 은행 거래 → #7 인스스 (통장 잔액 카드 #4는 전체에서 빠진다)
 assert.deepEqual(nos(h),[1,2,3,5,6,7]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['ig','cm','x','bank','bank','igs']);
 assert.deepEqual(kinds(h).map(k=>k[1]),['post','post','post','banktx','banktx','post']);
 assert.ok(!h.includes('data-all-bankacc'),'전체 모아보기에는 통장 카드가 없다');
 const cs=cards(h);
 assert.ok(plain(cs[0]).includes('#1 Instagram @yuha.zip 2030. 11. 23.'));
 assert.ok(plain(cs[0]).includes('오늘 유니폼 공개했어요'));
 assert.ok(plain(cs[0]).includes('사진 1장')&&plain(cs[0]).includes('좋아요 128'));
 assert.ok(plain(cs[1]).includes('#2 커뮤니티 루나팬 2030. 11. 10.'));
 assert.ok(plain(cs[1]).includes('유하님 유니폼 미쳤다')&&plain(cs[1]).includes('추천 48')&&plain(cs[1]).includes('댓글 1'));
 assert.ok(plain(cs[2]).includes('#3 X @seojun 2030. 11. 20.'));
 assert.ok(plain(cs[2]).includes('리트윗 45')&&plain(cs[2]).includes('조회 12,000'));
 // 은행: 전체에서는 거래 카드(금액·메모·날짜)만 — #5 14:20 → #6 09:00
 assert.ok(plain(cs[3]).includes('#5 은행 생활비 통장 2030. 11. 21. 14:20'));
 assert.ok(plain(cs[3]).includes('스타벅스')&&plain(cs[3]).includes('-6,500원'));
 assert.ok(cs[3].includes('all-amt all-out')&&plain(cs[3]).includes('아아, 딸기라떼'));
 assert.ok(plain(cs[4]).includes('#6 은행 생활비 통장 2030. 11. 21. 09:00'));
 assert.ok(plain(cs[4]).includes('구단 급여')&&plain(cs[4]).includes('+2,400,000원')&&plain(cs[4]).includes('11월 월급'));
 assert.ok(cs[4].includes('all-amt all-in'));
 assert.ok(plain(cs[5]).includes('#7 인스스 @yuha.zip 2030. 11. 1.'));
 // 등록 번호(seq): 게시물 1·2·3 → 은행 통장 4·거래 5·6 → 인스스 7
 assert.deepEqual(J(run,'W().posts.map(p=>p.seq)'),[1,2,3,7]);
 assert.deepEqual(J(run,'W().bank.accounts.map(a=>a.seq)'),[4]);
 assert.deepEqual(J(run,'W().bank.txns.map(t=>t.seq)'),[5,6]);
 assert.equal(run('W().seq'),7);
 // 새 글을 더 올리면 맨 뒤(#8)에 붙는다 — 날짜가 아무리 예전이어도.
 add(run,`@: Instagram | yuha.zip\n**작성일** 2029-01-01 09:00\n\n한참 예전 날짜의 새 글`);
 assert.deepEqual(nos(run('allView(W())')),[1,2,3,5,6,7,8]);
 assert.deepEqual(kinds(run('allView(W())')).pop(),['ig','post',run('W().posts[4].id')]);
});

test('최근 등록순 N→1 토글은 순서만 거꾸로 뒤집고 등록 번호(#N)는 그대로 남는다',()=>{
 const {run}=fixture();
 seedMain(run);
 // v83: 정렬 알약은 날짜순·최신순·등록순 3개(등록 모드에서는 등록순이 켜짐)
 const pills=run('allView(W())');
 assert.ok(pills.includes("ui.allSort='date_asc';render()"));
 assert.ok(pills.includes("ui.allSort='date_desc';render()"));
 assert.ok(pills.includes("ui.allSort='asc';render()"));
 assert.ok(pills.includes('class="on" aria-pressed="true" data-sort="asc" onclick="ui.allSort=\'asc\';render()">등록순</button>'));
 // 예전 등록 역순('desc')도 순서만 거꾸로 뒤집고 등록 번호(#N)는 그대로 남긴다
 run("ui.allSort='desc'");
 const h=run('allView(W())');
 assert.deepEqual(nos(h),[7,6,5,3,2,1]);
 assert.deepEqual(kinds(h).map(k=>k[0]),['igs','bank','bank','x','cm','ig']);
 // 되돌리면 다시 1→7(전체라 통장 카드 #4는 빠진다)
 run("ui.allSort='asc'");
 assert.deepEqual(nos(run('allView(W())')),[1,2,3,5,6,7]);
});

test('예전 게시물(upload·seq가 없는 글)은 등록순에서는 w.posts 배열 차례를 그대로 지키고, 날짜순에서는 우주 안 날짜(p.time)로 정렬한다',()=>{
 const {run}=fixture();
 // upload 기록·seq가 없는 예전 데이터: 배열 차례와 p.time 차례가 반대
 run(`W().posts=[
  {id:'old1',platform:'ig',author:'yuha.zip',body:'배열 첫째 · 날짜는 가장 늦음',imgs:[],comments:[],likes:0,time:${Date.UTC(2030,11,31)}},
  {id:'old2',platform:'x',author:'seojun',body:'배열 둘째 · 날짜는 중간',imgs:[],comments:[],likes:0,time:${Date.UTC(2030,5,1)}},
  {id:'old3',platform:'cm',author:'루나팬',title:'배열 셋째 · 날짜는 가장 빠름',body:'본문',imgs:[],comments:[],likes:0,time:${Date.UTC(2029,0,1)}}
 ]`);
 // v83 날짜순: old3(2029) → old2(2030-06) → old1(2030-12), #N은 등록 번호 그대로
 run("ui.allSort='date_asc'");
 let h=run('allView(W())');
 assert.deepEqual(nos(h),[3,2,1]);
 assert.deepEqual(kinds(h).map(k=>k[2]),['old3','old2','old1']);
 // 등록순에서는 배열 차례 그대로
 run("ui.allSort='asc'");
 h=run('allView(W())');
 assert.deepEqual(nos(h),[1,2,3]);
 assert.deepEqual(kinds(h).map(k=>k[2]),['old1','old2','old3']);
});

/* ---------- 3. 플랫폼 필터 칩 ---------- */

test('플랫폼 칩(전체·인스타·인스스·커뮤니티·에타·X·유튜브·M스포츠·은행)이 그 플랫폼 글만 골라 보여 준다',()=>{
 const {run}=fixture();
 for(const k of Object.keys(BLOCKS))add(run,BLOCKS[k]);
 const all=run('allView(W())');
 assert.ok(all.includes('총 11개'));
 // 칩 10개(v82에서 DM 추가)가 이 차례대로 한 줄에 있다
 assert.deepEqual([...all.matchAll(/data-chip="([^"]+)"[^>]*>([^<]+)<\/button>/g)].map(m=>[m[1],m[2]]),
  [['all','전체'],['ig','인스타'],['igs','인스스'],['cm','커뮤니티'],['eta','에타'],['x','X'],['yt','유튜브'],['ms','M스포츠'],['bank','은행'],['dm','DM']]);
 assert.match(all,/class="chips all-chips"/);
 // 전체 차례(v84): 인스타 → 커뮤 → X → 은행 거래2 → 인스스 → 에타 → 유튜브 영상 → 유튜브 커뮤니티 → M스포츠 (통장 잔액 #4는 빠진다)
 assert.deepEqual(kinds(all).map(k=>k[0]),['ig','cm','x','bank','bank','igs','eta','yt','ytc','ms']);
 assert.deepEqual(nos(all),[1,2,3,5,6,7,8,9,10,11]);
 assert.equal(kinds(all).length,10,'전체에는 통장 카드를 뺀 10장');
 assert.ok(!all.includes('data-all-bankacc'));
 const pick=chip=>{run(`ui.allPlat=${JSON.stringify(chip)}`);return run('allView(W())')};
 assert.deepEqual(kinds(pick('ig')).map(k=>k[0]),['ig']);
 assert.deepEqual(nos(pick('ig')),[1]);
 assert.deepEqual(kinds(pick('igs')).map(k=>k[0]),['igs']);
 assert.deepEqual(kinds(pick('cm')).map(k=>k[0]),['cm']);
 assert.deepEqual(kinds(pick('eta')).map(k=>k[0]),['eta']);
 assert.deepEqual(kinds(pick('x')).map(k=>k[0]),['x']);
 // 유튜브 칩은 유튜브 영상(yt)과 유튜브 커뮤니티(ytc)를 함께 보여 준다
 assert.deepEqual(kinds(pick('yt')).map(k=>k[0]),['yt','ytc']);
 assert.deepEqual(nos(pick('yt')),[9,10]);
 assert.deepEqual(kinds(pick('ms')).map(k=>k[0]),['ms']);
 // 은행 칩은 통장·거래 카드 전부(등록 번호는 필터와 상관없이 그대로)
 const bank=pick('bank');
 assert.deepEqual(kinds(bank).map(k=>k[1]),['bankacc','banktx','banktx']);
 assert.deepEqual(nos(bank),[4,5,6]);
 // 필터를 켜도 정렬 토글은 그대로 먹는다
 run("ui.allSort='desc'");
 assert.deepEqual(nos(run('allView(W())')),[6,5,4]);
 run("ui.allSort='asc';ui.allPlat='all'");
 assert.deepEqual(nos(run('allView(W())')),[1,2,3,5,6,7,8,9,10,11]);
 // 칩에 글이 없으면 친절한 빈 문구
 run(`W().posts=W().posts.filter(p=>p.platform!=='eta');W().posts.forEach(p=>{if(p.seq)delete p.seq});ui.allPlat='eta'`);
 assert.ok(run('allView(W())').includes('이 플랫폼에 등록된 게시물이 없어요.'));
 run("ui.allPlat='all'");
});

/* ---------- 4. 인스스 [질문: ...] 미리보기 ---------- */

test('인스스 [질문: ...] 글은 igMumuView로 그려 대괄호 태그 없이 Q./A.로 미리보기한다',()=>{
 const {run}=fixture();
 // 1) 새로 등록: parse가 이미 무물로 읽는다
 add(run,BLOCKS.IGS);
 let h=run('allView(W())');
 assert.ok(plain(cards(h)[0]).includes('Q. 유하님 유니폼 너무 예뻐요 ㅠㅠ · A. 고마워요 🤍 좋은 꿈 꾸세요'));
 assert.ok(!h.includes('[질문'));
 // 2) 이미 올려 둔 스토리(본문에 [질문: ...] 태그가 글자로 남은 데이터)도 그릴 때만 igMumuView로 변환
 run(`W().posts.push({id:'rawstory',platform:'igs',author:'yuha.zip',body:'[질문: 오늘 뭐 먹지?]\\n\\n라면 먹었어요',imgs:[],comments:[],time:${Date.UTC(2030,10,2)},seq:9});
  W().seq=9;ui.allPlat='igs'`);
 h=run('allView(W())');
 const cs=cards(h);
 assert.equal(cs.length,2);
 assert.ok(plain(cs[1]).includes('Q. 오늘 뭐 먹지? · A. 라면 먹었어요'));
 assert.ok(!h.includes('[질문:'));
 assert.ok(!h.includes('[질문 스티커'));
 // 저장된 데이터는 건드리지 않는다
 assert.equal(run("W().posts.find(p=>p.id==='rawstory').body"),'[질문: 오늘 뭐 먹지?]\n\n라면 먹었어요');
 assert.equal(run("W().posts.find(p=>p.id==='rawstory').mumu"),undefined);
});

/* ---------- 5. 카드 탭 → 원래 앱 화면 ---------- */

test('카드를 누르면 그 글의 원래 화면(인스타 · 인스스 스토리 · 커뮤니티 · 에타 · X · 유튜브 · 유튜브 커뮤니티 · M스포츠 · 은행 통장)으로 바로 이동한다',()=>{
 const {run}=fixture();
 for(const k of Object.keys(BLOCKS))add(run,BLOCKS[k]);
 const id=pl=>run(`W().posts.find(p=>p.platform==='${pl}').id`);
 const acc=run('W().bank.accounts[0].id');
 const tx=run('W().bank.txns[0].id');
 const h=run('allView(W())');
 // 카드마다 자기 글 id·원래 화면으로 가는 onclick이 붙어 있다
 for(const pl of ['ig','cm','x','eta','yt','ytc','ms']){
  const card=cards(h).find(c=>c.includes(`data-all-post="${id(pl)}"`));
  assert.ok(card,`${pl} 카드`);
  assert.ok(card.includes(`onclick="allOpen('post','${id(pl)}')"`),`${pl} onclick`);
 }
 // 은행 거래 카드 → 그 거래가 속한 통장 상세로 (전체 모아보기에는 통장 잔액 카드는 없다)
 const txCard=cards(h).find(c=>c.includes(`data-all-banktx="${tx}"`));
 assert.ok(txCard&&txCard.includes(`onclick="allOpen('bank','${acc}')"`));
 assert.equal(cards(h).find(c=>c.includes(`data-all-bankacc="${acc}"`)),undefined,'전체에서는 통장 카드 숨김');
 // 은행 칩에서만 통장 카드가 보인다
 run("ui.allPlat='bank'");
 const accCard=cards(run('allView(W())')).find(c=>c.includes(`data-all-bankacc="${acc}"`));
 assert.ok(accCard&&accCard.includes(`onclick="allOpen('bank','${acc}')"`));
 run("ui.allPlat='all'");
 const go=s=>JSON.parse(run(`(()=>{ui.tab='all';ui.view=null;ui.story=null;ui.edit=true;ui.arm='p1';${s};return JSON.stringify({tab:ui.tab,view:ui.view||null,story:ui.story||null,edit:ui.edit})})()`));
 // 인스타 게시물 상세
 let r=go(`allOpen('post','${id('ig')}')`);
 assert.equal(r.tab,'ig');assert.deepEqual(r.view,{t:'igpost',id:id('ig')});
 // 커뮤니티 글 상세
 r=go(`allOpen('post','${id('cm')}')`);
 assert.equal(r.tab,'cm');assert.deepEqual(r.view,{id:id('cm')});
 // X 게시 상세
 r=go(`allOpen('post','${id('x')}')`);
 assert.equal(r.tab,'x');assert.deepEqual(r.view,{t:'post',id:id('x')});
 // 에타 글 상세
 r=go(`allOpen('post','${id('eta')}')`);
 assert.equal(r.tab,'eta');assert.deepEqual(r.view,{id:id('eta')});
 // 유튜브 영상 · 커뮤니티 글
 r=go(`allOpen('post','${id('yt')}')`);
 assert.equal(r.tab,'yt');assert.deepEqual(r.view,{t:'vid',id:id('yt')});
 r=go(`allOpen('post','${id('ytc')}')`);
 assert.equal(r.tab,'yt');assert.deepEqual(r.view,{t:'ytc',id:id('ytc')});
 // M스포츠 기사
 r=go(`allOpen('post','${id('ms')}')`);
 assert.equal(r.tab,'ms');assert.deepEqual(r.view,{t:'ms',id:id('ms')});
 // 인스스 스토리는 모아보기 위에 스토리 보기가 뜨고 닫으면 모아보기로 돌아온다
 r=go(`allOpen('post','${id('igs')}')`);
 assert.equal(r.tab,'all');assert.equal(r.view,null);assert.deepEqual(r.story,{a:'yuha.zip',i:0});
 assert.ok(run('storyOv(W())').includes('유하님 유니폼 너무 예뻐요 ㅠㅠ'));
 // 은행 카드 → 그 통장 상세 화면
 r=go(`allOpen('bank','${acc}')`);
 assert.equal(r.tab,'bank');assert.deepEqual(r.view,{t:'bankacc',id:acc});
 assert.equal(r.edit,false);
 // 없는 id는 아무것도 바꾸지 않는다
 r=go("allOpen('post','nope')");
 assert.equal(r.tab,'all');assert.equal(r.view,null);
});

/* ---------- 6. 등록 번호(seq) · 은행 저장 경로 ---------- */

test('새 은행 통장·거래도 nextRegSeq로 등록 번호를 받고, 화면에서 추가하는 통장·거래 저장에도 같은 번호가 붙는다',()=>{
 const {run}=fixture();
 seedMain(run);
 // reg로 등록한 은행 항목: 통장 seq 4, 거래 seq 5·6 (인스타 1 → 커뮤 2 → X 3 다음)
 assert.deepEqual(J(run,'W().bank.accounts.map(a=>a.seq)'),[4]);
 assert.deepEqual(J(run,'W().bank.txns.map(t=>t.seq)'),[5,6]);
 assert.equal(run('W().bank.accounts[0].createdBy'),run('W().uploads.find(u=>u.ids.includes(W().bank.accounts[0].id)).id'));
 // 화면에서 새로 만든 통장·거래도 같은 seq를 매긴다(저장 코드에 nextRegSeq가 들어 있다)
 assert.ok(index_src().includes('const acc=Object.assign({id:uid(),createdAt:Date.now(),seq:nextRegSeq(w)},fields)'));
 assert.ok(index_src().includes('b.txns.push(Object.assign({id:uid(),createdAt:Date.now(),seq:nextRegSeq(w)},fields));'));
 assert.ok(index_src().includes('createdAt:Date.now(),createdBy:up.id,seq:nextRegSeq(w)'));
 assert.ok(index_src().includes('createdAt:Date.now(),addedBy:up.id,seq:nextRegSeq(w)'));
 // nextRegSeq: 기존 게시물 seq가 더 커도 그 다음 번호를 준다
 assert.equal(run(`(()=>{const w={posts:[{seq:41}],bank:{accounts:[{seq:44}],txns:[{seq:46}]}};return nextRegSeq(w)})()`),47);
 assert.equal(run(`(()=>{const w={posts:[{seq:41}],bank:{accounts:[{seq:44}],txns:[{seq:46}]}};nextRegSeq(w);return w.seq})()`),47);
});

/* ---------- 7. 버전 ---------- */

test('서비스워커 캐시는 myverse-cloud-shell-v84, 전체 양식은 v84 기준이다',()=>{
 const {run}=fixture();
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v84';"));
 assert.match(run('FULL_FORM_TEXT'),/\[MYVERSE 일괄 등록 전체 양식 \(v84 기준\)\]/);
});
