const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};save=async()=>{};render=()=>{};ui.arm='';ui.pv=null;ui.msg='';`);
 return {run,context};
}
// 커뮤니티 글과 이야기(장면 구분선 포함)가 한 번에 섞여 나온 ChatGPT 붙여넣기
const MIXED=`@: **KBO 공식 팬 커뮤니티**

**하연이 첫 출근**

작성자 | **아렌팬**

오늘 아침에 봤는데 인사하더라.

---

EP.01 | 처음 뵙겠습니다
2027년 11월 20일 · 서울

@: *하연이 조심스럽게 문을 열고 들어왔다.*
@강현우: 안녕하세요.
@윤하연: 안녕하세요. 윤하연이에요.

---

@: *현우가 자리에서 일어나 의자를 빼 주었다.*

@: 주문한 음식이 나오고, 두 사람은 한참 이야기를 나눴다.

---

@: **Twitter | wings_daily**

오늘 신인 첫 출근

**좋아요** 12

---

EP.02 | 두 번째 이야기
2027년 11월 21일 · 부산

@: 두 번째 이야기의 시작.
[커뮤니티: 하연이 첫 출근]
@: 그리고 첫 장면이 끝났다.`;
test('혼합 붙여넣기: 이야기 내부 --- 는 한 블록으로 묶고 게시물 경계만 나눈다',()=>{
 const {run,context}=fixture();context.text=MIXED;
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(text))`));
 assert.equal(blocks.length,4,JSON.stringify(blocks));
 assert.match(blocks[0],/KBO 공식 팬 커뮤니티/);
 assert.match(blocks[1],/^EP\.01 \| 처음 뵙겠습니다/);
 assert.match(blocks[1],/@: \*현우가 자리에서 일어나 의자를 빼 주었다\.\*/);
 assert.match(blocks[1],/@: 주문한 음식이 나오고/);
 assert.match(blocks[2],/Twitter \| wings_daily/);
 assert.match(blocks[3],/^EP\.02 \| 두 번째 이야기/);
 assert.equal(blocks.filter(b=>/플랫폼 인식 실패|@: 헤더 없음/.test(String(run(`parse(${JSON.stringify(b)})?.bad||''`)))).length,0);
 // 기존 예시 데이터의 게시물 경계는 그대로 유지된다.
 assert.equal(run('splitBlocks(SAMPLE).length'),5);
 assert.equal(run('splitBlocks(MS_SAMPLE).length'),3);
});
test('이야기 인식: 번호·제목·날짜·장소와 내부 --- 원문 보존',()=>{
 const {run,context}=fixture();context.text=MIXED;
 const p=JSON.parse(run(`(()=>{const p=parse(splitBlocks(text)[1]);return JSON.stringify(p)})()`));
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'story');
 assert.equal(p.no,'01');assert.equal(p.title,'처음 뵙겠습니다');
 assert.equal(p.date,'2027년 11월 20일');assert.equal(p.place,'서울');
 assert.match(p.body,/^@: \*하연이 조심스럽게 문을 열고 들어왔다\.\*/);
 assert.match(p.body,/\n---\n/);
 assert.match(p.body,/@: 주문한 음식이 나오고/);
 assert.deepEqual(p.comments,[]);assert.deepEqual(p.imgs,[]);
 assert.equal(p.likes,0);assert.equal(p.views,0);assert.equal(p.rt,0);
});
test('@: 이야기 머리글 형식과 기본값',()=>{
 const {run,context}=fixture();
 context.a='@: 이야기\n\nEP.03 | 세 번째 이야기\n2027년 12월 1일 · 부산\n\n@: 본문입니다.';
 let p=JSON.parse(run(`(()=>{const p=parse(a);return JSON.stringify({platform:p.platform,no:p.no,title:p.title,date:p.date,place:p.place,body:p.body})})()`));
 assert.equal(p.platform,'story');assert.equal(p.no,'03');assert.equal(p.title,'세 번째 이야기');
 assert.equal(p.date,'2027년 12월 1일');assert.equal(p.place,'부산');assert.equal(p.body,'@: 본문입니다.');
 context.b='@: 이야기 | EP.04 | 네 번째 이야기\n2027년 12월 2일 · 대구\n\n@: 본문입니다.';
 p=JSON.parse(run(`(()=>{const p=parse(b);return JSON.stringify({no:p.no,title:p.title,date:p.date,place:p.place,body:p.body})})()`));
 assert.equal(p.no,'04');assert.equal(p.title,'네 번째 이야기');assert.equal(p.date,'2027년 12월 2일');assert.equal(p.place,'대구');assert.equal(p.body,'@: 본문입니다.');
 context.c='@: 이야기\n\n@: 머리글만 있는 이야기';
 p=JSON.parse(run(`(()=>{const p=parse(c);return JSON.stringify({no:p.no,title:p.title,body:p.body})})()`));
 assert.equal(p.no,'01');assert.equal(p.title,'제목 없음');
 // 머리글의 @: 줄만 빠지고 나레이션은 그대로 남는다.
 assert.equal(p.body,'@: 머리글만 있는 이야기');
});
test('이야기 등록: w.episodes·hashes·업로드 기록, 중복은 건너뜀',()=>{
 const {run,context}=fixture();context.text=MIXED;
 run('ui.pv={blocks:splitBlocks(text)}');
 assert.match(run('pvHtml(W())'),/이야기 2/);
 const pv=run('pvHtml(W())');
 assert.match(pv,/EP\.01 처음 뵙겠습니다/);assert.match(pv,/2027년 11월 20일 · 서울/);
 assert.match(pv,/하연이 조심스럽게 문을 열고 들어왔다/);
 run('doReg()');
 assert.equal(run('W().posts.length'),2);
 assert.equal(run('W().episodes.length'),2);
 assert.equal(run('W().uploads.length'),1);
 assert.equal(run('W().uploads[0].ids.length'),4);
 assert.equal(run('W().hashes.length'),4);
 const eps=JSON.parse(run('JSON.stringify(W().episodes)'));
 assert.equal(eps[0].no,'01');assert.equal(eps[0].title,'처음 뵙겠습니다');
 assert.ok(eps[0].createdAt>0);assert.ok(eps[0].updatedAt>0);
 assert.equal(eps[0].upl,run('W().uploads[0].id'));
 assert.ok(eps[0].h);assert.ok(eps[0].id);
 assert.match(eps[0].body,/\n---\n/);
 // 이야기는 게시물 목록에는 들어가지 않는다.
 assert.equal(run(`W().posts.filter(p=>p.platform==='story').length`),0);
 // 같은 텍스트를 다시 올리면 모두 중복으로 건너뛴다.
 assert.equal(run('reg(W(),splitBlocks(text),postNow(W()),"again").skip'),4);
 assert.equal(run('W().episodes.length'),2);
 run('ui.pv={blocks:splitBlocks(text)}');
 assert.match(run('pvHtml(W())'),/이미 등록됨/);
});
test('이야기 본문의 [커뮤니티: 제목] 은 같은 배치의 커뮤니티 글 카드로 연결',()=>{
 const {run,context}=fixture();context.text=MIXED;
 run('reg(W(),splitBlocks(text),postNow(W()),"붙여넣기")');
 const cm=JSON.parse(run(`(()=>{const p=W().posts.find(x=>x.platform==='cm');return JSON.stringify({id:p.id,title:p.title})})()`));
 assert.equal(cm.title,'하연이 첫 출근');
 const ep=JSON.parse(run(`JSON.stringify(W().episodes.find(e=>e.no==='02'))`));
 assert.match(ep.body,/^\{\{cm:[a-z0-9]+\}\}$/m);
 assert.ok(ep.body.includes('{{cm:'+cm.id+'}}'),ep.body);
 assert.doesNotMatch(ep.body,/\[커뮤니티:/);
 // 카드로 렌더되고 원본 게시글로 이동할 수 있다.
 assert.match(run(`epRender(W().episodes.find(e=>e.no==='02').body,id=>epCard(W(),id,false))`),/하연이 첫 출근/);
 // 제목이 맞는 글이 없으면 원문을 그대로 둔다.
 context.solo='EP.05 | 없는 글\n\n@: 본문\n[커뮤니티: 있지 않은 글]';
 run('reg(W(),[solo],postNow(W()),"solo")');
 assert.match(run(`W().episodes.find(e=>e.no==='05').body`),/\[커뮤니티: 있지 않은 글\]/);
});
test('커뮤니티 연결 완화: [두산] 말머리·띄어쓰기·부분 제목도 잡고, 같은 글이 여럿이면 최신',()=>{
 const {run,context}=fixture();
 context.text=`@: **KBO 공식 팬 커뮤니티**

**[두산] 하연이 첫 출근**

작성자 | **아렌팬**

오늘 아침에 봤는데 인사하더라.

---

@: **KBO 공식 팬 커뮤니티**

**주말 직관 후기**

작성자 | **오션팬**

바다가 보이는 구장.

---

EP.20 | 말머리 연결
2027년 12월 13일 · 서울

@: 말머리가 붙은 글, 띄어쓰기가 다른 부분 제목, 대괄호 분류로도 연결한다.
[커뮤니티: 하연이 첫 출근]
[커뮤니티: [잡담] 직관 후기]
[커뮤니티: 첫출근]
[커뮤니티: 없는 글]`;
 run('reg(W(),splitBlocks(text),postNow(W()),"relax")');
 const id=t=>run(`W().posts.find(p=>p.title===${JSON.stringify(t)}).id`);
 const ep=run(`W().episodes.find(e=>e.no==='20').body`);
 assert.ok(ep.includes('{{cm:'+id('[두산] 하연이 첫 출근')+'}}'),ep);
 assert.ok(ep.includes('{{cm:'+id('주말 직관 후기')+'}}'),ep);
 assert.doesNotMatch(ep,/\[커뮤니티: 하연이 첫 출근\]/);
 assert.doesNotMatch(ep,/\[커뮤니티: \[잡담\] 직관 후기\]/);
 assert.doesNotMatch(ep,/\[커뮤니티: 첫출근\]/);
 assert.match(ep,/\[커뮤니티: 없는 글\]/);
 // 같은 제목의 글이 여럿이면 전체에서 최신 글을 고른다(예전엔 목록 첫 글 = 가장 오래된 글).
 run(`W().posts.push({id:'dupOld',platform:'cm',author:'아렌팬',title:'연습 경기 후기',body:'예전 글',comments:[],club:'',time:1,seq:1});
 W().posts.push({id:'dupNew',platform:'cm',author:'아렌팬',title:'연습 경기 후기',body:'새 글',comments:[],club:'',time:2,seq:2});`);
 context.dup='EP.21 | 같은 제목\n\n@: 본문\n[커뮤니티: 연습 경기 후기]';
 run('reg(W(),[dup],postNow(W()),"dup")');
 assert.match(run(`W().episodes.find(e=>e.no==='21').body`),/\{\{cm:dupNew\}\}/);
});
test('일괄 취소(undo): 이번 업로드로 만든 이야기와 해시를 함께 되돌린다',()=>{
 const {run,context}=fixture();context.text=MIXED;
 run('reg(W(),splitBlocks(text),postNow(W()),"first")');
 context.other='@: 이야기 | EP.09 | 다른 이야기\n\n@: 다른 본문';
 run('reg(W(),[other],postNow(W()),"second")');
 const first=run('W().uploads[1].id'),second=run('W().uploads[0].id');
 assert.equal(run('W().episodes.length'),3);
 run(`undo(${JSON.stringify(first)});ui.arm`); // 첫 번째 클릭은 확인 대기
 assert.equal(run('W().episodes.length'),3);
 run(`undo(${JSON.stringify(first)})`);
 assert.equal(run('W().episodes.length'),1);
 assert.equal(run('W().posts.length'),0);
 assert.equal(run('W().hashes.filter(h=>W().episodes.some(e=>e.h===h)).length'),1);
 assert.equal(run('W().uploads.length'),1);
 assert.equal(run('W().uploads[0].id'),second);
 assert.equal(run(`W().episodes.filter(e=>e.upl==${JSON.stringify(first)}).length`),0);
});
// --- 이야기 본문의 [인스타: ...] / [인스스: ...] 자동 연결 ---
const SNS=`@: **Instagram | seoa.daily**

오늘은 꽃을 사다 줬어요. 🌷

[이미지 1: 꽃 사진]

**좋아요** 12,846

**댓글**

**petal_cloud** 예뻐요

---

@: **Instagram | seoa.daily**

바다 보러 왔어요.

**좋아요** 30

---

@: **Instagram Story | seoa.daily**

꽃을 제일 잘 보이는 곳에 두었어요.

---

@: **Instagram Story | wings_daily**

오늘 경기 끝!

---

EP.07 | 카드 연결
2027년 12월 10일 · 서울

@: 인스타 게시물과 스토리를 붙여 본다.
[인스타: @seoa.daily | 꽃]
[인스타: 바다]
[인스스: @seoa.daily]
[스토리: 경기]
[인스타: 없는 검색어]
[인스스: 없는 스토리]`;
test('인스타·인스스 자동 연결: 작성자|검색어·본문 검색·스토리 별칭·미매칭 원문 보존',()=>{
 const {run,context}=fixture();context.text=SNS;
 run('reg(W(),splitBlocks(text),postNow(W()),"sns")');
 const ep=run(`W().episodes.find(e=>e.no==='07').body`);
 assert.doesNotMatch(ep,/\[인스타: @seoa\.daily \| 꽃\]/);
 assert.match(ep,/\{\{ig:[a-z0-9]+\}\}/);
 assert.match(ep,/\{\{igs:[a-z0-9]+\}\}/);
 // 매칭된 원본 글: 첫 게시물(꽃·이미지·댓글), 둘째 게시물(바다), 스토리 둘
 const igIds=[...ep.matchAll(/\{\{ig:([^}]+)\}\}/g)].map(m=>m[1]);
 const igsIds=[...ep.matchAll(/\{\{igs:([^}]+)\}\}/g)].map(m=>m[1]);
 assert.equal(igIds.length,2,ep);
 assert.equal(igsIds.length,2,ep);
 const byId=id=>JSON.parse(run(`JSON.stringify(W().posts.find(x=>x.id===${JSON.stringify(id)}))`));
 assert.match(byId(igIds[0]).body,/꽃을 사다 줬어요/);
 assert.equal(byId(igIds[0]).imgs.length,1);
 assert.equal(byId(igIds[0]).likes,12846);
 assert.match(byId(igIds[1]).body,/바다 보러 왔어요/);
 assert.equal(byId(igsIds[0]).author,'seoa.daily');
 assert.match(byId(igsIds[0]).body,/가장 잘 보이는 곳|제일 잘 보이는 곳에 두었어요/);
 assert.equal(byId(igsIds[1]).author,'wings_daily');
 assert.match(byId(igsIds[1]).body,/오늘 경기 끝/);
 // 맞는 글이 없으면 적은 그대로 둔다.
 assert.match(ep,/\[인스타: 없는 검색어\]/);
 assert.match(ep,/\[인스스: 없는 스토리\]/);
 // 카드로 렌더된다.
 const html=run(`epRender(W().episodes.find(e=>e.no==='07').body,(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(html,/인스타 · @seoa\.daily/);
 assert.match(html,/인스타 보러 가기/);
 assert.match(html,/인스타 스토리 · @wings_daily/);
 assert.match(html,/스토리 보러 가기/);
 assert.match(html,/사진 1장/);
 assert.match(html,/좋아요 12,846/);
 // 게시물 자체는 변하지 않는다.
 assert.equal(run(`W().posts.filter(p=>p.platform==='ig').length`),2);
 assert.equal(run(`W().posts.filter(p=>p.platform==='igs').length`),2);
});
test('인스타 매칭: 같은 배치를 먼저 고르고, 없으면 최신순',()=>{
 const {run,context}=fixture();
 run(`W().posts.push({id:'olda',platform:'ig',author:'seoa.daily',body:'벚꽃 사진',imgs:[],likes:1,comments:[],time:postNow(W())+600000,seq:900});
 W().posts.push({id:'oldb',platform:'ig',author:'other.user',body:'벚꽃과 바다',imgs:[],likes:1,comments:[],time:postNow(W())+700000,seq:901});`);
 context.text='@: **Instagram | seoa.daily**\n\n벚꽃이 폈다.\n\n---\n\n@: **Instagram | other.user**\n\n바다 사진.\n\n---\n\nEP.09 | 배치 우선\n\n@: 본문\n[인스타: 꽃]';
 run('reg(W(),splitBlocks(text),postNow(W()),"batch")');
 const ep=run(`W().episodes.find(e=>e.no==='09').body`);
 const tok=ep.match(/\{\{ig:([^}]+)\}\}/)[1];
 const p=JSON.parse(run(`JSON.stringify(W().posts.find(x=>x.id===${JSON.stringify(tok)}))`));
 assert.equal(p.id==='olda'||p.id==='oldb',false,'같은 배치의 글이 먼저다');
 assert.equal(p.author,'seoa.daily');
 assert.match(p.body,/벚꽃/);
 // 새 배치가 없으면 전체에서 최신 글을 고른다.
 context.next='EP.10 | 최신순\n\n@: 본문\n[인스타: 꽃]';
 run('reg(W(),[next],postNow(W()),"solo")');
 const solo=run(`W().episodes.find(e=>e.no==='10').body`);
 assert.match(solo,/\{\{ig:oldb\}\}/);
 // 스토리도 같은 규칙(여러 개면 최신)이고, 없으면 원문을 남긴다.
 context.st='EP.11 | 스토리\n\n@: 본문\n[인스스: 스토리 검색어 없음]';
 run('reg(W(),[st],postNow(W()),"st")');
 assert.match(run(`W().episodes.find(e=>e.no==='11').body`),/\[인스스: 스토리 검색어 없음\]/);
});
// --- [유튜브: ...] / [유튜브 커뮤니티: ...] 자동 연결 ---
const YTPASTE=`@: **YouTube | 브루인스 TV**

**제목** 홈 개막전 하이라이트
**영상 길이** 12:34
**조회수** 5,231

**설명**
개막전 주요 장면을 모았습니다.

**댓글**

**팬** 최고

---

@: **YouTube Community | 브루인스 TV**

다음 경기 어떻게 될까요?

**투표** 승:3 | 패:1

**좋아요** 7

---

EP.12 | 유튜브 카드
2027년 12월 11일 · 서울

@: 유튜브 영상과 커뮤니티 글을 붙여 본다.
[유튜브: 홈 개막전 하이라이트]
[유튜브: 브루인스 TV | 개막전]
[유튜브 커뮤니티: 브루인스 TV | 경기]
[유튜브 커뮤: 다음 경기]
[유튜브: 없는 영상]
[유튜브 커뮤니티: 없는 글]`;
test('유튜브·유튜브 커뮤니티 자동 연결: 제목·채널|제목·본문, 미매칭 원문 유지',()=>{
 const {run,context}=fixture();
 run(`W().channels=[{id:'ch0',name:'브루인스 TV',handle:'@bruins',subs:1}];
 W().posts.push({id:'oldvid',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'홈 개막전 하이라이트',len:'1:00',views:1,imgs:[],comments:[],body:'',time:postNow(W())+900000,seq:950});
 W().posts.push({id:'other',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'개막전 하이라이트 모음',len:'2:00',views:2,imgs:[],comments:[],body:'',time:postNow(W())+950000,seq:951});`);
 context.text=YTPASTE;
 run('reg(W(),splitBlocks(text),postNow(W()),"yt")');
 const ep=run(`W().episodes.find(e=>e.no==='12').body`);
 assert.doesNotMatch(ep,/\[유튜브: 홈 개막전 하이라이트\]/);
 const ytIds=[...ep.matchAll(/\{\{yt:([^}]+)\}\}/g)].map(m=>m[1]);
 const ytcIds=[...ep.matchAll(/\{\{ytc:([^}]+)\}\}/g)].map(m=>m[1]);
 assert.equal(ytIds.length,2,ep);
 assert.equal(ytcIds.length,2,ep);
 const byId=id=>JSON.parse(run(`JSON.stringify(W().posts.find(x=>x.id===${JSON.stringify(id)}))`));
 // 같은 배치의 영상이 제목이 같은 기존 영상보다 먼저다.
 assert.equal(['oldvid','other'].includes(ytIds[0]),false,ep);
 assert.equal(byId(ytIds[0]).title,'홈 개막전 하이라이트');
 assert.equal(byId(ytIds[0]).len,'12:34');
 assert.equal(byId(ytIds[1]).title,'홈 개막전 하이라이트');
 assert.equal(byId(ytcIds[0]).platform,'ytc');
 assert.match(byId(ytcIds[0]).body,/다음 경기 어떻게 될까요/);
 assert.deepEqual(byId(ytcIds[0]).poll.map(o=>o.o),['승','패']);
 assert.equal(ytcIds[0],ytcIds[1]);
 // 맞는 글이 없으면 적은 그대로 둔다.
 assert.match(ep,/\[유튜브: 없는 영상\]/);
 assert.match(ep,/\[유튜브 커뮤니티: 없는 글\]/);
 // 카드로 렌더된다.
 const html=run(`epRender(W().episodes.find(e=>e.no==='12').body,(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(html,/유튜브 · 브루인스 TV/);
 assert.match(html,/12:34/);
 assert.match(html,/조회 5,231회/);
 assert.match(html,/영상 보러 가기/);
 assert.match(html,/유튜브 커뮤니티 · 브루인스 TV/);
 assert.match(html,/투표/);
 assert.match(html,/유튜브 커뮤니티 보러 가기/);
 assert.equal(run(`W().posts.filter(p=>p.platform==='yt').length`),3);
 assert.equal(run(`W().posts.filter(p=>p.platform==='ytc').length`),1);
});
test('유튜브 매칭: 제목 정확 일치가 부분 일치·최신순보다 먼저, 없으면 최신순',()=>{
 const {run,context}=fixture();
 run(`W().channels=[{id:'ch0',name:'브루인스 TV',handle:'@bruins',subs:1}];
 W().posts.push({id:'oldvid',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'홈 개막전 하이라이트',len:'1:00',views:1,imgs:[],comments:[],body:'',time:postNow(W())-900000,seq:950});
 W().posts.push({id:'newer',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'개막전 하이라이트 모음',len:'2:00',views:2,imgs:[],comments:[],body:'',time:postNow(W())+950000,seq:951});`);
 context.a='EP.13 | 정확 일치\n\n@: 본문\n[유튜브: 홈 개막전 하이라이트]';
 run('reg(W(),[a],postNow(W()),"exact")');
 assert.match(run(`W().episodes.find(e=>e.no==='13').body`),/\{\{yt:oldvid\}\}/);
 context.b='EP.14 | 느슨한 검색\n\n@: 본문\n[유튜브: 개막전]';
 run('reg(W(),[b],postNow(W()),"loose")');
 assert.match(run(`W().episodes.find(e=>e.no==='14').body`),/\{\{yt:newer\}\}/);
 context.c='EP.15 | 채널만\n\n@: 본문\n[유튜브 커뮤니티: 브루인스 TV]';
 run('reg(W(),[c],postNow(W()),"chan")');
 assert.match(run(`W().episodes.find(e=>e.no==='15').body`),/\[유튜브 커뮤니티: 브루인스 TV\]/);
});
// --- 제목 자체에 `|`가 든 영상 ---
test('제목에 |가 든 유튜브 영상도 [유튜브: 제목]·[채널 | 제목]으로 연결',()=>{
 const {run,context}=fixture();
 run(`W().channels=[{id:'ch0',name:'W!N BEHIND',handle:'@wn',subs:1}];
 W().posts.push({id:'pipe',platform:'yt',ch:'ch0',chn:'W!N BEHIND',title:'태윤이의 시즌 12호 홈런! 기분 좋은 일요일의 승리 🐻 | W!N BEHIND',len:'10:12',views:1234,imgs:[],comments:[],body:'오늘 경기 하이라이트',time:postNow(W()),seq:888});`);
 const hit=q=>JSON.parse(run(`JSON.stringify(epLinkVideo(W(),${JSON.stringify(q)},[]))`));
 // 제목 전체를 그대로 적은 경우
 assert.equal(hit('태윤이의 시즌 12호 홈런! 기분 좋은 일요일의 승리 🐻 | W!N BEHIND').id,'pipe');
 // 제목 앞부분에 `|`가 들어 있어도 `채널 | 제목`으로 읽힌다.
 assert.equal(hit('W!N BEHIND | 시즌 12호 홈런').id,'pipe');
 // `제목 앞부분 | 채널` 순서로 적어도 찾는다.
 assert.equal(hit('시즌 12호 홈런 | W!N BEHIND').id,'pipe');
 context.text='EP.18 | 제목에 |가 든 영상\n2027년 12월 13일 · 서울\n\n@: 본문\n[유튜브: 태윤이의 시즌 12호 홈런! 기분 좋은 일요일의 승리 🐻 | W!N BEHIND]';
 run('reg(W(),[text],postNow(W()),"pipe")');
 assert.match(run(`W().episodes.find(e=>e.no==='18').body`),/\{\{yt:pipe\}\}/);
});
test('| 앞이 작성자가 아니면 전체 문자열로 본문을 다시 찾음',()=>{
 const {run}=fixture();
 run(`W().posts.push({id:'igpipe',platform:'ig',author:'seoa',body:'W!N BEHIND | 시즌 12호 홈런 영상 공개',imgs:[],comments:[],time:postNow(W()),seq:889,likes:0,views:0});`);
 assert.equal(run(`epLinkPost(W(),'ig','W!N BEHIND | 시즌 12호 홈런',[])?.id`),'igpipe');
});
// --- 태그 안의 대괄호: `[유튜브: [하이라이트] 제목]` ---
test('대괄호 제목 태그: [유튜브: [하이라이트] …]·[유튜브 커뮤니티: [구단캠] …]·[커뮤니티: [잡담] …]를 마지막 ]까지 연결',()=>{
 const {run,context}=fixture();
 run(`W().channels=[{id:'ch0',name:'브루인스 TV',handle:'@bruins',subs:1}];
 W().posts.push({id:'hl',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'[하이라이트] 백시윤의 마지막 홈보살! 경기 종료 후 선수단 인사까지',len:'9:58',views:1200,imgs:[],comments:[],body:'',time:postNow(W())-60000,seq:900});
 W().posts.push({id:'cam',platform:'ytc',ch:'ch0',chn:'브루인스 TV',body:'[구단캠] 오늘의 훈련',imgs:[],poll:[],likes:3,comments:[],time:postNow(W())-90000,seq:901});
 W().posts.push({id:'talk',platform:'cm',author:'아렌팬',title:'[잡담] 어제 경기 후기',body:'9회 역전승이었다.',views:5,comments:[],club:'아렌 브루인스',time:postNow(W())-120000,seq:902});`);
 context.text='EP.16 | 대괄호 제목\n2027년 12월 12일 · 서울\n\n@: 태그 안에 대괄호가 있어도 마지막 ]까지 읽는다.\n[유튜브: [하이라이트] 백시윤의 마지막 홈보살! 경기 종료 후 선수단 인사까지]\n[유튜브 커뮤니티: [구단캠] 오늘의 훈련]\n[커뮤니티: [잡담] 어제 경기 후기]';
 run('reg(W(),splitBlocks(text),postNow(W()),"nested")');
 const ep=run(`W().episodes.find(e=>e.no==='16').body`);
 assert.match(ep,/\{\{yt:hl\}\}/);
 assert.match(ep,/\{\{ytc:cam\}\}/);
 assert.match(ep,/\{\{cm:talk\}\}/);
 // 잔여 제목 + `]`가 남지 않는다.
 assert.doesNotMatch(ep,/백시윤|구단캠|잡담/);
 assert.doesNotMatch(ep,/\]\s*$/m);
 const html=run(`epRender(W().episodes.find(e=>e.no==='16').body,(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(html,/유튜브 · 브루인스 TV/);
 assert.match(html,/백시윤의 마지막 홈보살/);
 assert.match(html,/유튜브 커뮤니티 · 브루인스 TV/);
 assert.match(html,/\[구단캠\] 오늘의 훈련/);
 assert.match(html,/\[잡담\] 어제 경기 후기/);
 assert.match(html,/영상 보러 가기/);
 // 닫히지 않은 `[`는 치환하지 않고 원문을 둔다.
 context.bad='EP.17 | 닫히지 않은 태그\n\n@: 본문\n[유튜브: [하이라이트] 닫히지 않은 제목';
 run('reg(W(),[bad],postNow(W()),"bad")');
 assert.match(run(`W().episodes.find(e=>e.no==='17').body`),/\[유튜브: \[하이라이트\] 닫히지 않은 제목/);
 assert.doesNotMatch(run(`W().episodes.find(e=>e.no==='17').body`),/\{\{yt:/);
});
/* ---------- 복붙으로 오른쪽(파란 말풍선) 인물 지정 ---------- */
test('복붙 오른쪽 지시: parse가 rightSpeaker로 읽고 본문에서는 숨긴다',()=>{
 const {run}=fixture();
 const text='EP.01 | 처음 뵙겠습니다\n2027년 11월 20일 · 서울\n오른쪽: 윤하연\n\n@: *하연이 문을 열었다.*\n@윤하연: 안녕하세요.\n@강현우: 네.';
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(text)}))`));
 assert.equal(p.platform,'story');assert.equal(p.rightSpeaker,'윤하연');assert.equal(p.date,'2027년 11월 20일');
 assert.doesNotMatch(run(`epRender(${JSON.stringify(p.body)},null,{style:'chat',right:'윤하연'})`),/오른쪽/);
 // `오른쪽: 없음`은 모두 왼쪽(빈 값)으로 저장한다.
 const none=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify('EP.02 | 둘\n오른쪽: 없음\n@윤하연: 안녕')}))`));
 assert.equal(none.rightSpeaker,'');
 // 지시가 없는 이야기는 값을 만들지 않는다(화면에서 첫 화자를 기본으로 보여 준다).
 const plain=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify('EP.03 | 셋\n@윤하연: 안녕')}))`));
 assert.equal(plain.rightSpeaker,undefined);
});
test('복붙 오른쪽 지시: @: 이야기 머리글·시점/주인공 별칭도 같은 값으로 저장',()=>{
 const {run}=fixture();
 const named=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify('@: 이야기 | EP.04 | 넷째\n2027년 11월 22일 · 광주\n시점: 강현우\n@: 비가 내렸다.\n@강현우: 안녕')}))`));
 assert.equal(named.no,'04');assert.equal(named.title,'넷째');assert.equal(named.date,'2027년 11월 22일');
 assert.equal(named.rightSpeaker,'강현우');
 assert.doesNotMatch(run(`JSON.stringify(${JSON.stringify(named.body)})`),/시점/);
 const bold=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify('EP.05 | 다섯\n**주인공** 윤하연\n@윤하연: 안녕')}))`));
 assert.equal(bold.rightSpeaker,'윤하연');
});
test('복붙 오른쪽 지시: 등록된 이야기에 저장되고 읽기 화면이 그 인물을 오른쪽에 둔다',()=>{
 const {run}=fixture();
 const text='EP.01 | 처음 뵙겠습니다\n2027년 11월 20일 · 서울\n오른쪽 | 윤하연\n\n@: *하연이 문을 열었다.*\n@윤하연: 안녕하세요.\n@강현우: 네.';
 run(`reg(W(),[${JSON.stringify(text)}],postNow(W()),'테스트');ui.view={t:'ep',id:W().episodes[0].id};ui.epStyle='chat';`);
 const ep=JSON.parse(run('JSON.stringify(W().episodes[0])'));
 assert.equal(ep.rightSpeaker,'윤하연');
 const html=run('epView(W(),W().episodes[0])');
 // 읽기 화면은 저장된 오른쪽 인물로 말풍선을 그리고, 화자 선택 바는 띄우지 않는다.
 assert.match(html,/class="ep-chat-row ep-chat-right ep-chat-lead"/);
 assert.match(html,/class="ep-chat-row ep-chat-left ep-chat-lead"/);
 assert.doesNotMatch(html,/ep-speakers|ep-chip|epSetRight/);
 run(`epEdit(W().episodes[0].id)`);
 assert.match(run('epEditor(W())'),/<option value="윤하연" selected>/);
 run('epClose()');
 // 한 화만 바꿔도 다음 화는 기본(첫 화자) 그대로다.
 run(`reg(W(),[${JSON.stringify('EP.02 | 둘째\n@강현우: 안녕\n@윤하연: 네.')}],postNow(W()),'테스트')`);
 assert.equal(run('W().episodes[1].rightSpeaker'),undefined);
 assert.match(run('epView(W(),W().episodes[1])'),/ep-chat-right/);
 assert.doesNotMatch(run('epView(W(),W().episodes[1])'),/ep-speakers|ep-chip/);
});
