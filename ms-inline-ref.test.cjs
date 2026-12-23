const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X·커뮤니티·에타 본문 속 `[기사: 제목]`·`[M스포츠: 제목/ID]` 기사 카드 — v58
const INTERVIEW_TITLE_DOTS='좋아하는 마음을 기록하다...루나 아카이브 운영자가 말하는 팬과 야구';
const TWEET_BODY='베이스볼데일리와 진행한 인터뷰가 공개되었습니다.\n\n루나 아카이브를 시작하게 된 계기와 운영에 관한 이야기를 담았습니다.\n\n감사합니다.\n\n[기사: 좋아하는 마음을 기록하다…루나 아카이브 운영자가 말하는 팬과 야구]';
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 const posts=[
  {id:'ms1',platform:'ms',msKey:'bruins-opening',outlet:'브루인스 스포츠',author:'정하늘',title:'아렌 브루인스, 홈 개막전 승리',body:'연장 끝에 승리했다. [이미지 1: 관중석]',views:120,comments:[],time:5},
  {id:'ms2',platform:'ms',msKey:'luna-trade',outlet:'루나 타임스',author:'서윤',title:'루나 래빗츠, 마무리 투수 영입',body:'계약 기간은 2년이다.',views:40,comments:[],time:6},
  {id:'ms3',platform:'ms',msKey:'luna-interview',outlet:'베이스볼데일리',author:'한서진',title:INTERVIEW_TITLE_DOTS,body:'인터뷰 본문이다.',views:210,comments:[],time:7},
  {id:'ms4',platform:'ms',msKey:'luna-season',outlet:'루나 타임스',author:'서윤',title:'루나 래빗츠, 창단 첫 우승…팬들과 함께한 밤',body:'우승 본문.',views:90,comments:[],time:8},
  {id:'x1',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:TWEET_BODY,time:9,comments:[],imgs:[],likes:12846,rt:4826,views:684621},
  {id:'cm1',platform:'cm',author:'아렌팬',title:'개막전 기사 공유',body:'경기 못 보신 분들 여기 기사 있어요.\n[기사: 아렌 브루인스, 홈 개막전 승리]',imgs:[],comments:[],time:4,club:''},
  {id:'eta1',platform:'eta',author:'익명',title:'중간고사 기간 도서관 자리',board:'자유게시판',body:'오늘도 만석이다.',likes:12,scrap:3,imgs:[],comments:[],time:3}
 ];
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(posts)},accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],dms:[],msPress:[],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='x';ui.view=null;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,elements,field};
}
const js=value=>JSON.stringify(value);
const pvWarnsOf=(run,block)=>JSON.parse(run(`(()=>{const p=parse(${js(block)});const pw={...W(),posts:[...W().posts]};return JSON.stringify(pvWarns(W(),p,pw,W().posts))})()`));

test('이미 저장된 X 트윗의 [기사: 제목] 태그가 본문에서 사라지고 말줄임표가 달라도 기사 카드로 연결된다',()=>{
 const {run}=fixture();
 const tl=run(`xView(W())`);
 assert.doesNotMatch(tl,/\[기사/);
 assert.ok(tl.includes('베이스볼데일리와 진행한 인터뷰가 공개되었습니다.'));
 assert.ok(tl.includes('루나 아카이브를 시작하게 된 계기와 운영에 관한 이야기를 담았습니다.'));
 assert.ok(tl.includes('감사합니다.'));
 assert.ok(tl.includes('M스포츠 · 베이스볼데일리'),tl.slice(0,1200));
 assert.ok(tl.includes(INTERVIEW_TITLE_DOTS));
 assert.match(tl,/msOpen\('ms3',true\)/);
 assert.ok(tl.indexOf('감사합니다.')<tl.indexOf('class=ms-ref'),'기사 카드는 본문 아래에 붙어야 해요');
 // 반대 방향: 기사 제목은 `…`, 태그는 `...`
 run(`globalThis.__p={id:'p2',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:${js('우승 소식이에요.\n[기사: 루나 래빗츠, 창단 첫 우승...팬들과 함께한 밤]')},time:10,comments:[],imgs:[]};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const p2=run(`globalThis.__h`);
 assert.doesNotMatch(p2,/\[기사/);
 assert.match(p2,/msOpen\('ms4',true\)/);
 // 제목 일부만 적어도 찾고, 띄어쓰기가 달라도 찾는다
 assert.equal(run(`!!msArticleHit(W(),'좋아하는 마음을 기록하다…루나 아카이브')`),true);
 assert.equal(run(`!!msArticleHit(W(),'루나래빗츠, 마무리 투수 영입')`),true);
 assert.equal(run(`!!msArticleHit(W(),'luna-interview')`),true);
});

test('X 타임라인의 기사 카드는 event.stopPropagation으로 트윗을 열지 않고 기사 상세를 연다',()=>{
 const {run}=fixture();
 const tl=run(`xView(W())`);
 assert.ok(tl.includes(`onclick="event.stopPropagation();msOpen('ms3',true)"`));
 // 타임라인에는 바깥 트윗 클릭이 있어도 기사 카드가 먼저 멈춘다
 assert.match(tl,/onclick="ui\.view=\{t:'post',id:'x1'\};render\(\)"/);
 run(`ui.tab='x';ui.view=null;msOpen('ms3',true)`);
 assert.equal(run('ui.tab'),'ms');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'ms',id:'ms3'});
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.msBack)')),{tab:'x',view:null});
 // 게시 상세로 들어가 있으면 뒤로 가기가 그 트윗으로 돌아온다
 run(`ui.tab='x';ui.view={t:'post',id:'x1'};msOpen('ms3',true)`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.msBack)')),{tab:'x',view:{t:'post',id:'x1'}});
});

test('기존 기사 | ID 참조와 본문 [기사: 제목]이 같은 기사를 가리키면 카드는 한 번만 그린다',()=>{
 const {run}=fixture();
 run(`globalThis.__p={id:'x2',platform:'x',author:'ballpark.fan',body:${js('기사 공유해요.\n[기사: 아렌 브루인스, 홈 개막전 승리]')},time:11,comments:[],imgs:[],msRefs:['bruins-opening']}`);
 const h=run(`xp(W(),globalThis.__p,1)`);
 assert.equal((h.match(/class=ms-ref/g)||[]).length,1,h);
 assert.equal((h.match(/msOpen\('ms1',true\)/g)||[]).length,1);
 assert.doesNotMatch(h,/\[기사/);
 // 본문에 같은 기사를 가리키는 태그가 두 번 나와도 하나만
 run(`globalThis.__p.body=${js('[기사: 아렌 브루인스, 홈 개막전 승리]\n[기사: bruins-opening]')};globalThis.__h=xp(W(),globalThis.__p,1)`);
 assert.equal((run(`globalThis.__h`).match(/class=ms-ref/g)||[]).length,1);
 // 기존 기사 | ID만 있는 글은 그대로 버튼 카드가 된다
 run(`FP('eta1').msRefs=['bruins-opening']`);
 assert.equal(run(`msRefs(W(),FP('eta1')).includes("msOpen('ms1',true)")`),true);
});

test('없는 기사를 가리키는 [기사: …] 태그는 원문 대신 열람 불가 카드로 남고 오류가 나지 않는다',()=>{
 const {run}=fixture();
 run(`globalThis.__p={id:'x3',platform:'x',author:'luna_archive',body:${js('오늘 기사 봤어요.\n[기사: 존재하지 않는 기사 제목]')},time:12,comments:[],imgs:[]}`);
 const h=run(`xp(W(),globalThis.__p,1)`);
 assert.doesNotMatch(h,/\[기사/);
 assert.match(h,/기사 열람 불가/);
 assert.ok(h.includes('존재하지 않는 기사 제목'));
 assert.match(h,/오늘 기사 봤어요\./);
 // 문장 사이에 들어간 태그도 지우고 카드로 보여 준다
 run(`globalThis.__p={id:'x4',platform:'x',author:'luna_archive',body:${js('오늘 [기사: 루나 래빗츠, 마무리 투수 영입] 기사 봤어')},time:13,comments:[],imgs:[]}`);
 const inline=run(`xp(W(),globalThis.__p,1)`);
 assert.doesNotMatch(inline,/\[기사/);
 assert.match(inline,/오늘 기사 봤어/);
 assert.match(inline,/msOpen\('ms2',true\)/);
 // 닫히지 않은 대괄호 태그는 원문 그대로 두고 오류가 나지 않는다
 run(`globalThis.__p={id:'x5',platform:'x',author:'luna_archive',body:${js('오늘 기사\n[기사: 닫히지 않은 태그')},time:14,comments:[],imgs:[]}`);
 const open=run(`xp(W(),globalThis.__p,1)`);
 assert.match(open,/\[기사: 닫히지 않은 태그/);
});

test('커뮤니티·에타 상세에서도 [기사: 제목] 태그가 기사 카드로 바뀌고 없는 기사는 열람 불가로 남는다',()=>{
 const {run}=fixture();
 run(`ui.view={t:'cm',id:'cm1'};globalThis.__cm=cmView(W())`);
 const cm=run(`globalThis.__cm`);
 assert.doesNotMatch(cm,/\[기사/);
 assert.ok(cm.includes('M스포츠 · 브루인스 스포츠'));
 assert.match(cm,/epGoMs\('ms1'\)/);
 assert.ok(cm.indexOf('경기 못 보신 분들 여기 기사 있어요.')<cm.indexOf('class=ep-card'));
 // 에타 상세
 run(`FP('eta1').body=${js('오늘도 만석이다.\n[기사: 아렌 브루인스, 홈 개막전 승리]')}`);
 const eta=run(`etaPostView(W(),FP('eta1'))`);
 assert.doesNotMatch(eta,/\[기사/);
 assert.match(eta,/epGoMs\('ms1'\)/);
 assert.ok(eta.indexOf('오늘도 만석이다.')<eta.indexOf('class=ep-card'));
 // 에타 목록 미리보기에는 태그 원문이 남지 않는다
 run(`FP('eta1').body=${js('오늘도 만석이다.\n[기사: 없는 기사]')}`);
 const row=run(`etaRow(W(),FP('eta1'))`);
 assert.doesNotMatch(row,/\[기사/);
 assert.ok(row.includes('오늘도 만석이다.'));
 // 연결되지 않은 태그는 상세에서 열람 불가 카드로
 const miss=run(`etaPostView(W(),FP('eta1'))`);
 assert.doesNotMatch(miss,/\[기사/);
 assert.match(miss,/기사 열람 불가/);
 assert.ok(miss.includes('없는 기사'));
 // p.msRefs와 본문 태그가 같은 기사를 가리키면 상세에서 카드가 겹치지 않는다
 run(`FP('cm1').msRefs=['bruins-opening'];globalThis.__cm2=cmView(W())`);
 const cm2=run(`globalThis.__cm2`);
 assert.equal((cm2.match(/class=ep-card /g)||[]).length,1);
 assert.equal((cm2.match(/msOpen\('ms1',true\)/g)||[]).length,0);
});

test('일괄 등록 파서는 X·커뮤니티·에타 블록의 [기사: 제목]·[M스포츠: 제목/ID] 줄을 유지하고 미리보기에서 연결 여부를 알려 준다',()=>{
 const {run}=fixture();
 const xBlock='@: X | 루나 아카이브 (@luna_archive)\n**작성일** 2026-12-23 21:50\n베이스볼데일리 인터뷰가 공개되었습니다.\n[기사: 좋아하는 마음을 기록하다…루나 아카이브 운영자가 말하는 팬과 야구]';
 const xb=JSON.parse(run(`JSON.stringify(parse(${js(xBlock)}))`));
 assert.equal(xb.bad,undefined);
 assert.equal(xb.platform,'x');
 assert.equal(xb.author,'luna_archive');
 assert.equal(xb.authorNick,'루나 아카이브');
 assert.ok(xb.body.includes('[기사: 좋아하는 마음을 기록하다…루나 아카이브 운영자가 말하는 팬과 야구]'));
 assert.deepEqual(xb.warns||[],[]);
 assert.deepEqual(pvWarnsOf(run,xBlock),[]);
 const cmBlock='@: **커뮤니티**\n**작성일** 2026-12-23 21:40\n**개막전 기사 공유**\n작성자 | **아렌팬**\n경기 못 보신 분들 여기 기사 있어요.\n[M스포츠: 아렌 브루인스, 홈 개막전 승리]';
 const cb=JSON.parse(run(`JSON.stringify(parse(${js(cmBlock)}))`));
 assert.equal(cb.bad,undefined);
 assert.equal(cb.platform,'cm');
 assert.ok(cb.body.includes('[M스포츠: 아렌 브루인스, 홈 개막전 승리]'));
 assert.deepEqual(cb.warns||[],[]);
 assert.deepEqual(pvWarnsOf(run,cmBlock),[]);
 const etaBlock='@: 에타 | 자유게시판\n**작성일** 2026-12-23 21:41\n**기사 공유**\n작성자 | **익명**\n여기 기사 있어요.\n[M스포츠: luna-interview]';
 const eb=JSON.parse(run(`JSON.stringify(parse(${js(etaBlock)}))`));
 assert.equal(eb.bad,undefined);
 assert.equal(eb.platform,'eta');
 assert.equal(eb.title,'기사 공유');
 assert.ok(eb.body.includes('[M스포츠: luna-interview]'));
 assert.deepEqual(eb.warns||[],[]);
 assert.deepEqual(pvWarnsOf(run,etaBlock),[]);
 // 없는 기사를 가리키면 미리보기에서 경고한다
 const missing=JSON.parse(run(`JSON.stringify(parse(${js('@: X | luna_archive\n**작성일** 2026-12-23 21:50\n오늘 기사.\n[기사: 세상에 없는 기사 제목]')}))`));
 assert.deepEqual(missing.warns||[],[]);
 const warn=pvWarnsOf(run,'@: X | luna_archive\n**작성일** 2026-12-23 21:50\n오늘 기사.\n[기사: 세상에 없는 기사 제목]');
 assert.ok(warn.some(x=>x.includes('[기사: 세상에 없는 기사 제목]')&&x.includes('열람 불가')),warn.join(' / '));
 // 닫히지 않은 태그는 양식 경고로 짚어 준다
 const open=JSON.parse(run(`JSON.stringify(parse(${js('@: X | luna_archive\n**작성일** 2026-12-23 21:50\n오늘 기사.\n[기사: 닫히지 않은 태그')}).warns||[])`));
 assert.ok(open.some(x=>x.includes('대괄호가 닫히지 않아')),open.join(' / '));
 // 같은 배치에 M스포츠 기사가 있으면 미리보기에서도 연결된다
 const batch='@: **M SPORTS | 베이스볼데일리 | 한서진**\n**기사 ID** luna-interview\n**제목** '+INTERVIEW_TITLE_DOTS+'\n**입력** 2026-12-23 20:00\n**본문**\n인터뷰 본문이다.\n\n---\n\n'+xBlock;
 const ps=JSON.parse(run(`(()=>{const blocks=splitBlocks(${js(batch)});const parsed=blocks.map(parse);const b=parsed.map((p,i)=>({...p,id:'pv'+i,time:postNow(W())})).filter(p=>!p.bad);const pw={...W(),posts:[...b,...W().posts]};return JSON.stringify(pvWarns(W(),parsed[1],pw,b))})()`));
 assert.deepEqual(ps,[]);
});

test('일괄 등록한 X 글도 본문의 [기사: 제목] 태그가 기사 카드로 렌더링된다',()=>{
 const {run}=fixture();
 const block='@: X | 루나 아카이브 (@luna_archive)\n**작성일** 2026-12-23 21:50\n베이스볼데일리 인터뷰가 공개되었습니다.\n[기사: 좋아하는 마음을 기록하다…루나 아카이브 운영자가 말하는 팬과 야구]';
 run(`reg(W(),[${js(block)}],postNow(W()),'테스트')`);
 const p=JSON.parse(run(`JSON.stringify(vis(W(),'x').find(x=>x.body.includes('[기사:')))`));
 assert.ok(p&&p.body.includes('[기사:'),'저장된 본문에는 태그가 그대로 남아 나중에 기사가 올라와도 연결돼야 해요');
 const tl=run(`xView(W())`);
 assert.doesNotMatch(tl,/\[기사/);
 assert.match(tl,/msOpen\('ms3',true\)/);
});

test('FULL_FORM_TEXT(v58)와 관리 탭 도움말에 X·커뮤니티·에타 본문 기사 태그 안내가 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v61 기준\)\]/);
 assert.ok(form.includes('X·커뮤니티·에타 본문에 [기사: 기사 제목] 또는 [M스포츠: 기사ID] 태그'));
 const admin=run('adminView(W())');
 assert.ok(admin.includes('[기사: 기사 제목]'));
 assert.ok(admin.includes('본문에 <code>[기사: 기사 제목]</code>'));
});
