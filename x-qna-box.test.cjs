const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X(트위터) 익명 질문함(페잉·스핀스핀·에스크) — v56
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
ui.tab='x';ui.view=null;`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements};
}
const P=(run,src)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
const head='@: X | seoa.daily';
const DATE='\n**작성일** 2026-12-21 23:50';

test('X 질문함 기본: **질문함**·**질문**·**질문자**·**답변**을 읽고 트윗 본문·메타를 그대로 둔다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n오늘 질문함에 답변 올려요.\n**질문함**\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!\n**리트윗** 12\n**좋아요** 340\n**조회수** 12000`;
 const p=P(run,src);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'x');
 assert.equal(p.author,'seoa.daily');
 assert.equal(p.dateMissing,false);
 assert.deepEqual(p.mumu,{kind:'answer',box:'익명 질문함',question:'오늘 경기 어땠어요?',asker:'익명',answer:'9회말 끝내기 역전승!'});
 assert.equal(p.body,'오늘 질문함에 답변 올려요.');
 assert.equal(p.rt,12);
 assert.equal(p.likes,340);
 assert.equal(p.views,12000);
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 // 질문함만 적어도 최소 카드가 된다(질문·답변 비어 있음).
 const bare=P(run,`${head}${DATE}\n**질문함**`);
 assert.equal(bare.bad,undefined);
 assert.equal(bare.mumu.kind,'prompt');
 assert.equal(bare.mumu.box,'익명 질문함');
 assert.equal(bare.mumu.question,'');
 assert.equal(bare.mumu.answer,'');
});

test('질문함 이름(스핀스핀·페잉·에스크)과 @질문자·멀티라인 답변을 읽는다',()=>{
 const {run}=fixture();
 for(const [label,box] of [['스핀스핀','스핀스핀'],['페잉','페잉'],['에스크','에스크'],['익명 질문함','익명 질문함'],['무물','익명 질문함'],['스핀스핀 질문함','스핀스핀'],['내 질문함','내 질문함']]){
  const p=P(run,`${head}${DATE}\n**질문함** ${label}\n**질문** 질문이에요\n**답변** 답변`);
  assert.equal(p.mumu.box,box,label);
  assert.equal(p.mumu.kind,'answer');
 }
 const multi=P(run,`${head}${DATE}\n**질문함** 페잉\n**질문** 나 오늘 뭐 입었게?\n**질문자** @taegyeom.17\n**답변** 응원 유니폼 입고 직관 갔다!\n정말 신났어요`);
 assert.equal(multi.mumu.box,'페잉');
 assert.equal(multi.mumu.asker,'taegyeom.17');
 assert.equal(multi.mumu.answer,'응원 유니폼 입고 직관 갔다!\n정말 신났어요');
 // 질문자를 비우면 익명이다.
 const anon=P(run,`${head}${DATE}\n**질문함** 에스크\n**질문** 질문\n**질문자**\n**답변** 답변`);
 assert.equal(anon.mumu.asker,'익명');
 // **무물** 별칭과 콜론 표기도 읽는다.
 const alias=P(run,`${head}${DATE}\n무물: 스핀스핀\n질문: 별칭 질문\n답변: 별칭 답변`);
 assert.equal(alias.mumu.kind,'answer');
 assert.equal(alias.mumu.box,'스핀스핀');
 assert.equal(alias.mumu.question,'별칭 질문');
 assert.equal(alias.mumu.answer,'별칭 답변');
});

test('Q./A. 약칭과 한 줄 태그 [페잉: 질문 | 답변] 등을 읽고 본문에서 걷어 낸다',()=>{
 const {run}=fixture();
 const sh=P(run,`${head}${DATE}\n**질문함** 에스크\nQ. 지금 가장 갖고 싶은 거?\nA. 새 렌즈!`);
 assert.equal(sh.mumu.kind,'answer');
 assert.equal(sh.mumu.box,'에스크');
 assert.equal(sh.mumu.question,'지금 가장 갖고 싶은 거?');
 assert.equal(sh.mumu.answer,'새 렌즈!');
 assert.equal(sh.body,'');
 // Q: / A: 콜론 약칭, **Q.** 볼드 표기도 읽는다.
 const sh2=P(run,`${head}${DATE}\n**질문함** 페잉\n**Q:** 콜론 질문\n**A:** 콜론 답변`);
 assert.equal(sh2.mumu.question,'콜론 질문');
 assert.equal(sh2.mumu.answer,'콜론 답변');
 // 약칭만 있고 질문함 표시가 없는 평범한 트윗은 건드리지 않는다.
 const plainQ=P(run,`${head}${DATE}\nQ. 오늘 뭐 하지\nA. 그냥 쉬기`);
 assert.equal(plainQ.mumu,undefined);
 assert.equal(plainQ.body,'Q. 오늘 뭐 하지\nA. 그냥 쉬기');
 // 한 줄 태그: 질문·답변을 읽고 태그 줄은 본문에서 빠진다.
 const tag=P(run,`${head}${DATE}\n오늘의 질문함 답변\n[페잉: 오늘 뭐 입었어? | 응원 유니폼 입고 직관 갔다!]\n많이 물어봐 주세요`);
 assert.equal(tag.mumu.kind,'answer');
 assert.equal(tag.mumu.box,'페잉');
 assert.equal(tag.mumu.question,'오늘 뭐 입었어?');
 assert.equal(tag.mumu.answer,'응원 유니폼 입고 직관 갔다!');
 assert.equal(tag.body,'오늘의 질문함 답변\n많이 물어봐 주세요');
 // 태그 안의 |는 답변에 남는다.
 const bar=P(run,`${head}${DATE}\n[스핀스핀: 뭐가 제일 좋아? | 이기기 | 그리고 직관]`);
 assert.equal(bar.mumu.box,'스핀스핀');
 assert.equal(bar.mumu.question,'뭐가 제일 좋아?');
 assert.equal(bar.mumu.answer,'이기기 | 그리고 직관');
 // 질문만 있는 태그는 답변 대기(prompt) 상태다.
 const prompt=P(run,`${head}${DATE}\n[에스크: 아직 답을 못 단 질문]`);
 assert.equal(prompt.mumu.kind,'prompt');
 assert.equal(prompt.mumu.box,'에스크');
 assert.equal(prompt.mumu.question,'아직 답을 못 단 질문');
 assert.equal(prompt.mumu.answer,'');
 assert.equal(prompt.mumu.asker,'익명');
 // [질문함: 질문 | 답변] 기본 이름 태그
 const basic=P(run,`${head}${DATE}\n[질문함: 질문 | 답변]`);
 assert.equal(basic.mumu.box,'익명 질문함');
 assert.equal(basic.mumu.question,'질문');
 assert.equal(basic.mumu.answer,'답변');
});

test('답변이 없으면 prompt로 저장되고, 깨진 입력·필드 누락에도 죽지 않는다',()=>{
 const {run}=fixture();
 const unclosed=P(run,`${head}${DATE}\n[페잉: 질문만 있고 대괄호가 없어요`);
 assert.equal(unclosed.bad,undefined);
 assert.equal(unclosed.mumu,undefined);
 assert.ok(unclosed.body.includes('[페잉: 질문만 있고'));
 // 일반 볼드 강조가 있는 평범한 트윗은 질문함으로 오인하지 않는다.
 const plain=P(run,`${head}${DATE}\n**중요** 오늘 경기 7시\n꼭 봐요`);
 assert.equal(plain.mumu,undefined);
 assert.equal(plain.body,'**중요** 오늘 경기 7시\n꼭 봐요');
 assert.deepEqual(plain.warns||[],[],(plain.warns||[]).join(' / '));
 // 빈 값만 있는 메타 줄도 최소한의 질문함이 된다.
 const empty=P(run,`${head}${DATE}\n**질문함**\n**질문**\n**답변**`);
 assert.equal(empty.bad,undefined);
 assert.equal(empty.mumu.kind,'prompt');
 assert.equal(empty.mumu.box,'익명 질문함');
 // 작성일이 빠지면 v52 날짜 누락 경고를 그대로 띄운다.
 const noDate=P(run,`${head}\n[페잉: 질문 | 답변]`);
 assert.equal(noDate.dateMissing,true);
 assert.ok((noDate.warns||[]).some(x=>x.includes('작성일(날짜)이 빠져 있어요')),(noDate.warns||[]).join(' / '));
 const okDate=P(run,`${head}${DATE}\n[페잉: 질문 | 답변]`);
 assert.deepEqual(okDate.warns||[],[]);
 // 질문함 줄이 없으면 예전 X 데이터·본문이 그대로다.
 const old=P(run,`${head}${DATE}\n평범한 트윗입니다 #야구`);
 assert.equal(old.mumu,undefined);
 assert.equal(old.body,'평범한 트윗입니다 #야구');
});

test('X 타임라인·상세 렌더: 카드 헤더·질문·답변, 익명/이름 질문자, 중복 본문 숨김, 답변 대기, 이스케이프',()=>{
 const {run}=fixture();
 const blocks=[
  `${head}${DATE}\n오늘 질문함에 답변 올려요.\n**질문함** 스핀스핀\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!`,
  `${head}\n**작성일** 2026-12-21 23:55\n**질문함** 페잉\n**질문** 누가 제일 예뻐?\n**질문자** taegyeom.17\n**답변** 당연히 우리 팀!`,
  `${head}\n**작성일** 2026-12-22 00:05\n[에스크: 아직 답을 못 단 질문]`,
  `${head}\n**작성일** 2026-12-22 00:15\n9회말 역전승!\n**질문함** 페잉\n**질문** 오늘 어땠어?\n**답변** 9회말 역전승!`,
  `${head}\n**작성일** 2026-12-22 00:25\n[페잉: <img src=x onerror=alert(1)> | <b>굵게</b> 아니라 **강조**]`
 ];
 run(`globalThis.__blocks=${JSON.stringify(blocks)};reg(W(),__blocks,postNow(W()),'xq')`);
 const w=run('W()');
 assert.equal(run(`vis(W(),'x').length`),5);
 // 타임라인 전체 HTML
 run(`ui.tab='x';ui.view=null;window.__tl=xView(W())`);
 const tl=run('window.__tl');
 assert.match(tl,/<div class="xq-card" data-xqna="answer" data-box="스핀스핀">/);
 assert.match(tl,/<div class=xq-head><span class=xq-badge>스핀스핀<\/span><span class=xq-ask>익명<\/span><\/div>/);
 assert.match(tl,/<div class=xq-q><span class=xq-mark>Q<\/span><div class=xq-qt>오늘 경기 어땠어요\?<\/div><\/div>/);
 assert.match(tl,/<div class=xq-a><span class="xq-mark xq-amark">A<\/span><div class=xq-at>9회말 끝내기 역전승!<\/div><\/div>/);
 assert.match(tl,/<div class=pw>오늘 질문함에 답변 올려요\.<\/div>/);
 assert.match(tl,/data-xqna="answer" data-box="페잉">/);
 assert.match(tl,/<span class=xq-ask>@taegyeom\.17<\/span>/);
 // 답변 없는 질문: 답변 대기
 assert.match(tl,/data-xqna="prompt" data-box="에스크">[\s\S]*?<div class=xq-wait>답변 대기<\/div><\/div>/);
 assert.doesNotMatch(tl,/data-xqna="prompt"[\s\S]{0,300}?xq-amark/);
 // 트윗 본문과 답변이 같으면 위 본문을 숨겨 한 번만 보인다.
 const dup=run(`xp(W(),vis(W(),'x').find(p=>p.mumu&&p.mumu.question==='오늘 어땠어?'))`);
 assert.doesNotMatch(dup,/<div class=pw>9회말 역전승!<\/div>/);
 assert.equal((dup.match(/9회말 역전승!/g)||[]).length,1);
 assert.match(dup,/<div class=xq-at>9회말 역전승!<\/div>/);
 // HTML은 이스케이프된다.
 assert.doesNotMatch(tl,/<img src=x/);
 assert.doesNotMatch(tl,/<script>/);
 assert.match(tl,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(tl,/<b>강조<\/b>/);
 // 상세 화면(ui.view={t:'post'})도 같은 카드를 그린다.
 const pid=run(`vis(W(),'x').find(p=>p.mumu&&p.mumu.box==='스핀스핀').id`);
 run(`ui.view={t:'post',id:${JSON.stringify(pid)}};window.__dt=xView(W())`);
 const dt=run('window.__dt');
 assert.match(dt,/<div class="xq-card" data-xqna="answer" data-box="스핀스핀">/);
 assert.match(dt,/class="l ab reply-action"/);
 assert.match(dt,/class=xq-badge>스핀스핀<\/span>/);
});

test('X 질문함은 미리보기·일괄 등록·중복 건너뛰기·일괄 취소가 그대로 동작한다',()=>{
 const {run}=fixture();
 const src=`${head}${DATE}\n**질문함** 스핀스핀\n**질문** 오늘 경기 어땠어요?\n**질문자** 익명\n**답변** 9회말 끝내기 역전승!\n\n---\n\n${head}\n**작성일** 2026-12-21 23:55\n[페잉: 아직 답을 못 단 질문]`;
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(${JSON.stringify(src)}))`));
 assert.equal(blocks.length,2);
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(src)})};window.__pv=pvHtml(W())`);
 const pv=run('window.__pv');
 assert.match(pv,/class=tag>X<\/span><span class=tag>질문함<\/span>/);
 assert.match(pv,/\[스핀스핀\] Q\. 오늘 경기 어땠어요\? · A\. 9회말 끝내기 역전승!/);
 assert.match(pv,/\[페잉\] Q\. 아직 답을 못 단 질문 · 답변 대기/);
 assert.doesNotMatch(pv,/⚠ 양식 주의/);
 assert.doesNotMatch(pv,/pv-warn/);
 run('doReg()');
 assert.equal(run('W().posts.length'),2);
 const posts=JSON.parse(run(`JSON.stringify(vis(W(),'x').map(p=>({mumu:p.mumu,body:p.body,time:p.time})))`));
 assert.equal(posts[0].mumu.kind,'prompt');
 assert.equal(posts[0].mumu.box,'페잉');
 assert.equal(posts[0].mumu.question,'아직 답을 못 단 질문');
 assert.equal(posts[1].mumu.kind,'answer');
 assert.equal(posts[1].mumu.box,'스핀스핀');
 assert.equal(posts[1].mumu.answer,'9회말 끝내기 역전승!');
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

test('새 게시물 작성 화면에서 X를 고르면 질문함 필드가 열리고 질문함 트윗을 등록한다',()=>{
 const {run,field}=fixture();
 run(`ui.np={pl:'x'};window.__html=npHtml(W())`);
 const box=run('window.__html');
 assert.match(box,/id=n_xq style="display:block/);
 assert.match(box,/id=n_xqk/);
 assert.match(box,/value="box">익명 질문함</);
 for(const id of ['n_xqb','n_xqq','n_xqa','n_xqr'])assert.match(box,new RegExp(`id=${id}`));
 // 다른 플랫폼을 고르면 숨겨진다.
 run(`ui.np={pl:'ig'};window.__html2=npHtml(W())`);
 assert.match(run('window.__html2'),/id=n_xq style="display:none/);
 assert.match(run('window.__html2'),/id=n_mu style="display:none/);
 // 질문함 트윗 작성
 for(const [id,v] of Object.entries({n_pl:'x',n_body:'오늘 질문함에 답변 올려요.',n_tm:'2026-12-21 23:50',n_new:'seoa.daily',n_acc:'seoa.daily',n_xqk:'box',n_xqb:'페잉',n_xqq:'오늘 뭐 입었어?',n_xqa:'taegyeom.17',n_xqr:'응원 유니폼 입고 직관 갔다!\n정말 신났어요',n_q:''}))field(id,v);
 run(`ui.np={pl:'x'};npSave()`);
 assert.equal(run('W().posts.length'),1);
 let p=JSON.parse(run(`JSON.stringify(W().posts[0])`));
 assert.equal(p.platform,'x');
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.box,'페잉');
 assert.equal(p.mumu.question,'오늘 뭐 입었어?');
 assert.equal(p.mumu.asker,'taegyeom.17');
 assert.equal(p.mumu.answer,'응원 유니폼 입고 직관 갔다!\n정말 신났어요');
 assert.equal(p.body,'오늘 질문함에 답변 올려요.');
 // 질문자·답변을 비운 질문함(답변 대기)
 for(const [id,v] of Object.entries({n_pl:'x',n_body:'',n_tm:'2026-12-21 23:55',n_new:'seoa.daily',n_acc:'seoa.daily',n_xqk:'box',n_xqb:'',n_xqq:'아직 답을 못 단 질문',n_xqa:'',n_xqr:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'x'};npSave()`);
 assert.equal(run('W().posts.length'),2);
 p=JSON.parse(run(`JSON.stringify(vis(W(),'x')[0])`));
 assert.equal(p.mumu.kind,'prompt');
 assert.equal(p.mumu.box,'익명 질문함');
 assert.equal(p.mumu.asker,'익명');
 // 사용 안 함이면 예전처럼 일반 트윗으로 등록된다.
 for(const [id,v] of Object.entries({n_pl:'x',n_body:'평범한 트윗',n_tm:'2026-12-22 00:05',n_new:'seoa.daily',n_acc:'seoa.daily',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'x'};npSave()`);
 assert.equal(run('W().posts.length'),3);
 p=JSON.parse(run(`JSON.stringify(vis(W(),'x')[0])`));
 assert.equal(p.mumu,undefined);
 assert.equal(p.body,'평범한 트윗');
});

test('수정 화면에서 질문함을 추가·변경·제거할 수 있고 일반 트윗은 그대로 저장된다',()=>{
 const {run,field}=fixture();
 const regular=`${head}${DATE}\n평범한 트윗입니다`;
 run(`globalThis.__b=${JSON.stringify(regular)};reg(W(),[__b],postNow(W()),'x')`);
 const id=run('W().posts[0].id');
 run(`ui.ed=${JSON.stringify(id)};window.__ed=edHtml(W())`);
 const ed=run('window.__ed');
 assert.match(ed,/id=e_xqk/);
 assert.match(ed,/value="box" >익명 질문함|value="box"[^>]*>익명 질문함/);
 for(const k of ['e_xqb','e_xqq','e_xqa','e_xqr'])assert.match(ed,new RegExp(`id=${k}`));
 assert.match(ed,/id=e_xqk[^>]*>[\s\S]*<option value="" selected>사용 안 함/);
 const base=()=>{
  const p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
  return {e_a:p.author,e_b:p.body,e_tm:run(`msDateField(FP(${JSON.stringify(id)}).time)`),e_l:String(p.likes||0),e_v:String(p.views||0),e_r:String(p.rt||0)};
 };
 const apply=(extra)=>{for(const [k,v] of Object.entries(Object.assign(base(),extra)))field(k,v);run(`ui.ed=${JSON.stringify(id)};saveEd()`)};
 // 질문함 추가
 apply({e_xqk:'box',e_xqb:'스핀스핀',e_xqq:'질문이에요',e_xqa:'',e_xqr:'답변이에요'});
 let p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu.kind,'answer');
 assert.equal(p.mumu.box,'스핀스핀');
 assert.equal(p.mumu.question,'질문이에요');
 assert.equal(p.mumu.asker,'익명');
 assert.equal(p.mumu.answer,'답변이에요');
 // 수정 화면을 다시 열면 저장된 질문함 값이 채워진다.
 run(`ui.ed=${JSON.stringify(id)};window.__ed2=edHtml(W())`);
 const ed2=run('window.__ed2');
 assert.match(ed2,/value="box" selected>익명 질문함/);
 assert.match(ed2,/value="스핀스핀"/);
 assert.match(ed2,/질문이에요<\/textarea>/);
 assert.match(ed2,/답변이에요<\/textarea>/);
 // 답변을 비우면 답변 대기(prompt)로 바뀐다.
 apply({e_xqk:'box',e_xqb:'페잉',e_xqq:'질문이에요',e_xqa:'taegyeom.17',e_xqr:''});
 p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu.kind,'prompt');
 assert.equal(p.mumu.box,'페잉');
 assert.equal(p.mumu.asker,'taegyeom.17');
 // 질문함을 없애면 일반 트윗으로 돌아간다.
 apply({e_xqk:'',e_xqb:'',e_xqq:'',e_xqa:'',e_xqr:''});
 p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 assert.equal(p.mumu,undefined);
 assert.equal(p.body,'평범한 트윗입니다');
});

test('FULL_FORM_TEXT(v56)와 관리 탭 도움말에 X 익명 질문함 양식이 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v86 기준\)\]/);
 assert.ok(form.includes('14) X 익명 질문함 (페잉·스핀스핀·에스크)'));
 assert.ok(form.includes('15) X 익명 질문함 — 한 줄 태그'));
 assert.ok(form.includes('**질문함** 스핀스핀'));
 assert.ok(form.includes('**질문** 디자인팀에서 제일 힘든 순간은?'));
 assert.ok(form.includes('**답변** 마감 하루 전날... 그래도 재밌어요!'));
 assert.ok(form.includes('[페잉: 오늘 뭐 입었어? | 응원 유니폼 입고 직관 갔다!]'));
 assert.ok(form.includes('[페잉: 질문 | 답변]·[스핀스핀: 질문 | 답변]·[에스크: 질문 | 답변]'));
 const secs=form.split(/\n\n---\n\n(?=\d+\) )/);
 const s14=secs.find(c=>c.startsWith('14) ')),s15=secs.find(c=>c.startsWith('15) '));
 assert.ok(s14&&s15);
 const p14=P(run,s14.slice(s14.indexOf('\n')+1)),p15=P(run,s15.slice(s15.indexOf('\n')+1));
 assert.equal(p14.platform,'x');
 assert.equal(p14.mumu.kind,'answer');
 assert.equal(p14.mumu.box,'스핀스핀');
 assert.equal(p14.mumu.answer,'마감 하루 전날... 그래도 재밌어요!');
 assert.deepEqual(p14.warns||[],[]);
 assert.equal(p15.platform,'x');
 assert.equal(p15.mumu.kind,'answer');
 assert.equal(p15.mumu.box,'페잉');
 assert.equal(p15.mumu.question,'오늘 뭐 입었어?');
 assert.equal(p15.mumu.answer,'응원 유니폼 입고 직관 갔다!');
 assert.deepEqual(p15.warns||[],[]);
 // 관리 탭 도움말에도 X 질문함 안내가 있다.
 const admin=run('adminView(W())');
 assert.match(admin,/X 익명 질문함 \(페잉·스핀스핀·에스크\)/);
 assert.match(admin,/\[페잉: 질문 \| 답변\]/);
});

test('X 질문함은 동기화 코덱을 거쳐 그대로 복원되고, IG Story 무물 답변 글씨는 keep-all을 쓴다',async()=>{
 const {run}=fixture();
 const blocks=[`${head}${DATE}\n**질문함** 스핀스핀\n**질문** 질문\n**질문자** 태겸\n**답변** 답변`,`${head}\n**작성일** 2026-12-21 23:55\n[페잉: 아직 답이 없어요]`,`${head}\n**작성일** 2026-12-22 00:05\n평범한 트윗`];
 run(`globalThis.__b=${JSON.stringify(blocks)};reg(W(),__b,postNow(W()),'xq')`);
 const state=JSON.parse(run('JSON.stringify(S)'));
 assert.equal(state.worlds[0].posts.length,3);
 assert.equal(state.worlds[0].posts[0].mumu.box,'스핀스핀');
 const {encode,decode,fragments,join}=await import('file://'+path.join(__dirname,'codec.mjs'));
 const decoded=decode(join(fragments(encode(state,new Map()))));
 const posts=decoded.state.worlds[0].posts;
 assert.deepEqual(posts[0].mumu,{kind:'answer',box:'스핀스핀',question:'질문',asker:'태겸',answer:'답변'});
 assert.equal(posts[1].mumu.kind,'prompt');
 assert.equal(posts[1].mumu.box,'페잉');
 assert.equal(posts[2].mumu,undefined);
 // 예전 형식 X 게시물(질문함 없음)은 필드가 하나도 늘지 않는다.
 const parsed=P(run,`${head}${DATE}\n[이미지 1: 사진]\n평범한 트윗`);
 assert.equal(Object.prototype.hasOwnProperty.call(parsed,'mumu'),false);
 // IG Story 무물은 예전 모양 그대로(상자 이름 없이) 파싱된다.
 const igs=P(run,`@: Instagram Story | seoa.daily${DATE}\n**무물** 답변 스토리\n**질문** 오늘 경기 어땠어요?\n**답변** 9회말 끝내기 역전승!`);
 assert.deepEqual(igs.mumu,{kind:'answer',title:'무엇이든 물어보세요',question:'오늘 경기 어땠어요?',asker:'익명',answer:'9회말 끝내기 역전승!'});
 // IG Story 무물 답변 글씨(.mu-answer)와 X 질문함 카드는 keep-all로 한국어 단어를 붙여 둔다.
 const muRule=(html.match(/\.mu-answer\{[^}]*\}/)||[''])[0];
 assert.match(muRule,/word-break:keep-all/);
 assert.match(muRule,/overflow-wrap:anywhere/);
 const xqRule=(html.match(/\.xq-card\{[^}]*\}/)||[''])[0];
 assert.match(xqRule,/word-break:keep-all/);
 assert.match(xqRule,/overflow-wrap:anywhere/);
 const xqText=(html.match(/\.xq-qt\{[^}]*\}/)||[''])[0]+(html.match(/\.xq-at\{[^}]*\}/)||[''])[0];
 assert.match(xqText,/white-space:pre-wrap/);
});
