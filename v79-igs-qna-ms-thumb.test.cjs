const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v79 — 인스스 `[질문: ...]`·`[질문 스티커: ...]` 자동 변환(가져올 때 + 이미 올린 스토리를 그릴 때)
// 과 M스포츠 `**썸네일**` 줄바꿈 허용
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
 {id:'yuha.zip',nick:'정유하',emoji:'',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='ig';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';`);
 return {run,elements};
}
const P=(run,src)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));

const head='@: Instagram Story | yuha.zip';
const DATE='\n**작성일** 2030-11-23 02:30';
// 실제 스크린샷(IMG_9745·IMG_9746, yuha.zip, 2030. 11. 23.) 그대로
const STORY1='[질문: 유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ]\n\n오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ\n\n좋은 꿈 꾸세요 🤍';
const STORY2='새봄이 재웠으니까 오랜만에 잠깐 무물 🤍\n\n[질문 스티커: 뭐든 물어보세요!]';

/* ---------- 1. 가져올 때: [질문: ...] / [질문 스티커: ...] ---------- */

test('[질문: ...] 스토리는 답변 스토리로 읽고, 남은 본문을 답변으로 옮긴 채 대괄호 태그를 지운다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n[이미지 1: 정유하의 손을 잡고 있는 한서준의 손]\n${STORY1}`;
 const p=P(run,src);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'igs');
 assert.equal(p.author,'yuha.zip');
 assert.equal(p.dateMissing,false);
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.title,'무엇이든 물어보세요');
 assert.equal(p.mumu.question,'유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ');
 assert.equal(p.mumu.asker,'익명');
 assert.equal(p.mumu.answer,'오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ\n\n좋은 꿈 꾸세요 🤍');
 assert.equal(p.body,'');
 assert.ok(!JSON.stringify({mumu:p.mumu,body:p.body}).includes('[질문:'),'본문·무물 데이터에 원문 대괄호 태그가 남지 않아요');
 assert.equal(p.imgs.length,1);
 assert.equal(p.imgs[0].desc,'정유하의 손을 잡고 있는 한서준의 손');
 // 등록 뒤 스토리 보기에서도 질문 카드·답변·배경 묘사가 그대로 그려진다
 run(`globalThis.__src=${JSON.stringify(src)};reg(W(),[__src],postNow(W()),'v79');ui.story=null;igOpenStory('yuha.zip')`);
 const ov=run('storyOv(W())');
 assert.match(ov,/class="mu-qa mu-answer-story" data-mumu="answer"/);
 assert.ok(ov.includes('유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ'));
 assert.ok(ov.includes('오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ'));
 assert.ok(ov.includes('좋은 꿈 꾸세요 🤍'));
 assert.ok(!ov.includes('[질문:'));
});

test('[질문 스티커: ...] 스토리는 제목이 그 제목인 질문 스티커가 되고, 남은 멘트는 본문으로 남는다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n[이미지 1: 잠든 한새봄의 작은 손과 곰돌이 인형]\n${STORY2}`;
 const p=P(run,src);
 assert.equal(p.bad,undefined);
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 assert.equal(p.mumu.kind,'prompt');
 assert.equal(p.mumu.title,'뭐든 물어보세요!');
 assert.equal(p.mumu.question,'');
 assert.equal(p.mumu.answer,'');
 assert.equal(p.mumu.asker,'');
 assert.equal(p.body,'새봄이 재웠으니까 오랜만에 잠깐 무물 🤍');
 assert.ok(!JSON.stringify({mumu:p.mumu,body:p.body}).includes('[질문'));
 run(`globalThis.__src=${JSON.stringify(src)};reg(W(),[__src],postNow(W()),'v79');ui.story=null;igOpenStory('yuha.zip')`);
 const ov=run('storyOv(W())');
 assert.match(ov,/class="mu-sticker mu-prompt" data-mumu="prompt"/);
 assert.match(ov,/class=mu-title>뭐든 물어보세요!</);
 assert.ok(ov.includes('새봄이 재웠으니까 오랜만에 잠깐 무물 🤍'));
 assert.ok(!ov.includes('[질문 스티커'));
});

test('[질문: 질문 | 답변]·[질문스티커: ...]·[스티커: ...] 변형과 기존 [무물: ...] 동작을 함께 읽는다',()=>{
 const {run}=fixture();
 // 질문 | 답변을 한 태그에 쓰면 그 답변이 답변이 되고, 앞뒤 본문은 그대로 남는다
 const ex=P(run,`${head}${DATE}\n오늘의 무물\n[질문: 오늘 뭐 먹지? | 라면]\n많이 물어봐 주세요`);
 assert.equal(ex.mumu.kind,'answer');
 assert.equal(ex.mumu.question,'오늘 뭐 먹지?');
 assert.equal(ex.mumu.answer,'라면');
 assert.equal(ex.body,'오늘의 무물\n많이 물어봐 주세요');
 // 띄어쓰기 없는 질문스티커·스티커도 같은 질문 스티커
 const a=P(run,`${head}${DATE}\n[질문스티커: 편하게 물어보세요]`);
 assert.equal(a.mumu.kind,'prompt');
 assert.equal(a.mumu.title,'편하게 물어보세요');
 const b=P(run,`${head}${DATE}\n[스티커: 한 줄 질문]`);
 assert.equal(b.mumu.kind,'prompt');
 assert.equal(b.mumu.title,'한 줄 질문');
 // 답변 없이 [질문: ...]만 있으면 답변 대기 상태의 답변 스토리
 const wait=P(run,`${head}${DATE}\n[질문: 아직 답이 없어요]`);
 assert.equal(wait.mumu.kind,'answer');
 assert.equal(wait.mumu.question,'아직 답이 없어요');
 assert.equal(wait.mumu.answer,'');
 assert.equal(wait.body,'');
 // 기존 [무물: 질문 | 답변]·[무물질문: 질문]·대괄호 없는 질문: 줄은 그대로
 const old=P(run,`${head}${DATE}\n[무물: 오늘 경기 어땠어요? | 9회말 역전승!]`);
 assert.equal(old.mumu.kind,'answer');
 assert.equal(old.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(old.mumu.answer,'9회말 역전승!');
 const oldQ=P(run,`${head}${DATE}\n[무물질문: 오늘 뭐 먹지?]`);
 assert.equal(oldQ.mumu.question,'오늘 뭐 먹지?');
 assert.equal(oldQ.mumu.answer,'');
 const plain=P(run,`${head}${DATE}\n질문: 오늘 날씨 어때?\n답변: 맑음`);
 assert.equal(plain.mumu.kind,'answer');
 assert.equal(plain.mumu.question,'오늘 날씨 어때?');
 assert.equal(plain.mumu.answer,'맑음');
 // 대괄호 없는 `질문:` 뒤 본문은 예전처럼 질문 이어쓰기로 남는다([질문:] 전용 규칙이 번지지 않음)
 const plainBody=P(run,`${head}${DATE}\n질문: 오늘 뭐 해?`);
 assert.equal(plainBody.mumu.question,'오늘 뭐 해?');
 assert.equal(plainBody.body,'');
});

/* ---------- 2. 이미 올려 둔 스토리(저장된 p.mumu 없음)를 그릴 때 자동 변환 ---------- */

test('이미 저장된 [질문: ...]·[질문 스티커: ...] 본문은 p.mumu 없이도 스토리 보기·카드·연결 검색에서 무물로 보이고 원본은 바뀌지 않는다',()=>{
 const {run}=fixture();
 const oldPosts=[
  {id:'old1',platform:'igs',author:'yuha.zip',body:STORY1,time:100,comments:[],likes:0,
   imgs:[{n:1,desc:'정유하의 손을 잡고 있는 한서준의 손',cap:'',img:null}]},
  {id:'old2',platform:'igs',author:'yuha.zip',body:STORY2,time:200,comments:[],likes:0,
   imgs:[{n:1,desc:'잠든 한새봄의 작은 손과 곰돌이 인형',cap:'',img:null}]}
 ];
 run(`W().posts=${JSON.stringify(oldPosts)};ui.story=null;igOpenStory('yuha.zip')`);
 assert.equal(run(`FP('old1').mumu`),undefined);
 // 스토리 1: 답변 스티커 + 깨끗한 답변 글(대괄호 태그 없음)
 const s1=run('storyOv(W())');
 assert.match(s1,/class="mu-qa mu-answer-story" data-mumu="answer"/);
 assert.match(s1,/class=mu-question>유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ</);
 assert.ok(s1.includes('오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ'));
 assert.ok(s1.includes('좋은 꿈 꾸세요 🤍'));
 assert.ok(!s1.includes('[질문:'));
 assert.ok(!s1.includes('[질문 스티커'));
 // 스토리 2: 질문 스티커 + 깨끗한 멘트 본문
 run('igNextStory()');
 const s2=run('storyOv(W())');
 assert.match(s2,/class="mu-sticker mu-prompt" data-mumu="prompt"/);
 assert.match(s2,/class=mu-title>뭐든 물어보세요!</);
 assert.ok(s2.includes('새봄이 재웠으니까 오랜만에 잠깐 무물 🤍'));
 assert.ok(!s2.includes('[질문 스티커'));
 assert.ok(!s2.includes('[질문:'));
 // 그려도 저장된 원본 데이터는 그대로다
 assert.equal(run(`FP('old1').mumu`),undefined);
 assert.equal(run(`FP('old2').mumu`),undefined);
 assert.equal(run(`FP('old1').body`),STORY1);
 assert.equal(run(`FP('old2').body`),STORY2);
 assert.equal(run('saved.length'),2); // 스토리 두 개를 읽은 표시만큼만 저장(변환을 저장하지 않음)

 // 카드 미리보기·요약도 파생 무물을 본다
 const card1=JSON.parse(run(`JSON.stringify(mumuCard(FP('old1')))`));
 assert.equal(card1.title,'Q. 유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ');
 assert.equal(card1.body,'A. 오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ 좋은 꿈 꾸세요 🤍');
 const card2=JSON.parse(run(`JSON.stringify(mumuCard(FP('old2')))`));
 assert.equal(card2.title,'[무물] 뭐든 물어보세요!');
 assert.equal(card2.body,'');
 assert.ok(run(`igSummary(FP('old1'))`).startsWith('Q. 유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ · A. 오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ'));
 assert.equal(run(`igSummary(FP('old2'))`),'새봄이 재웠으니까 오랜만에 잠깐 무물 🤍');

 // 연결 카드(epCard)도 무물 카드로 그리고 대괄호가 보이지 않는다
 const c1=run(`epCard(W(),'old1',true,'igs')`);
 assert.ok(c1.includes('유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ'));
 assert.ok(c1.includes('A. 오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ'));
 assert.ok(!c1.includes('[질문:'));
 const c2=run(`epCard(W(),'old2',true,'igs')`);
 assert.ok(c2.includes('뭐든 물어보세요!'));
 assert.ok(c2.includes('새봄이 재웠으니까 오랜만에 잠깐 무물 🤍'));
 assert.ok(!c2.includes('[질문 스티커'));

 // 연결 검색: 질문·답변·제목 키워드로도 찾는다
 assert.equal(run(`epLinkPost(W(),'igs','@yuha.zip | FA 때문에',[]).id`),'old1');
 assert.equal(run(`epLinkPost(W(),'igs','@yuha.zip | 좋은 꿈 꾸세요',[]).id`),'old1');
 assert.equal(run(`epLinkPost(W(),'igs','@yuha.zip | 뭐든 물어보세요',[]).id`),'old2');
});

test('저장된 p.mumu가 있어도 본문에 [질문: ...]가 남아 있으면 화면에서만 합쳐 보여 준다',()=>{
 const {run}=fixture();
 const posts=[{id:'mix',platform:'igs',author:'yuha.zip',body:STORY1,time:100,comments:[],likes:0,imgs:[],
  mumu:{kind:'answer',title:'무엇이든 물어보세요',question:'',asker:'익명',answer:''}}];
 run(`W().posts=${JSON.stringify(posts)};ui.story=null;igOpenStory('yuha.zip')`);
 const ov=run('storyOv(W())');
 assert.match(ov,/class="mu-qa mu-answer-story" data-mumu="answer"/);
 assert.ok(ov.includes('유하님 요즘 FA 때문에 잠을 못 자겠어요 ㅠㅠ'));
 assert.ok(ov.includes('오늘은 푹 주무셔도 될 것 같아요 ㅎㅎ'));
 assert.ok(!ov.includes('[질문:'));
 assert.equal(run(`FP('mix').mumu.question`),''); // 저장본은 그대로
});

/* ---------- 3. M 스포츠 **썸네일** 줄바꿈 허용 ---------- */

const ARTICLE=`@: **M SPORTS | 아렌스포츠 | 박정훈**
**기사 ID** aren-seojun-20271101-merchandise
**제목** 한서준 50-50 열풍, 야구장 밖에서도 이어졌다…기념 굿즈 17만 8천 개 판매
**입력** 2027-11-01 15:02
**조회수** 184620
**응원해요** 18462
**축하해요** 8462
**놀랐어요** 6842
**댓글 허용** ON

**썸네일**
[이미지 1: 한서준의 50-50 기념 컬렉션 공식 포스터]

**본문**

한국 프로야구 최초로 50홈런-50도루를 달성한 아렌 베어스 한서준의 인기가 상품 판매에서도 확인됐다.

아렌은 지난달 8일부터 31일까지 진행한 한서준의 기록 달성 기념 컬렉션 예약판매에서 총 17만 8천 개의 상품이 판매됐다고 밝혔다.

특히 기념 플레이어 유니폼은 단일 상품으로 3만 장의 판매량을 기록했다.

아렌 관계자는 역사적인 기록을 팬들과 함께 기념하고자 수량 제한 없는 예약판매를 진행했다며 예상보다 많은 사랑을 보내주신 팬들에게 감사하다고 전했다.

**댓글**
**아렌종신31** 한서준 은퇴할 때까지 아렌에서 뛰게 해주세요 | +2846 -2
**곰돌이야구** 야구 실력에 스타성까지 완벽하다 | +1846 -4
**야구좋아** 최초 기록이라 타팀 팬인데도 기록집 구매했습니다 | +1426 -1
**베어스사랑** 예약판매 방식 앞으로도 유지해주세요 | +1246 -0
**가을야구가자** 구단은 지금부터 FA 자금 모으자 | +986 -2
`;

test('실제 붙여넣은 aren-seojun-20271101-merchandise 기사가 **썸네일** 줄바꿈 그대로 오류 없이 파싱된다',()=>{
 const {run}=fixture();
 const a=P(run,ARTICLE);
 assert.equal(a.bad,undefined,a.bad);
 assert.equal(a.platform,'ms');
 assert.equal(a.msKey,'aren-seojun-20271101-merchandise');
 assert.equal(a.outlet,'아렌스포츠');
 assert.equal(a.author,'박정훈');
 assert.equal(a.title,'한서준 50-50 열풍, 야구장 밖에서도 이어졌다…기념 굿즈 17만 8천 개 판매');
 assert.equal(run(`msDateField(parse(${JSON.stringify(ARTICLE)}).msTime)`),'2027-11-01T15:02');
 assert.equal(a.views,184620);
 assert.deepEqual(a.msReactions,[0,18462,8462,6842]); // 좋아요·응원해요·축하해요·놀랐어요
 assert.equal(a.msComments,true);
 assert.deepEqual(a.warns||[],[],(a.warns||[]).join(' / '));
 // 썸네일: `[이미지 1: ...]` 껍데기를 벗긴 설명만 썸네일 슬롯(n:0)에 들어가고 본문 이미지로 중복되지 않는다
 assert.equal(a.imgs.length,1);
 assert.deepEqual(a.imgs[0],{n:0,desc:'한서준의 50-50 기념 컬렉션 공식 포스터',img:null});
 // 본문·댓글도 그대로
 assert.ok(a.body.startsWith('한국 프로야구 최초로 50홈런-50도루를 달성한 아렌 베어스 한서준의 인기가'));
 assert.ok(a.body.includes('[이미지 1:')===false);
 assert.equal(a.comments.length,5);
 assert.equal(a.comments[0].a,'아렌종신31');
 assert.equal(a.comments[0].t,'한서준 은퇴할 때까지 아렌에서 뛰게 해주세요');
 assert.equal(a.comments[0].up,2846);
 assert.equal(a.comments[0].down,2);
 assert.equal(a.comments[4].a,'가을야구가자');
});

test('**썸네일** 다음 줄이 [이미지 N: ...]이거나 보통 설명이어도 읽고, 한 줄 썸네일도 예전 그대로다',()=>{
 const {run}=fixture();
 const base=(thumbLines)=>`@: **M SPORTS | 아렌스포츠 | 박정훈**
**제목** 한서준 기념 굿즈
**입력** 2027-11-01 15:02
${thumbLines}
**본문**
본문입니다.`;
 // 줄바꿈 + [이미지 1: 설명]
 let p=P(run,base('**썸네일**\n[이미지 1: 공식 포스터]'));
 assert.equal(p.bad,undefined,p.bad);
 assert.deepEqual(p.imgs,[{n:0,desc:'공식 포스터',img:null}]);
 // `**썸네일**`과 값 사이에 빈 줄이 있어도, 맨 끝에 빈 줄이 있어도
 p=P(run,base('**썸네일**\n\n[이미지 1: 공식 포스터]\n'));
 assert.equal(p.bad,undefined,p.bad);
 assert.deepEqual(p.imgs,[{n:0,desc:'공식 포스터',img:null}]);
 // 줄바꿈 + 보통 설명
 p=P(run,base('**썸네일**\n한서준 포스터'));
 assert.equal(p.bad,undefined,p.bad);
 assert.equal(p.imgs[0].desc,'한서준 포스터');
 // 한 줄 썸네일은 예전 그대로
 p=P(run,base('**썸네일** 한서준 포스터'));
 assert.equal(p.bad,undefined,p.bad);
 assert.equal(p.imgs[0].desc,'한서준 포스터');
 // 영상·사진 껍데기로 와도 벗긴다
 p=P(run,base('**썸네일**\n[사진 1: 경기 전경]'));
 assert.equal(p.imgs[0].desc,'경기 전경');
 // 다음 줄이 다른 **항목**이거나 **본문**뿐이면 예전처럼 헤더 오류로 막는다
 for(const bad of [base('**썸네일**'),base('**썸네일**\n**조회수** 10')]){
  const r=P(run,bad);
  assert.equal(r.bad,'M스포츠 헤더 항목을 확인하세요.');
 }
 // 썸네일을 두 번 쓰면 여전히 오류
 assert.equal(P(run,base('**썸네일** 한 줄\n**썸네일**\n다른 줄')).bad,'M스포츠 헤더 항목을 확인하세요.');
});

/* ---------- 4. 버전·양식 ---------- */

test('전체 양식(v79)·서비스워커 캐시 v79에 [질문:]·[질문 스티커:]·M스포츠 썸네일 줄바꿈 안내가 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v79 기준\)\]/);
 assert.ok(form.includes('[질문: 질문 내용]'));
 assert.ok(form.includes('[질문: 질문 | 답변]'));
 assert.ok(form.includes('[질문 스티커: 제목]'));
 assert.ok(form.includes('**썸네일** 줄만 쓰고 다음 줄에 설명'));
 const admin=run('adminView(W())');
 assert.ok(admin.includes('[질문 스티커: 제목]'));
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v79';"));
});
