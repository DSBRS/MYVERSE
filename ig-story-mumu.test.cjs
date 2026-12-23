const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// 인스타 스토리 무물(Q&A 스티커·답변 스토리) — v55·v56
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
 {id:'seoa.daily',nick:'서아',emoji:'🌷',bio:'',type:'',verified:false,club:'',followers:0,following:0},
 {id:'taegyeom.17',nick:'태겸',emoji:'🍇',bio:'',type:'',verified:false,club:'',followers:0,following:0}
],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='ig';ui.view=null;ui.story=null;`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements};
}
const P=(run,src)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
const head='@: Instagram Story | seoa.daily';
const DATE='\n**작성일** 2026-12-21 23:10';

test('무물 질문 스티커: **무물**·**무물제목**을 읽고 본문·이미지 슬롯·작성일을 그대로 둔다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n[이미지 1: 밤 하늘 | 야경]\n**무물** 질문 스티커\n**무물제목** 무엇이든 물어보세요`;
 const p=P(run,src);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'igs');
 assert.equal(p.author,'seoa.daily');
 assert.equal(p.dateMissing,false);
 assert.deepEqual(p.mumu,{kind:'prompt',title:'무엇이든 물어보세요',question:'',asker:'',answer:''});
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 assert.equal(p.imgs.length,1);
 assert.equal(p.imgs[0].desc,'밤 하늘');
 assert.equal(p.imgs[0].cap,'야경');
 assert.equal(p.body,'');
 // **무물**만 적어도 기본 제목의 질문 스티커가 된다.
 const bare=P(run,`${head}${DATE}\n**무물**`);
 assert.equal(bare.mumu.kind,'prompt');
 assert.equal(bare.mumu.title,'무엇이든 물어보세요');
});

test('무물 답변 스토리: 익명 질문자·멀티라인 답변·날짜를 읽는다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n[이미지 1: 경기장]\n**무물** 답변 스토리\n**무물제목** 무엇이든 물어보세요\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!\n정말 소름 돋았어요`;
 const p=P(run,src);
 assert.equal(p.bad,undefined);
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.title,'무엇이든 물어보세요');
 assert.equal(p.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(p.mumu.asker,'익명');
 assert.equal(p.mumu.answer,'9회말 끝내기 역전승!\n정말 소름 돋았어요');
 assert.equal(p.dateMissing,false);
 assert.equal(run(`msDateField(parse(${JSON.stringify(src)}).postTime)`),'2026-12-21T23:10');
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 // 질문자 줄을 빼면 익명이 기본값이다.
 const anon=P(run,`${head}${DATE}\n**질문** 오늘 날씨 어때?\n**답변** 맑음`);
 assert.equal(anon.mumu.kind,'answer');
 assert.equal(anon.mumu.asker,'익명');
 assert.equal(anon.mumu.title,'무엇이든 물어보세요');
});

test('질문자 이름을 적으면 그대로 저장하고, 질문·답변만 있어도 답변 스토리로 인식한다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n**질문** 나 오늘 뭐 입었게?\n**질문자** taegyeom.17\n**답변** 응원 유니폼!`;
 const p=P(run,src);
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.asker,'taegyeom.17');
 assert.equal(p.mumu.question,'나 오늘 뭐 입었게?');
 assert.equal(p.mumu.answer,'응원 유니폼!');
});

test('한 줄 태그 [무물: 질문 | 답변]·[무물질문: 질문]·[무물: 질문]을 읽고 본문에서 걷어 낸다',()=>{
 const {run}=fixture();
 const a=P(run,`${head}${DATE}\n[무물: 오늘 경기 어땠어요? | 9회말 역전승!]`);
 assert.equal(a.mumu.kind,'answer');
 assert.equal(a.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(a.mumu.answer,'9회말 역전승!');
 assert.equal(a.mumu.asker,'익명');
 assert.equal(a.body,'');
 const b=P(run,`${head}${DATE}\n[무물질문: 오늘 뭐 먹지?]`);
 assert.equal(b.mumu.kind,'answer');
 assert.equal(b.mumu.question,'오늘 뭐 먹지?');
 assert.equal(b.mumu.answer,'');
 const c=P(run,`${head}${DATE}\n[무물: 오늘 뭐 먹지?]`);
 assert.equal(c.mumu.question,'오늘 뭐 먹지?');
 assert.equal(c.mumu.answer,'');
 // 태그 앞뒤의 일반 스토리 글은 본문으로 남는다.
 const d=P(run,`${head}${DATE}\n오늘의 무물\n[무물: 질문 | 답변]\n많이 물어봐 주세요`);
 assert.equal(d.mumu.question,'질문');
 assert.equal(d.mumu.answer,'답변');
 assert.equal(d.body,'오늘의 무물\n많이 물어봐 주세요');
 // 답변 안의 |는 답변에 남는다.
 const e=P(run,`${head}${DATE}\n[무물: 뭐가 제일 좋아? | 이기기 | 그리고 직관]`);
 assert.equal(e.mumu.question,'뭐가 제일 좋아?');
 assert.equal(e.mumu.answer,'이기기 | 그리고 직관');
});

test('깨진 입력·필드 누락에도 죽지 않고, 무물이 없는 스토리는 예전 그대로다',()=>{
 const {run}=fixture();
 const unclosed=P(run,`${head}${DATE}\n[무물: 질문만 있고 대괄호가 없어요`);
 assert.equal(unclosed.bad,undefined);
 assert.equal(unclosed.mumu,undefined);
 assert.ok(unclosed.body.includes('[무물: 질문만 있고'));
 // 닫히지 않은 태그는 본문에 글자 그대로 남되 경고로 막지 않는다(스토리는 등록 가능).
 const onlyA=P(run,`${head}${DATE}\n**답변** 답만 있어요`);
 assert.equal(onlyA.mumu.kind,'answer');
 assert.equal(onlyA.mumu.question,'');
 assert.equal(onlyA.mumu.answer,'답만 있어요');
 // 일반 볼드 강조가 있는 평범한 스토리는 무물로 오인하지 않는다.
 const plain=P(run,`${head}${DATE}\n**중요** 오늘 경기 7시\n꼭 봐요`);
 assert.equal(plain.mumu,undefined);
 assert.equal(plain.body,'**중요** 오늘 경기 7시\n꼭 봐요');
 assert.deepEqual(plain.warns||[],[],(plain.warns||[]).join(' / '));
 // 빈 값만 있는 메타 줄도 최소한의 기본 무물이 된다.
 const empty=P(run,`${head}${DATE}\n**무물제목**\n**질문**\n**답변**`);
 assert.equal(empty.bad,undefined);
 assert.equal(empty.mumu.kind,'prompt');
 assert.equal(empty.mumu.title,'무엇이든 물어보세요');
});

test('작성일이 빠진 무물 스토리는 v52 날짜 누락 경고를 그대로 띄운다',()=>{
 const {run}=fixture();
 const p=P(run,`${head}\n**무물** 질문 스티커`);
 assert.equal(p.dateMissing,true);
 assert.ok((p.warns||[]).some(x=>x.includes('작성일(날짜)이 빠져 있어요')),(p.warns||[]).join(' / '));
 assert.deepEqual(p.mumu&&p.mumu.kind,'prompt');
 // 날짜가 있으면 경고가 없다.
 const ok=P(run,`${head}${DATE}\n**무물** 질문 스티커`);
 assert.deepEqual(ok.warns||[],[]);
});

test('스토리 렌더: 질문 스티커는 흰 카드·제목·입력 안내를, 답변 스토리는 질문 카드와 답변을 그린다',()=>{
 const {run}=fixture();
 const blocks=[`${head}${DATE}\n**무물** 질문 스티커`,`${head}\n**작성일** 2026-12-21 23:20\n**무물** 답변 스토리\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!`,`${head}\n**작성일** 2026-12-21 23:30\n**질문** 누가 이겼어?\n**질문자** taegyeom.17\n**답변** 우리가 이겼지!`,`${head}\n**작성일** 2026-12-21 23:40\n[무물질문: 아직 답이 없는 질문]`];
 run(`globalThis.__blocks=${JSON.stringify(blocks)};reg(W(),__blocks,postNow(W()),'mumu')`);
 const w=run('W()');
 const ids=JSON.parse(run(`JSON.stringify(vis(W(),'igs').map(p=>p.id))`));
 assert.equal(ids.length,4);
 // 가장 오래된 스토리(질문 스티커)부터 연다.
 run(`igOpenStory('seoa.daily')`);
 const prompt=run('storyOv(W())');
 assert.match(prompt,/class="bd mu-bd"/);
 assert.match(prompt,/class="mu-sticker mu-prompt" data-mumu="prompt"/);
 assert.match(prompt,/class=mu-title>무엇이든 물어보세요</);
 assert.match(prompt,/무엇이든 입력해 보세요\.\.\./);
 assert.doesNotMatch(prompt,/mu-card/);
 assert.match(prompt,/<div style="padding:10px 16px 18px;text-align:center" onclick="event\.stopPropagation\(\)">/);
 // 다음: 익명 답변 스토리
 run('igNextStory()');
 const anon=run('storyOv(W())');
 assert.match(anon,/class="mu-qa mu-answer-story" data-mumu="answer"/);
 assert.match(anon,/class=mu-card>/);
 assert.match(anon,/class=mu-band><span class=mu-who>익명<\/span><span class=mu-bandtitle>무엇이든 물어보세요<\/span>/);
 assert.match(anon,/class=mu-question>오늘 경기 어땠어요\?</);
 assert.match(anon,/class=mu-answer>9회말 끝내기 역전승!</);
 assert.doesNotMatch(anon,/mu-wait/);
 // 다음: 이름 있는 질문자
 run('igNextStory()');
 const named=run('storyOv(W())');
 assert.match(named,/class=mu-who>@taegyeom\.17</);
 assert.match(named,/class=mu-question>누가 이겼어\?</);
 assert.match(named,/class=mu-answer>우리가 이겼지!</);
 // 다음: 답변이 아직 없는 질문
 run('igNextStory()');
 const wait=run('storyOv(W())');
 assert.match(wait,/class=mu-question>아직 답이 없는 질문</);
 assert.match(wait,/class="mu-answer mu-wait">답변을 기다리고 있어요</);
 // 렌더만으로는 저장하지 않는다.
 assert.equal(run('saved.length'),4);
});

test('무물 질문·답변·제목의 HTML은 이스케이프된다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n**질문** <img src=x onerror=alert(1)>\n**질문자** <script>x</script>\n**답변** <b>굵게</b> 아니라 **강조**`;
 run(`globalThis.__src=${JSON.stringify(src)};reg(W(),[__src],postNow(W()),'x')`);
 run(`igOpenStory('seoa.daily')`);
 const box=run('storyOv(W())');
 assert.doesNotMatch(box,/<img src=x/);
 assert.doesNotMatch(box,/<script>x/);
 assert.match(box,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(box,/&lt;script&gt;x&lt;\/script&gt;/);
 assert.match(box,/<b>강조<\/b>/);
});

test('읽음(w.seen)·이전/다음 넘기기·읽음 링이 무물 스토리에서도 그대로 동작한다',()=>{
 const {run}=fixture();
 const blocks=[`${head}${DATE}\n**무물** 질문 스티커`,`${head}\n**작성일** 2026-12-21 23:20\n**질문** 질문\n**답변** 답변`];
 run(`globalThis.__b=${JSON.stringify(blocks)};reg(W(),__b,postNow(W()),'mumu')`);
 const ids=JSON.parse(run(`JSON.stringify(vis(W(),'igs').map(p=>p.id))`));
 run(`ui.story=null;igOpenStory('seoa.daily')`);
 assert.equal(run('ui.story.i'),0);
 assert.equal(run(`igSeen(W(),'${ids[1]}')`),true);
 assert.equal(run('saved.length'),1);
 assert.equal(run('saved[0].worlds[0].seen')[ids[1]],1);
 run('igNextStory()');
 assert.equal(run('ui.story.i'),1);
 assert.equal(run('saved.length'),2);
 assert.equal(run(`igSeen(W(),'${ids[0]}')`),true);
 assert.equal(run(`igAccSeen(W(),'seoa.daily')`),true);
 assert.match(run('igView(W())'),/igOpenStory\('seoa\.daily'\)"><span class="ring seen">/);
 run('igPrevStory()');
 assert.equal(run('ui.story.i'),0);
 // 다시 그려도 저장 루프가 없다.
 run('storyOv(W());storyOv(W())');
 assert.equal(run('saved.length'),2);
});

test('일괄 등록·미리보기·중복 건너뛰기·일괄 취소가 무물 스토리에서 그대로 동작한다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n[이미지 1: 밤 하늘]\n**무물** 질문 스티커\n**무물제목** 무엇이든 물어보세요\n\n---\n\n${head}\n**작성일** 2026-12-21 23:20\n**무물** 답변 스토리\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!`;
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(${JSON.stringify(src)}))`));
 assert.equal(blocks.length,2);
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(src)})};window.__pv=pvHtml(W())`);
 const pv=run('window.__pv');
 assert.match(pv,/class=tag>스토리<\/span><span class=tag>무물<\/span>/);
 assert.match(pv,/Q\. 오늘 경기 어땠어요\? · A\. 9회말 끝내기 역전승!/);
 assert.doesNotMatch(pv,/⚠ 양식 주의/);
 assert.doesNotMatch(pv,/pv-warn/);
 run('doReg()');
 assert.equal(run('W().posts.length'),2);
 const posts=JSON.parse(run(`JSON.stringify(vis(W(),'igs').map(p=>({mumu:p.mumu,body:p.body,time:p.time})))`));
 assert.equal(posts[0].mumu.kind,'answer');
 assert.equal(posts[0].mumu.answer,'9회말 끝내기 역전승!');
 assert.equal(posts[1].mumu.kind,'prompt');
 assert.equal(posts[1].mumu.title,'무엇이든 물어보세요');
 // 같은 원문은 중복으로 건너뛴다.
 run(`globalThis.__up2=reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'again')`);
 assert.equal(run('__up2.skip'),2);
 assert.equal(run('W().posts.length'),2);
 // 업로드 기록을 취소하면 이번 배치의 글이 사라진다.
 const upId=run('W().uploads[0].id');
 run(`ui.arm='u'+${JSON.stringify(upId)};undo(${JSON.stringify(upId)})`);
 assert.equal(run('W().posts.length'),0);
 assert.equal(run('W().uploads.length'),0);
});

test('새 게시물 작성 화면에서 인스타 스토리를 고르면 무물 필드가 열리고, 질문 스티커·답변 스토리를 그대로 등록한다',()=>{
 const {run,field}=fixture();
 run(`ui.np={pl:'igs'};window.__html=npHtml(W())`);
 const box=run('window.__html');
 assert.match(box,/id=n_mu style="display:block/);
 assert.match(box,/id=n_mk/);
 assert.match(box,/value="prompt">무물 질문 스티커</);
 assert.match(box,/value="answer">무물 답변 스토리</);
 for(const id of ['n_mt','n_mq','n_mqa','n_ma'])assert.match(box,new RegExp(`id=${id}`));
 // 다른 플랫폼을 고르면 숨겨진다.
 run(`ui.np={pl:'ig'};window.__html2=npHtml(W())`);
 assert.match(run('window.__html2'),/id=n_mu style="display:none/);
 // 답변 스토리 작성
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'',n_tm:'2026-12-21T23:20',n_new:'seoa.daily',n_acc:'seoa.daily',n_mk:'answer',n_mt:'',n_mq:'오늘 경기 어땠어요?',n_mqa:'taegyeom.17',n_ma:'9회말 역전승!\n소름 돋았어요'}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 assert.equal(run('W().posts.length'),1);
 let p=JSON.parse(run(`JSON.stringify(W().posts[0])`));
 assert.equal(p.platform,'igs');
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.title,'무엇이든 물어보세요');
 assert.equal(p.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(p.mumu.asker,'taegyeom.17');
 assert.equal(p.mumu.answer,'9회말 역전승!\n소름 돋았어요');
 // 질문 스티커 작성(질문 없이)
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'',n_tm:'2026-12-21T23:30',n_new:'seoa.daily',n_acc:'seoa.daily',n_mk:'prompt',n_mt:'',n_mq:'',n_mqa:'',n_ma:''}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 assert.equal(run('W().posts.length'),2);
 p=JSON.parse(run(`JSON.stringify(vis(W(),'igs')[0])`));
 assert.equal(p.mumu.kind,'prompt');
 assert.equal(p.mumu.title,'무엇이든 물어보세요');
 // 무물을 비우면 예전처럼 일반 스토리로 등록된다.
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'평범한 스토리',n_tm:'2026-12-21T23:40',n_new:'seoa.daily',n_acc:'seoa.daily',n_mk:'',n_mt:'',n_mq:'',n_mqa:'',n_ma:''}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 assert.equal(run('W().posts.length'),3);
 p=JSON.parse(run(`JSON.stringify(vis(W(),'igs')[0])`));
 assert.equal(p.mumu,undefined);
 assert.equal(p.body,'평범한 스토리');
});

test('수정 화면에서 무물을 추가·변경·제거할 수 있고 일반 스토리는 그대로 저장된다',()=>{
 const {run,field}=fixture();
 const regular=`${head}${DATE}\n평범한 스토리`;
 run(`globalThis.__b=${JSON.stringify(regular)};reg(W(),[__b],postNow(W()),'s')`);
 const id=run('W().posts[0].id');
 run(`ui.ed=${JSON.stringify(id)};window.__ed=edHtml(W())`);
 const ed=run('window.__ed');
 assert.match(ed,/id=e_mk/);
 assert.match(ed,/value="prompt" >무물 질문 스티커|value="prompt"[^>]*>무물 질문 스티커/);
 for(const k of ['e_mt','e_mq','e_mqa','e_ma'])assert.match(ed,new RegExp(`id=${k}`));
 assert.match(ed,/id=e_mk[^>]*>[\s\S]*<option value="" selected>일반 스토리/);
 // 수정: 질문 스티커로 바꾼다.
 const base=()=>{
  const p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
  return {e_a:p.author,e_b:p.body,e_tm:run(`msDateField(FP(${JSON.stringify(id)}).time)`),e_l:String(p.likes||0),e_v:String(p.views||0),e_r:String(p.rt||0)};
 };
 const apply=(extra)=>{for(const [k,v] of Object.entries(Object.assign(base(),extra)))field(k,v);run(`ui.ed=${JSON.stringify(id)};saveEd()`)};
 apply({e_mk:'prompt',e_mt:'',e_mq:'',e_mqa:'',e_ma:''});
 let p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu.kind,'prompt');
 assert.equal(p.mumu.title,'무엇이든 물어보세요');
 // 수정: 답변 스토리로 바꾼다.
 apply({e_mk:'answer',e_mt:'무엇이든 물어보세요',e_mq:'오늘 경기 어땠어요?',e_mqa:'',e_ma:'9회말 역전승!'});
 p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(p.mumu.asker,'익명');
 assert.equal(p.mumu.answer,'9회말 역전승!');
 // 수정 화면을 다시 열면 저장된 무물 값이 채워진다.
 run(`ui.ed=${JSON.stringify(id)};window.__ed2=edHtml(W())`);
 const ed2=run('window.__ed2');
 assert.match(ed2,/value="answer" selected>무물 답변 스토리/);
 assert.match(ed2,/오늘 경기 어땠어요\?<\/textarea>/);
 assert.match(ed2,/9회말 역전승!<\/textarea>/);
 // 수정: 무물을 없애면 일반 스토리로 돌아간다.
 apply({e_mk:'',e_mt:'',e_mq:'',e_mqa:'',e_ma:''});
 p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu,undefined);
 assert.equal(p.body,'평범한 스토리');
});

test('FULL_FORM_TEXT(v56)에 질문 스티커·답변 스토리 양식이 있고 그대로 파싱된다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v62 기준\)\]/);
 assert.ok(form.includes('**무물** 질문 스티커'));
 assert.ok(form.includes('**무물** 답변 스토리'));
 assert.ok(form.includes('**무물제목** 무엇이든 물어보세요'));
 assert.ok(form.includes('**질문** 오늘 경기 어땠어요?'));
 assert.ok(form.includes('**질문자** 익명'));
 assert.ok(form.includes('**답변** 9회말 끝내기 역전승이었어요!'));
 assert.ok(form.includes('[무물: 질문 | 답변]'));
 const secs=form.split(/\n\n---\n\n(?=\d+\) )/);
 const s12=secs.find(c=>c.startsWith('12) ')),s13=secs.find(c=>c.startsWith('13) '));
 assert.ok(s12&&s13);
 const p12=P(run,s12.slice(s12.indexOf('\n')+1)),p13=P(run,s13.slice(s13.indexOf('\n')+1));
 assert.equal(p12.platform,'igs');
 assert.equal(p12.mumu.kind,'prompt');
 assert.deepEqual(p12.warns||[],[]);
 assert.equal(p13.platform,'igs');
 assert.equal(p13.mumu.kind,'answer');
 assert.equal(p13.mumu.question,'오늘 경기 어땠어요?');
 assert.equal(p13.mumu.asker,'익명');
 assert.equal(p13.mumu.answer,'9회말 끝내기 역전승이었어요!');
 assert.deepEqual(p13.warns||[],[]);
 // 관리 탭 도움말에도 무물 안내가 있다.
 const admin=run('adminView(W())');
 assert.match(admin,/인스타 스토리 무물 \(질문 스티커·답변 스토리\)/);
 assert.match(admin,/\[무물: 질문 \| 답변\]/);
});

test('무물 스토리는 동기화 문서(코덱)를 거쳐 그대로 복원되고, 예전 스토리 데이터는 변하지 않는다',async()=>{
 const {run}=fixture();
 const blocks=[`${head}${DATE}\n**무물** 질문 스티커`,`${head}\n**작성일** 2026-12-21 23:20\n**질문** 질문\n**질문자** 태겸\n**답변** 답변`,`${head}\n**작성일** 2026-12-21 23:30\n평범한 스토리`];
 run(`globalThis.__b=${JSON.stringify(blocks)};reg(W(),__b,postNow(W()),'mumu')`);
 const state=JSON.parse(run('JSON.stringify(S)'));
 assert.equal(state.worlds[0].posts.length,3);
 assert.equal(state.worlds[0].posts[0].mumu.kind,'prompt');
 assert.equal(state.worlds[0].posts[1].mumu.asker,'태겸');
 assert.equal(state.worlds[0].posts[2].mumu,undefined);
 const {encode,decode,fragments,join}=await import('file://'+path.join(__dirname,'codec.mjs'));
 const decoded=decode(join(fragments(encode(state,new Map()))));
 const posts=decoded.state.worlds[0].posts;
 assert.deepEqual(posts[0].mumu,{kind:'prompt',title:'무엇이든 물어보세요',question:'',asker:'',answer:''});
 assert.equal(posts[1].mumu.answer,'답변');
 assert.equal(posts[2].mumu,undefined);
 // 예전 형식 스토리(무물 없음)는 필드가 하나도 늘지 않는다.
 const parsed=P(run,`${head}${DATE}\n[이미지 1: 사진]\n스토리 텍스트`);
 assert.equal(Object.prototype.hasOwnProperty.call(parsed,'mumu'),false);
});
