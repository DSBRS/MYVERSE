const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{top(){},clearComposer(){},focusReply(){},back(){}},alert(){},navigator:{},document:{getElementById:id=>elements[id]||null,querySelector:()=>null}});
 vm.runInContext(app,ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=c=>vm.runInContext(c,ctx);
 run(`const w=mkWorld('테스트');w.id='world-a';S={cur:w.id,worlds:[w]};save=()=>{};render=()=>{};`);
 return {run,ctx};
}
// parse()가 모은 경고
const warnsOf=(f,block)=>JSON.parse(f.run(`JSON.stringify(parse(${JSON.stringify(block)}).warns||[])`));
// 세계관·배치 대조 경고(pvHtml이 쓰는 검사)
const pvWarnsOf=(f,block,batchPosts='[]')=>JSON.parse(f.run(`(()=>{const p=parse(${JSON.stringify(block)});const b=batchPosts;const pw={...W(),posts:[...b,...W().posts]};return JSON.stringify(pvWarns(W(),p,pw,b))})()`.replace('batchPosts',batchPosts)));
const any=(list,re)=>list.some(x=>re.test(x));
const CM=(title,body,extra='')=>`@: **커뮤니티**\n\n**작성일** 2026-12-01 12:00\n\n${title}\n\n작성자 | **하늘**\n\n${body}${extra}`;

test('제목에 짝이 맞지 않은 `**`가 남으면 경고',()=>{
 const f=fixture();
 const list=warnsOf(f,CM('**제목** [루나] 루나 래빗츠가 이겼다','본문입니다.'));
 assert.ok(any(list,/제목에 짝이 맞지 않은/),list.join(' / '));
 assert.ok(any(list,/\_\_|\*\*/));
});
test('제대로 감싼 제목은 경고하지 않음',()=>{
 const f=fixture();
 assert.deepEqual(warnsOf(f,CM('**[루나] 개막전 승리**','본문입니다.')),[]);
});
test('`**조회** 6,827`처럼 읽지 못한 메타데이터 줄을 짚고 `**조회수**`를 안내',()=>{
 const f=fixture();
 const list=warnsOf(f,CM('**[루나] 개막전**','본문입니다.\n\n**조회** 6,827'));
 assert.ok(any(list,/메타데이터로 읽지 못해/),list.join(' / '));
 assert.ok(any(list,/조회수/));
});
test('일반 볼드 강조 문장은 메타데이터 경고로 오인하지 않음',()=>{
 const f=fixture();
 assert.deepEqual(warnsOf(f,CM('**[루나] 개막전**','**루나**이 9회에 뒤집었다.\n**결과** 4대 2')),[]);
});
test('댓글 작성자 안에 들어간 `[구단명]`은 밖으로 빼라고 안내',()=>{
 const f=fixture();
 const list=warnsOf(f,CM('**[루나] 개막전**','본문입니다.','\n\n**댓글**\n**[루나] 루나팬** 오늘 미쳤다'));
 assert.ok(any(list,/댓글 작성자에 .*\[구단명\]/),list.join(' / '));
});
test('커뮤니티·에타·유튜브 댓글의 `| +31 -1` 추천수 표기를 짚어 줌',()=>{
 const f=fixture();
 const list=warnsOf(f,CM('**[루나] 개막전**','본문입니다.','\n\n**댓글**\n**루나팬** 오늘 미쳤다 | +31 -1'));
 assert.ok(any(list,/추천수 표기가 글자로 남아/),list.join(' / '));
 const yt=warnsOf(f,'@: YouTube | 어떤 채널\n\n**제목** 하이라이트\n\n본문\n\n**댓글**\n**시청자** 좋네요 | +12 -1');
 assert.ok(any(yt,/추천수 표기가 글자로 남아/),yt.join(' / '));
});
test('작성자/제목 미인식·본문 비어 있음 같은 기존 경고도 같은 목록에 들어감',()=>{
 const f=fixture();
 const list=warnsOf(f,'@: **커뮤니티**\n\n');
 assert.ok(any(list,/작성자\/제목을 인식하지 못했습니다/),list.join(' / '));
 assert.ok(any(list,/본문이 비어 있습니다/),list.join(' / '));
});
test('이야기 본문의 닫히지 않은 `[커뮤니티: …` 대괄호를 짚어 줌',()=>{
 const f=fixture();
 const list=warnsOf(f,'EP.01 | 첫 화\n2026-12-01 · 강당\n\n@민서: 안녕\n\n[커뮤니티: 9회 역전\n다음 장면');
 assert.ok(any(list,/대괄호가 닫히지 않아/),list.join(' / '));
});
test('이야기 본문의 짝이 맞지 않은 `**`도 본문 줄 경고로 잡힘',()=>{
 const f=fixture();
 const list=warnsOf(f,'EP.02 | 둘째 화\n2026-12-02 · 강당\n\n@민서: **안녕\n\n끝');
 assert.ok(any(list,/짝이 맞지 않은/),list.join(' / '));
});
test('구단명 오타 말머리는 가까운 등록 구단을 추천',()=>{
 const f=fixture();
 const list=pvWarnsOf(f,CM('**[제니쓰] 강현우 홈런**','본문입니다.'));
 assert.ok(any(list,/\[제니쓰\].*등록된 구단이 아니어서/),list.join(' / '));
 assert.ok(any(list,/제니스 이글스/),list.join(' / '));
});
test('등록 구단이 아닌 일반 말머리는 색 없이 남는다고만 안내',()=>{
 const f=fixture();
 const list=pvWarnsOf(f,CM('**[후기] 오늘 직관**','본문입니다.'));
 assert.ok(any(list,/\[후기\].*구단 색 없이 글자로 남아요/),list.join(' / '));
 assert.ok(!any(list,/고쳐 보세요/),list.join(' / '));
});
test('제대로 된 구단 말머리는 세계관 대조 경고가 없음',()=>{
 const f=fixture();
 assert.deepEqual(pvWarnsOf(f,CM('**[루나] 개막전**','본문입니다.')),[]);
});
test('댓글 앞 `[제니쓰]`도 세계관 대조로 경고',()=>{
 const f=fixture();
 const list=pvWarnsOf(f,CM('**[루나] 개막전**','본문입니다.','\n\n**댓글**\n**루나팬** [제니쓰] 오늘 미쳤다'));
 assert.ok(any(list,/\[제니쓰\].*등록된 구단이 아니어서/),list.join(' / '));
});
test('작성자 뒤 `[제니쓰]`도 경고',()=>{
 const f=fixture();
 const block='@: **커뮤니티**\n\n**[루나] 개막전**\n\n작성자 | **하늘** [제니쓰]\n\n본문입니다.';
 const list=pvWarnsOf(f,block);
 assert.ok(any(list,/작성자 .*\[제니쓰\].*등록된 구단이 아니어서/),list.join(' / '));
});
test('이야기 태그가 연결할 글을 못 찾으면 경고, 찾으면 조용함',()=>{
 const f=fixture();
 f.run(`reg(W(),[${JSON.stringify(CM('**[루나] 개막전**','본문입니다.'))}],postNow(W()),'t')`);
 const miss=pvWarnsOf(f,'EP.03 | 셋째 화\n2026-12-03 · 강당\n\n@민서: 안녕\n\n[커뮤니티: 없는 글 제목]\n끝');
 assert.ok(any(miss,/연결할 커뮤니티 글을 찾지 못해/),miss.join(' / '));
 const hit=pvWarnsOf(f,'EP.04 | 넷째 화\n2026-12-03 · 강당\n\n@민서: 안녕\n\n[커뮤니티: [루나] 개막전]\n끝');
 assert.ok(!any(hit,/연결할/),hit.join(' / '));
});
test('이번 배치 안의 글도 이야기 태그 대상으로 본다',()=>{
 const f=fixture();
 const list=JSON.parse(f.run(`(()=>{const blocks=[${JSON.stringify(CM('**[루나] 개막전**','본문입니다.'))},${JSON.stringify('EP.05 | 다섯째 화\n2026-12-03 · 강당\n\n[커뮤니티: [루나] 개막전]\n끝')}];
  const ps=blocks.map(parse);const batch=ps.map((p,i)=>({...p,id:'pv'+i,time:postNow(W())})).filter(p=>p.platform==='cm');
  const pw={...W(),posts:[...batch,...W().posts]};return JSON.stringify(pvWarns(W(),ps[1],pw,batch))})()`));
 assert.ok(!any(list,/연결할/),list.join(' / '));
});
test('인용할 X 글이 없으면 경고, 있으면 조용함',()=>{
 const f=fixture();
 const miss=pvWarnsOf(f,'@: Twitter | 하늘\n\n인용 | @ghost_fan | 경기\n\n본문입니다.');
 assert.ok(any(miss,/인용할 @ghost_fan의 X 글이 이 세계관에 없어/),miss.join(' / '));
 f.run(`reg(W(),[${JSON.stringify('@: Twitter | ballpark.fan\n\n오늘 경기 기사.')}],postNow(W()),'t')`);
 const hit=pvWarnsOf(f,'@: Twitter | 하늘\n\n인용 | @ballpark.fan | 경기\n\n본문입니다.');
 assert.deepEqual(hit,[]);
 const bad=pvWarnsOf(f,'@: Twitter | 하늘\n\n인용 | @ballpark.fan | 야구장\n\n본문입니다.');
 assert.ok(any(bad,/인용어 .*에 맞는 트윗이 없어/),bad.join(' / '));
});
test('영문이 아닌 아이디가 들어간 `인용 |` 줄은 읽히지 않았다고 짚어 줌',()=>{
 const f=fixture();
 const list=warnsOf(f,'@: Twitter | 하늘\n\n인용 | @없는아이디 | 경기\n\n본문입니다.');
 assert.ok(any(list,/`인용` 줄을 읽지 못했어요/),list.join(' / '));
});
test('기사 참조가 없는 M스포츠 기사를 가리키면 경고',()=>{
 const f=fixture();
 const list=pvWarnsOf(f,`@: **커뮤니티**\n\n**[루나] 개막전**\n\n작성자 | **하늘**\n\n본문입니다.\n\n기사 | no-such-article`);
 assert.ok(any(list,/기사 \| no-such-article/),list.join(' / '));
});
test('미리보기는 경고 블록을 주황 배너와 수정 입력창으로 보여 주고 요약에 개수를 센다',()=>{
 const f=fixture();
 const block=CM('**제목** [루나] 루나 래빗츠가 이겼다','본문입니다.\n\n**조회** 6,827','\n\n**댓글**\n**[루나] 루나팬** 오늘 미쳤다 | +31 -1');
 const html=f.run(`ui.pv={blocks:[${JSON.stringify(block)}]};pvHtml(W())`);
 assert.match(html,/⚠ 양식 주의 1/);
 assert.match(html,/class=pv-warn role=alert/);
 assert.match(html,/pv-block pv-has-warn/);
 assert.match(html,/ui\.pv\.blocks\[0\]=this\.value/);
 assert.match(html,/재분석/);
 assert.match(html,/전체 등록/);
});
test('경고가 없는 블록에는 경고 배너를 붙이지 않음',()=>{
 const f=fixture();
 const html=f.run(`ui.pv={blocks:[${JSON.stringify('@: **커뮤니티**\n\n**작성일** 2026-12-01 12:00\n\n**[루나] 개막전**\n\n작성자 | **하늘**\n\n본문입니다.')}]};pvHtml(W())`);
 assert.doesNotMatch(html,/양식 주의/);
 assert.doesNotMatch(html,/class=pv-warn /);
});
test('미리보기 커뮤니티 행에 적용된 구단 색 점을 보여 줌',()=>{
 const f=fixture();
 const html=f.run(`ui.pv={blocks:[${JSON.stringify('@: **커뮤니티**\n\n**[루나] 개막전**\n\n작성자 | **하늘**\n\n본문입니다.\n\n**댓글**\n**루나팬** [루나] 미쳤다')}]};pvHtml(W())`);
 assert.match(html,/class=pv-club/);
 assert.match(html,/루나 래빗츠/);
});
test('에타 블록은 플랫폼 이름이 에타로 나오고 undefined가 없음',()=>{
 const f=fixture();
 const html=f.run(`ui.pv={blocks:[${JSON.stringify('@: 에타 | 자유게시판\n\n**중간고사 도서관**\n\n작성자 | **익명**\n\n오늘도 만석이다.')}]};pvHtml(W())`);
 assert.match(html,/<span class=tag>에타<\/span>/);
 assert.doesNotMatch(html,/undefined/);
});
test('경고 문구의 역따옴표 표기는 코드 모양으로 보여 줌',()=>{
 const f=fixture();
 const block=CM('**제목** [루나] 루나 래빗츠가 이겼다','본문입니다.\n\n**조회** 6,827');
 const html=f.run(`ui.pv={blocks:[${JSON.stringify(block)}]};pvHtml(W())`);
 assert.match(html,/<li><code>\*\*조회\*\*<\/code>[^`]*<code>\*\*조회수\*\*<\/code>/);
 assert.doesNotMatch(html,/`/);
});
test('경고가 있어도 전체 등록은 그대로 진행되고 저장된 글에는 경고 목록을 남기지 않음',()=>{
 const f=fixture();
 f.run(`ui.pv={blocks:[${JSON.stringify(CM('**제목** [루나] 루나 래빗츠가 이겼다','본문입니다.\n\n**조회** 6,827'))}]}`);
 f.run('doReg()');
 assert.equal(f.run('W().posts.length'),1);
 assert.equal(f.run(`Object.prototype.hasOwnProperty.call(W().posts[0],'warns')`),false);
});
test('작성일이 있는 블록은 날짜 누락 경고가 없음',()=>{
 const f=fixture();
 const blocks=[
  '@: **Instagram | alice**\n\n**작성일** 2026-12-01 12:00\n\n본문입니다.',
  '@: **Twitter | alice**\n\n**작성일** 2026-12-01\n\n본문입니다.',
  CM('**[루나] 개막전**','본문입니다.'),
  '@: 에타 | 자유게시판\n\n**작성일** 2026-12-01\n\n**제목**\n\n작성자 | **익명**\n\n본문입니다.',
  '@: **YouTube | 채널**\n\n**작성일** 2026-12-01\n\n**제목** 제목\n\n**설명**\n본문입니다.',
  '@: **YouTube Community | 채널**\n\n**작성일** 2026-12-01\n\n본문입니다.',
  '@: Instagram DM | @alice, @bob\n**작성일** 2026-12-01 12:00\n\n@alice: 안녕!',
  'EP.01 | 첫 화\n2026-12-01 · 강당\n\n@민서: 안녕',
  '@: **M SPORTS | 언론사 | 기자**\n**기사 ID** test-1\n**제목** 제목\n**입력** 2026-12-01 12:00\n**본문**\n본문입니다.'
 ];
 for(const b of blocks){const list=warnsOf(f,b);assert.ok(!any(list,/작성일\(날짜\)/),b+'\n'+list.join(' / '))}
});
test('작성일(날짜)이 빠진 글은 플랫폼별로 날짜 누락 경고를 띄움',()=>{
 const f=fixture();
 const blocks={
  ig:'@: **Instagram | alice**\n\n본문입니다.',
  x:'@: **Twitter | alice**\n\n본문입니다.',
  cm:'@: **커뮤니티**\n\n**[루나] 개막전**\n\n작성자 | **하늘**\n\n본문입니다.',
  eta:'@: 에타 | 자유게시판\n\n**제목**\n\n작성자 | **익명**\n\n본문입니다.',
  yt:'@: **YouTube | 채널**\n\n**제목** 제목\n\n**설명**\n본문입니다.',
  ytc:'@: **YouTube Community | 채널**\n\n본문입니다.',
  dm:'@: Instagram DM | @alice, @bob\n\n@alice: 안녕!',
  story:'EP.01 | 첫 화\n\n@민서: 안녕',
  ms:'@: **M SPORTS | 언론사 | 기자**\n**기사 ID** test-1\n**제목** 제목\n**본문**\n본문입니다.'
 };
 for(const [name,b] of Object.entries(blocks)){
  const list=warnsOf(f,b);
  assert.ok(any(list,/작성일\(날짜\)이 빠져 있어요/),name+': '+list.join(' / '));
  assert.ok(any(list,/기본 날짜로 들어가요/),name+': '+list.join(' / '));
 }
 assert.ok(warnsOf(f,blocks.ms).some(x=>/\*\*입력\*\*/.test(x)),warnsOf(f,blocks.ms).join(' / '));
 assert.ok(warnsOf(f,blocks.story).some(x=>/날짜 줄/.test(x)),warnsOf(f,blocks.story).join(' / '));
});
test('댓글 안의 `**작성일**` 줄은 글 날짜로 세지 않아 날짜 누락 경고',()=>{
 const f=fixture();
 const list=warnsOf(f,'@: **Twitter | alice**\n\n본문입니다.\n\n**댓글**\n**작성일** 날짜 이야기');
 assert.ok(any(list,/작성일\(날짜\)이 빠져 있어요/),list.join(' / '));
});
test('댓글 추가 블록은 날짜가 원래 없으므로 날짜 경고를 띄우지 않음',()=>{
 const f=fixture();
 const list=warnsOf(f,'@: 댓글 추가 | 커뮤니티 | **[루나] 개막전**\n\n**아렌팬** 좋아요');
 assert.ok(!any(list,/작성일\(날짜\)/),list.join(' / '));
});
test('미리보기가 날짜 누락 경고를 주황 배너로 보여 주고, 경고가 있어도 등록되며 저장된 글에는 깃발을 남기지 않음',()=>{
 const f=fixture();
 const block='@: **커뮤니티**\n\n**[루나] 개막전**\n\n작성자 | **하늘**\n\n본문입니다.';
 const html=f.run(`ui.pv={blocks:[${JSON.stringify(block)}]};pvHtml(W())`);
 assert.match(html,/⚠ 양식 주의 1/);
 assert.match(html,/class=pv-warn role=alert/);
 assert.match(html,/작성일\(날짜\)이 빠져 있어요/);
 assert.match(html,/<code>\*\*작성일\*\* YYYY-MM-DD HH:mm<\/code>/);
 f.run(`ui.pv={blocks:[${JSON.stringify(block)}]};doReg()`);
 assert.equal(f.run('W().posts.length'),1);
 assert.equal(f.run(`Object.prototype.hasOwnProperty.call(W().posts[0],'dateMissing')`),false);
});
