const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{clearComposer(){},focusReply(){},back(){}},alert(){},document:{getElementById:id=>elements[id]||null}});
 vm.runInContext(app,ctx);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const run=c=>vm.runInContext(c,ctx);
 run(`const w=mkWorld('테스트');w.id='world-a';S={cur:w.id,worlds:[w]};save=()=>{};render=()=>{};`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,field};
}
const BLOCK=`@: 에타 | 자유게시판

**중간고사 기간 도서관 자리**

작성자 | **익명** [인물: writer]

오늘도 만석이다.
[이미지 1: 열람실]

**공감** 12 | **스크랩** 3

**댓글**
**익명** 이건 좀 심하네
ㄴ **익명2** 공감합니다
**익명** [인물: writer] 글쓴이입니다
**익명** [인물: fan-a] 같은 사람
**익명** [인물: fan-a] 또 같은 사람`;
test('에타 헤더 별칭·게시판·제목·작성자·공감/스크랩·이미지·댓글 파싱',()=>{
 const {run}=fixture();
 for(const [head,board] of [['@: 에타 | 자유게시판','자유게시판'],['@: 에브리타임','자유게시판'],['@: eta | 비밀게시판','비밀게시판'],['@: **에타 | 정보게시판**','정보게시판'],['@: everytime | 연애게시판','연애게시판']]){
  const src=`${head}\n\n**제목**\n\n작성자 | **익명**\n\n본문 [이미지 1: 사진]\n\n**공감** 12 | **스크랩** 3\n\n**댓글**\n**익명** 댓글\nㄴ **익명2** 답글`;
  const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
  assert.equal(p.bad,undefined,head);
  assert.equal(p.platform,'eta',head);
  assert.equal(p.board,board,head);
  assert.equal(p.title,'제목',head);
  assert.equal(p.author,'익명',head);
  assert.equal(p.likes,12,head);
  assert.equal(p.scrap,3,head);
  assert.equal(p.imgs.length,1,head);
  assert.match(p.body,/\[이미지 1: 사진\]/,head);
  assert.deepEqual(p.comments.map(c=>c.re),[-1,0],head);
 }
 const one=JSON.parse(run(`JSON.stringify(parse('@: 에타 | 자유게시판\\n\\n**공감만**\\n\\n작성자 | **하늘**\\n\\n**공감** 7\\n\\n본문'))`));
 assert.equal(one.likes,7);assert.equal(one.scrap,0);assert.equal(one.author,'하늘');
 const empty=JSON.parse(run(`JSON.stringify(parse('${BLOCK.replace(/\n/g,'\\n')}'))`));
 assert.equal(empty.etaPerson,'writer');
 assert.equal(empty.comments[2].etaPerson,'writer');
 assert.equal(empty.comments[3].etaPerson,'fan-a');
});
test('에타 블록은 앞 게시물에 붙지 않고 한 블록으로 나뉨',()=>{
 const {run,ctx}=fixture();
 ctx.text='@: 커뮤니티\n\n**앞 글**\n\n작성자 | **하늘**\n\n본문\n\n---\n\n@: 에타\n\n**에타 글**\n\n작성자 | **익명**\n\n본문';
 const blocks=JSON.parse(run('JSON.stringify(splitBlocks(text))'));
 assert.equal(blocks.length,2,JSON.stringify(blocks));
 assert.equal(JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(blocks[1])}))`)).platform,'eta');
});
test('에타 댓글은 익명 번호와 글쓴이 배지로 표시',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const labels=JSON.parse(run('JSON.stringify(etaLabels(W().posts[0]))'));
 assert.deepEqual(labels.map(l=>l.label),['익명1','익명2','글쓴이','익명3','익명3']);
 assert.deepEqual(labels.map(l=>l.op),[false,false,true,false,false]);
 run(`ui.view={id:W().posts[0].id}`);
 const html=run('etaView(W())');
 assert.match(html,/글쓴이/);
 assert.match(html,/익명1/);
 assert.match(html,/eta-like/);
 assert.match(html,/댓글 일괄 추가/);
 assert.match(html,/익명으로 올라갑니다/);
});
test('작성자를 글쓴이라고 적은 에타 댓글·대댓글은 [인물] 없이도 빨간 글쓴이 배지',()=>{
 const {run}=fixture();
 const src='@: 에타 | 자유게시판\n\n**글쓴이 표시**\n\n작성자 | **익명**\n\n본문\n\n**댓글**\n**익명** 첫 댓글\n**글쓴이** 내가 쓴 댓글\nㄴ **글쓴이** 내가 쓴 대댓글\nㄴ **익명2** 남의 대댓글';
 run(`reg(W(),[${JSON.stringify(src)}],postNow(W()),'t')`);
 const labels=JSON.parse(run('JSON.stringify(etaLabels(W().posts[0]))'));
 assert.deepEqual(labels.map(l=>l.label),['익명1','글쓴이','글쓴이','익명2']);
 assert.deepEqual(labels.map(l=>l.op),[false,true,true,false]);
 // 저장 단계에서도 op가 남아, 나중에 수정·합쳐도 배지가 유지된다.
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().posts[0].comments.map(c=>!!c.op))')),[false,true,true,false]);
 run(`ui.view={id:W().posts[0].id}`);
 const html=run('etaView(W())');
 assert.equal((html.match(/<span class="op">글쓴이<\/span>/g)||[]).length,2);
 assert.doesNotMatch(html,/class="who">글쓴이/);
});
test('에타 댓글 일괄 추가에서도 글쓴이 작성자는 글쓴이 배지로 저장',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const add='@: 댓글 추가 | 에타 | 중간고사 기간 도서관 자리\n**글쓴이** 글쓴이가 덧붙임\nㄴ **글쓴이** 대댓글도';
 const res=JSON.parse(run(`JSON.stringify(reg(W(),[${JSON.stringify(add)}],postNow(W()),'ca'))`));
 assert.equal(res.errors,undefined);
 const tail=JSON.parse(run('JSON.stringify(W().posts[0].comments.slice(-2).map(c=>[c.a,!!c.op]))'));
 assert.deepEqual(tail,[['글쓴이',true],['글쓴이',true]]);
 const labels=JSON.parse(run('JSON.stringify(etaLabels(W().posts[0]))'));
 assert.deepEqual(labels.slice(-2).map(l=>[l.label,l.op]),[['글쓴이',true],['글쓴이',true]]);
});
test('에타 상세: 상단 수정 버튼으로 수정 모드를 켜고, 하단 플로팅 +·✎는 숨긴다',()=>{
 const {run}=fixture();
 // 목록 화면의 플로팅 버튼은 그대로 두고, 에타 상세에서만 CSS로 숨긴다.
 assert.match(fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),/main\.eta-detail~button\.fab\{display:none\}/);
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 assert.doesNotMatch(run('etaView(W())'),/eta-detail/);
 run(`ui.view={id:W().posts[0].id}`);
 const html=run('etaView(W())');
 assert.match(html,/^<main class="eta eta-detail">/);
 assert.match(html,/aria-label=수정 aria-pressed="false"/);
 assert.match(html,/onclick="ui.edit=!ui.edit;render\(\)"/);
 assert.match(html,/댓글 일괄 추가/);
 assert.match(html,/익명으로 올라갑니다/);
 assert.match(html,/등록<\/button>/);
 assert.match(html,/<\/main>$/);
 run('ui.edit=1');
 assert.match(run('etaView(W())'),/aria-label=수정 aria-pressed="true" style="color:var\(--eta-ac\)"/);
 run('ui.edit=0');
});
test('에타 탭: 전체+7개 기본 게시판과 커스텀 게시판, 핫게시판 필터',()=>{
 const {run}=fixture();
 const a=`@: 에타 | 졸업생게시판\n\n**졸업생 글**\n\n작성자 | **익명**\n\n본문`;
 const b=`@: 에타 | 자유게시판\n\n**공감 많은 글**\n\n작성자 | **익명**\n\n**공감** 12\n\n본문`;
 const c=`@: 에타 | 연애게시판\n\n**연애 글**\n\n작성자 | **익명**\n\n본문`;
 run(`reg(W(),[${JSON.stringify(a)},${JSON.stringify(b)},${JSON.stringify(c)}],postNow(W()),'t')`);
 const boards=JSON.parse(run('JSON.stringify(etaBoards(W()))'));
 assert.deepEqual(boards,['자유게시판','비밀게시판','새내기게시판','학과게시판','연애게시판','정보게시판','핫게시판','졸업생게시판']);
 const list=run('etaView(W())');
 for(const name of ['전체','자유게시판','비밀게시판','새내기게시판','학과게시판','연애게시판','정보게시판','핫게시판','졸업생게시판'])assert.match(list,new RegExp(name));
 assert.match(list,/공감 많은 글/);
 assert.match(list,/HOT/);
 assert.match(list,/class=eta-tabs/);
 run(`ui.ef='핫게시판'`);
 const hot=run('etaView(W())');
 assert.match(hot,/공감 많은 글/);
 assert.doesNotMatch(hot,/졸업생 글|연애 글/);
 run(`ui.ef='졸업생게시판'`);
 assert.match(run('etaView(W())'),/졸업생 글/);
 assert.doesNotMatch(run('etaView(W())'),/공감 많은 글/);
});
test('에타 공감·스크랩 토글, 계정 없이 익명 댓글 작성',()=>{
 const {run,field}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const id=run('W().posts[0].id');
 assert.equal(run('etaLikes(W(),W().posts[0])'),12);
 run(`etaLike('${id}')`);
 assert.equal(run('etaLikes(W(),W().posts[0])'),13);
 run(`etaLike('${id}')`);
 assert.equal(run('etaLikes(W(),W().posts[0])'),12);
 run(`etaScrap('${id}')`);
 assert.equal(run('etaScraps(W(),W().posts[0])'),4);
 field('cx_t','새 댓글입니다');
 run(`sendCm('${id}','eta')`);
 assert.equal(run('W().posts[0].comments.length'),6);
 assert.equal(run('W().posts[0].comments[5].a'),'익명');
 assert.equal(run(`W().posts[0].comments[5].re`),-1);
 assert.equal(run('W().accounts.length'),0);
 assert.equal(run('W().posts[0].author'),'익명');
});
test('에타 댓글 일괄 추가: @: 댓글 추가 | 에타 | 제목',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const add=`@: 댓글 추가 | 에타 | 중간고사 기간 도서관 자리\n**익명** 덧붙임\nㄴ **익명2** 답글`;
 const res=JSON.parse(run(`JSON.stringify(reg(W(),[${JSON.stringify(add)}],postNow(W()),'ca'))`));
 assert.equal(res.errors,undefined);
 assert.equal(run('W().posts[0].comments.length'),7);
 assert.equal(run('W().posts[0].comments[6].a'),'익명2');
 assert.equal(run('W().posts.length'),1);
});
test('이야기 연동: [에타: 제목]·[에브리타임: 글 ID] 카드, 삽입 피커, 열고 복귀',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const id=run('W().posts[0].id');
 const ep=`EP.01 | 테스트\n2027년 1월 1일 · 서울\n\n@: 나레이션\n[에타: 중간고사 기간 도서관 자리]\n[에브리타임: ${id}]\n[에타: 없는 글]`;
 run(`reg(W(),[${JSON.stringify(ep)}],postNow(W()),'ep')`);
 const body=run('W().episodes[0].body');
 assert.ok(body.includes(`{{eta:${id}}}`),body);
 assert.ok(body.includes('[에타: 없는 글]'),body);
 const html=run(`epRender(W().episodes[0].body,(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(html,/에타 · 자유게시판/);
 assert.match(html,/epGoEta/);
 assert.doesNotMatch(run(`epCard(W(),'${id}',false,'eta')`),/삭제된/);
 assert.match(run('epPickItem(W().posts[0])'),/epInsertCard\('[^']+','eta'\)/);
 assert.match(run('epPickTabs()'),/에타/);
 run(`ui.tab='story';ui.view={t:'ep',id:W().episodes[0].id};epGoEta('${id}')`);
 assert.equal(run('ui.tab'),'eta');
 assert.equal(run('ui.view.id'),id);
 assert.equal(run('ui.epBack.ep'),run('W().episodes[0].id'));
 assert.match(run('etaView(W())'),/중간고사 기간 도서관 자리/);
});
test('에타 새 글: 등록하면 안 읽은 글·댓글 N 배지가 뜨고, 글을 열면 사라진다',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const id=run('W().posts[0].id');
 assert.equal(run('W().posts[0].unread'),true);
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().posts[0].comments.map(c=>!!c.unread))')),[true,true,true,true,true]);
 const list=run('etaView(W())');
 assert.ok(list.includes('<div class=eta-t><span class=cm-unread title="읽지 않은 글 또는 댓글" aria-label="읽지 않은 글 또는 댓글">N</span>중간고사 기간 도서관 자리'),list);
 assert.equal((list.match(/class=cm-unread/g)||[]).length,1);
 run(`openEtaPost('${id}')`);
 assert.equal(run('W().posts[0].unread'),undefined);
 assert.equal(run('W().posts[0].comments.some(c=>c.unread)'),false);
 run('ui.view=null');
 const after=run('etaView(W())');
 assert.doesNotMatch(after,/cm-unread/);
 assert.ok(after.includes('<div class=eta-t>중간고사 기간 도서관 자리</div>'),after);
});
test('에타 기존 글: 댓글 일괄 추가·상세 일괄 추가에서 N 배지가 다시 뜨고 열면 사라진다',()=>{
 const {run}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const id=run('W().posts[0].id');
 run(`openEtaPost('${id}')`);run('ui.view=null');
 assert.doesNotMatch(run('etaView(W())'),/cm-unread/);
 // 관리 탭 `@: 댓글 추가 | 에타 | 제목` 경로
 const add=`@: 댓글 추가 | 에타 | 중간고사 기간 도서관 자리\n**익명** 덧붙임\nㄴ **익명2** 답글`;
 const res=JSON.parse(run(`JSON.stringify(reg(W(),[${JSON.stringify(add)}],postNow(W()),'ca'))`));
 assert.equal(res.errors,undefined);
 const flags=JSON.parse(run('JSON.stringify(W().posts[0].comments.map(c=>!!c.unread))'));
 assert.deepEqual(flags,[false,false,false,false,false,true,true]);
 assert.equal(run('W().posts[0].unread'),undefined);
 assert.equal((run('etaView(W())').match(/class=cm-unread/g)||[]).length,1);
 run(`openEtaPost('${id}')`);run('ui.view=null');
 assert.doesNotMatch(run('etaView(W())'),/cm-unread/);
 // 상세 모달 `+ 댓글 일괄 추가`와 같은 bulkCommentCommit 경로
 assert.equal(run(`bulkCommentCommit(W(),W().posts[0],[{a:'익명',t:'모달에서 추가',re:-1}])`),1);
 assert.equal(run('W().posts[0].comments.slice(-1)[0].unread'),true);
 assert.match(run('etaView(W())'),/cm-unread/);
 run(`openEtaPost('${id}')`);run('ui.view=null');
 assert.doesNotMatch(run('etaView(W())'),/cm-unread/);
});
test('에타: 예시 데이터와 직접 쓴 글은 N 배지를 달지 않는다',()=>{
 const {run,field}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'예시 데이터',true)`);
 assert.equal(run('W().posts[0].unread'),undefined);
 assert.equal(run('W().posts[0].comments.some(c=>c.unread)'),false);
 for(const [id,value] of Object.entries({n_pl:'eta',n_enick:'',n_eboard:'연애게시판',n_title:'직접 쓴 에타 글',n_body:'본문',n_tm:'2023-05-15T14:30'}))field(id,value);
 run('ui.np={};npSave()');
 assert.equal(run('W().posts[1].unread'),undefined);
 assert.doesNotMatch(run('etaView(W())'),/cm-unread/);
});
test('새 게시물 작성의 에타 선택과 관리 탭 에타 이름, 하단 8개 탭',()=>{
 const {run,field}=fixture();
 for(const [id,value] of Object.entries({n_pl:'eta',n_enick:'',n_eboard:'연애게시판',n_title:'새 에타 글',n_body:'본문',n_tm:'2023-05-15T14:30'}))field(id,value);
 run('ui.np={};npSave()');
 assert.equal(run('W().posts[0].platform'),'eta');
 assert.equal(run('W().posts[0].board'),'연애게시판');
 assert.equal(run('W().posts[0].author'),'익명');
 assert.match(run('W().uploads[0].code'),/^@: 에타 \| 연애게시판/);
 field('etn','서울대 에브리타임');
 run('setEtaName()');
 assert.equal(run('etaName(W())'),'서울대 에브리타임');
 assert.match(run('etaView(W())'),/서울대 에브리타임/);
 run('W().etaName=""');
 assert.equal(run('etaName(W())'),'에브리타임');
 const nav=run('navHtml()');
 assert.equal((nav.match(/<button/g)||[]).length,8);
 assert.match(nav,/에타/);
 assert.match(nav,/>에</);
});

test('에타 글 수정: 제목·게시판·작성자·공감/스크랩을 edHtml에서 고쳐 저장',()=>{
 const {run,field}=fixture();
 run(`reg(W(),[${JSON.stringify(BLOCK)}],postNow(W()),'t')`);
 const id=run('W().posts[0].id');
 const tm=run('msDateField(W().posts[0].time)');
 const before=JSON.parse(run('JSON.stringify(W().posts[0])'));
 run(`ui.ed='${id}'`);
 const html=run('edHtml(W())');
 assert.match(html,/<span class=g>게시물 수정<\/span>/);
 // 제목·게시판·작성자 칸이 있다(예전엔 커뮤니티·유튜브에만 제목 칸이 있었다)
 assert.match(html,/id=e_t value="중간고사 기간 도서관 자리"/);
 assert.match(html,/<label class=mut for=e_board[^>]*>게시판<\/label>/);
 assert.match(html,/<select id=e_board[^>]*><option selected>자유게시판<\/option>/);
 assert.match(html,/id=e_board_new placeholder="새 게시판 직접 입력\(선택\)"/);
 assert.match(html,/id=e_a value="익명"/);
 assert.match(html,/작성자를 비우면 익명으로 저장됩니다/);
 assert.match(html,/id=e_s value="3"/);
 // 고쳐서 저장
 field('e_t','고친 제목');
 field('e_a','');
 field('e_b','고친 본문');
 field('e_l','21');
 field('e_s','9');
 field('e_board','연애게시판');
 field('e_board_new','');
 field('e_tm',tm);
 run('saveEd()');
 const p=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.equal(p.title,'고친 제목');
 assert.equal(p.board,'연애게시판');
 assert.equal(p.author,'익명','비운 작성자는 익명으로');
 assert.equal(p.likes,21);
 assert.equal(p.scrap,9);
 assert.equal(p.body,'고친 본문');
 assert.equal(p.time,before.time,'시간을 건드리지 않으면 그대로');
 assert.equal(run('W().accounts.length'),0,'에타 익명 작성자로 계정을 만들지 않는다');
 assert.equal(run('ui.ed'),null);
 // 목록·상세에도 새 제목·게시판
 run('ui.view=null');
 assert.match(run('etaView(W())'),/고친 제목/);
 run(`ui.view={id:'${id}'}`);
 assert.match(run('etaView(W())'),/고친 제목/);
 // 목록에 없는 새 게시판은 직접 입력해 바꾼다
 run(`ui.ed='${id}'`);
 field('e_t','졸업생 글');
 field('e_a','하늘');
 field('e_b','본문2');
 field('e_l','3');
 field('e_s','0');
 field('e_board','자유게시판');
 field('e_board_new','졸업생게시판');
 field('e_tm',tm);
 run('saveEd()');
 assert.equal(run('W().posts[0].board'),'졸업생게시판');
 assert.equal(run('W().posts[0].author'),'하늘');
 assert.equal(run('W().accounts.length'),0);
 assert.ok(JSON.parse(run('JSON.stringify(etaBoards(W()))')).includes('졸업생게시판'));
});
