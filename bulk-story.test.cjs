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
