const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X(트위터)·인스타그램·인스타 스토리 닉네임·아이디 분리 — v57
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
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='x';ui.view=null;`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements};
}
const P=(run,src)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
const DATE='\n**작성일** 2026-12-23 21:50';

test('X·인스타 헤더의 닉네임 (@아이디)·아이디 | 닉네임을 나눠 읽는다',()=>{
 const {run}=fixture();
 const a=P(run,`@: X | 서아 (@seoa.daily)${DATE}\n오늘도 좋은 하루`);
 assert.equal(a.bad,undefined);
 assert.equal(a.platform,'x');
 assert.equal(a.author,'seoa.daily');
 assert.equal(a.authorNick,'서아');
 assert.equal(a.body,'오늘도 좋은 하루');
 assert.deepEqual(a.warns||[],[]);
 const b=P(run,`@: X | 서아(@seoa.daily)${DATE}\n괄호 붙여쓰기`);
 assert.equal(b.author,'seoa.daily');assert.equal(b.authorNick,'서아');
 const c=P(run,`@: X | seoa.daily | 서아${DATE}\n파이프 구분`);
 assert.equal(c.author,'seoa.daily');assert.equal(c.authorNick,'서아');
 // @ 붙은 아이디·공백이 있는 닉네임
 const d=P(run,`@: X | @seoa.daily | 루나 아카이브${DATE}\n공백 닉네임`);
 assert.equal(d.author,'seoa.daily');assert.equal(d.authorNick,'루나 아카이브');
 // 닉네임이 없는 기존 헤더는 그대로 아이디만 읽는다
 const plain=P(run,`@: X | seoa.daily${DATE}\n평범한 트윗`);
 assert.equal(plain.author,'seoa.daily');assert.equal(plain.authorNick,undefined);assert.equal(plain.body,'평범한 트윗');
 // 인스타그램·인스타 스토리도 같은 헤더 규칙을 쓴다
 const ig=P(run,`@: Instagram | 루나 (@luna.archive)${DATE}\n[이미지 1: 사진]\n인스타 본문`);
 assert.equal(ig.platform,'ig');assert.equal(ig.author,'luna.archive');assert.equal(ig.authorNick,'루나');
 const igs=P(run,`@: Instagram Story | luna.archive | 루나${DATE}\n스토리`);
 assert.equal(igs.platform,'igs');assert.equal(igs.author,'luna.archive');assert.equal(igs.authorNick,'루나');
});

test('**닉네임** 메타 줄로도 닉네임을 정하고, X 질문함·IG 무물과 함께 써도 본문이 깨지지 않는다',()=>{
 const {run}=fixture();
 const m=P(run,`@: X | seoa.daily${DATE}\n**닉네임** 서아\n본문`);
 assert.equal(m.author,'seoa.daily');assert.equal(m.authorNick,'서아');assert.equal(m.body,'본문');
 assert.deepEqual(m.warns||[],[]);
 const mq=P(run,`@: X | seoa.daily${DATE}\n**닉네임** 서아\n**질문함** 페잉\n**질문** 오늘 뭐 해?\n**답변** 야구 보러 가요`);
 assert.equal(mq.authorNick,'서아');
 assert.equal(mq.mumu.kind,'answer');assert.equal(mq.mumu.box,'페잉');assert.equal(mq.mumu.question,'오늘 뭐 해?');assert.equal(mq.mumu.answer,'야구 보러 가요');
 assert.deepEqual(mq.warns||[],[]);
 // 헤더 닉네임이 있으면 **닉네임** 줄보다 헤더가 우선한다
 const both=P(run,`@: X | 서아 (@seoa.daily)${DATE}\n**닉네임** 다른이름\n본문`);
 assert.equal(both.authorNick,'서아');
 // v55 IG Story 무물도 새 헤더에서 그대로 동작한다
 const igs=P(run,`@: Instagram Story | 루나 (@luna.archive)${DATE}\n**무물** 답변 스토리\n**질문** 질문이에요\n**답변** 답변이에요`);
 assert.equal(igs.author,'luna.archive');assert.equal(igs.authorNick,'루나');
 assert.equal(igs.mumu.kind,'answer');assert.equal(igs.mumu.answer,'답변이에요');
 assert.deepEqual(igs.warns||[],[]);
});

test('일괄 등록은 계정 닉네임을 나눠 저장하고, 아이디만 다시 등록해도 닉네임을 덮지 않는다',()=>{
 const {run}=fixture();
 const first=`@: X | 서아 (@seoa.daily)${DATE}\n첫 트윗\n\n---\n\n@: X | seoa.daily | 서아\n**작성일** 2026-12-23 21:55\n둘째 트윗`;
 run(`reg(W(),splitBlocks(${JSON.stringify(first)}),postNow(W()),'t')`);
 let accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 assert.equal(accs.length,1);
 assert.equal(accs[0].id,'seoa.daily');assert.equal(accs[0].nick,'서아');
 // 저장된 글에는 새 필드가 남지 않는다(기존 D1·코덱과 같은 모양)
 const p0=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.equal(p0.author,'seoa.daily');assert.equal(Object.prototype.hasOwnProperty.call(p0,'authorNick'),false);
 // 아이디만 적은 새 글은 기존 커스텀 닉네임을 유지한다
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: X | seoa.daily\n**작성일** 2026-12-23 22:00\n셋째 트윗`)}),postNow(W()),'t2')`);
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 assert.equal(accs.length,1);assert.equal(accs[0].nick,'서아');
 // **닉네임** 줄을 명시하면 바뀐다
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: X | seoa.daily\n**닉네임** 서아 데일리\n**작성일** 2026-12-23 22:05\n넷째 트윗`)}),postNow(W()),'t3')`);
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 assert.equal(accs.length,1);assert.equal(accs[0].nick,'서아 데일리');
 // 미리보기에는 닉네임과 @아이디가 함께 보인다
 const pvSrc=`@: X | 태겸 (@taegyeom.17)${DATE}\n미리보기 트윗`;
 run(`ui.pv={blocks:[${JSON.stringify(pvSrc)}]};window.__pv=pvHtml(W())`);
 const pv=run('window.__pv');
 assert.match(pv,/<b>태겸<\/b> <span class=mut>@taegyeom\.17<\/span>/);
});

test('새 게시물(+)에서 새 아이디·닉네임을 함께 넣으면 계정이 나뉘어 만들어지고 IG 계열도 같다',()=>{
 const {run,field}=fixture();
 run(`ui.np={pl:'x'};window.__html=npHtml(W())`);
 const box=run('window.__html');
 assert.match(box,/id=n_new[^>]*placeholder="새 아이디\(선택\)"/);
 assert.match(box,/id=n_newnick[^>]*placeholder="닉네임\(선택\)"/);
 assert.match(box,/id=n_sa[^>]*flex-wrap:wrap/);
 assert.ok(box.indexOf('id=n_new')<box.indexOf('id=n_newnick'));
 for(const [id,v] of Object.entries({n_pl:'x',n_body:'새 계정 첫 트윗',n_tm:'2026-12-23 22:10',n_new:'@seoa.daily',n_acc:'',n_newnick:'서아',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'x'};npSave()`);
 let accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 let a=accs.find(x=>x.id==='seoa.daily');
 assert.ok(a);assert.equal(a.nick,'서아');
 let p=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.equal(p.platform,'x');assert.equal(p.author,'seoa.daily');assert.equal(p.body,'새 계정 첫 트윗');
 // 인스타그램 새 계정도 닉네임이 함께 저장된다
 for(const [id,v] of Object.entries({n_pl:'ig',n_body:'인스타 첫 글',n_tm:'2026-12-23 22:15',n_new:'luna.archive',n_acc:'',n_newnick:'루나 아카이브',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'ig'};npSave()`);
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 a=accs.find(x=>x.id==='luna.archive');
 assert.ok(a);assert.equal(a.nick,'루나 아카이브');
 p=JSON.parse(run("JSON.stringify(vis(W(),'ig')[0])"));
 assert.equal(p.author,'luna.archive');
 // 인스타 스토리도 같다
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'스토리 글',n_tm:'2026-12-23 22:20',n_new:'story.acc',n_acc:'',n_newnick:'스토리 닉',n_mk:'',n_mt:'',n_mq:'',n_mqa:'',n_ma:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 a=accs.find(x=>x.id==='story.acc');
 assert.ok(a);assert.equal(a.nick,'스토리 닉');
});

test('타임라인·게시 상세·인용 카드에서 닉네임과 @아이디가 나뉘어 보인다',()=>{
 const {run}=fixture();
 const src=`@: X | 서아 (@seoa.daily)${DATE}\n첫 트윗 본문\n**질문함** 페잉\n**질문** 오늘 뭐 해?\n**답변** 야구 보러 가요\n\n---\n\n@: X | 태겸 (@taegyeom.17)\n**작성일** 2026-12-23 21:40\n서아 글 인용할게\n인용 | @seoa.daily | 첫 트윗`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 run(`ui.tab='x';ui.view=null;window.__tl=xView(W())`);
 const tl=run('window.__tl');
 assert.match(tl,/<b>서아<\/b>[\s\S]{0,80}<span class=mut>@seoa\.daily · /);
 assert.match(tl,/<b>태겸<\/b>[\s\S]{0,80}<span class=mut>@taegyeom\.17 · /);
 assert.ok(tl.includes('xq-card'));
 const pid=run(`vis(W(),'x').find(p=>p.author==='seoa.daily').id`);
 run(`ui.view={t:'post',id:${JSON.stringify(pid)}};window.__dt=xView(W())`);
 const dt=run('window.__dt');
 assert.match(dt,/<b>서아<\/b>[\s\S]{0,80}<span class=mut>@seoa\.daily · /);
 assert.ok(dt.includes('xq-card'));
 const qid=run(`vis(W(),'x').find(p=>p.author==='taegyeom.17').id`);
 run(`ui.view={t:'post',id:${JSON.stringify(qid)}};window.__dt2=xView(W())`);
 const dt2=run('window.__dt2');
 assert.match(dt2,/<div class=qt[\s\S]*?<b>서아<\/b>[\s\S]{0,120}<span class=mut>@seoa\.daily<\/span>/);
 // 프로필 화면에도 닉네임과 @아이디가 그대로 보인다
 run(`ui.view={t:'prof',id:'seoa.daily'};window.__pf=xView(W())`);
 const pf=run('window.__pf');
 assert.ok(pf.includes('서아'));
 assert.ok(pf.includes('seoa.daily'));
});

test('게시물 수정 화면은 X·인스타 작성자를 아이디(@ 없이)와 닉네임으로 나눠 보여 주고 저장한다',()=>{
 const {run,field}=fixture();
 const src=`@: X | luna_archive${DATE}\n수정할 트윗\n\n---\n\n@: X | luna_archive\n**작성일** 2026-12-23 21:40\n다른 글은 그대로`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const id=run(`vis(W(),'x').find(p=>p.body==='수정할 트윗').id`);
 run(`ui.ed=${JSON.stringify(id)};window.__ed=edHtml(W())`);
 const ed=run('window.__ed');
 assert.match(ed,/<label class=mut>아이디 \(@ 없이\)<\/label><input id=e_a value="luna_archive"/);
 assert.match(ed,/<label class=mut>닉네임<\/label><input id=e_nick value="luna_archive"/);
 assert.doesNotMatch(ed,/<label class=mut>작성자<\/label>/);
 const fill=extra=>{
  const p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
  const vals=Object.assign({e_a:p.author,e_nick:'',e_b:p.body,e_tm:run(`msDateField(FP(${JSON.stringify(id)}).time)`),e_l:String(p.likes||0),e_v:String(p.views||0),e_r:String(p.rt||0),e_xqk:'',e_xqb:'',e_xqq:'',e_xqa:'',e_xqr:'',e_q:''},extra);
  for(const [k,v] of Object.entries(vals))field(k,v);
  run(`ui.ed=${JSON.stringify(id)};saveEd()`);
  return JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));
 };
 // 닉네임만 바꾸면 같은 계정의 프로필 닉네임이 바뀐다
 let p=fill({e_a:'luna_archive',e_nick:'루나 아카이브'});
 assert.equal(p.author,'luna_archive');
 let accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 assert.equal(accs.length,1);
 assert.equal(accs[0].id,'luna_archive');assert.equal(accs[0].nick,'루나 아카이브');
 // 수정 화면을 다시 열면 바뀐 닉네임이 채워진다
 run(`ui.ed=${JSON.stringify(id)};window.__ed2=edHtml(W())`);
 assert.match(run('window.__ed2'),/id=e_nick value="루나 아카이브"/);
 // 닉네임을 비우면 기존 닉네임을 그대로 둔다
 p=fill({e_a:'luna_archive',e_nick:''});
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 assert.equal(accs.find(a=>a.id==='luna_archive').nick,'루나 아카이브');
 // 아이디를 새로 쓰면(@는 떼고) 새 계정이 생기고 이 글만 옮겨진다 — 원래 계정의 다른 글은 그대로
 p=fill({e_a:'@new_archive',e_nick:'뉴 아카이브'});
 assert.equal(p.author,'new_archive');
 accs=JSON.parse(run('JSON.stringify(W().accounts)'));
 const old=accs.find(a=>a.id==='luna_archive'),neu=accs.find(a=>a.id==='new_archive');
 assert.ok(old);assert.equal(old.nick,'루나 아카이브');
 assert.ok(neu);assert.equal(neu.nick,'뉴 아카이브');
 const other=JSON.parse(run(`JSON.stringify(vis(W(),'x').find(p=>p.body==='다른 글은 그대로'))`));
 assert.equal(other.author,'luna_archive');
 // 인스타그램·스토리 수정 화면도 같은 두 칸을 보여 준다
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: Instagram Story | luna.archive\n**작성일** 2026-12-23 22:30\n스토리 본문`)}),postNow(W()),'ig')`);
 const sid=run(`vis(W(),'igs')[0].id`);
 run(`ui.ed=${JSON.stringify(sid)};window.__ed3=edHtml(W())`);
 const ed3=run('window.__ed3');
 assert.match(ed3,/<label class=mut>아이디 \(@ 없이\)<\/label><input id=e_a value="luna.archive"/);
 assert.match(ed3,/<label class=mut>닉네임<\/label><input id=e_nick value="luna\.archive"/);
 // 커뮤니티·에타는 기존처럼 작성자 한 칸이다
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: **커뮤니티**\n**작성일** 2026-12-23 22:40\n**제목**\n작성자 | **팬**\n본문`)}),postNow(W()),'cm')`);
 const cid=run(`vis(W(),'cm')[0].id`);
 run(`ui.ed=${JSON.stringify(cid)};window.__ed4=edHtml(W())`);
 const ed4=run('window.__ed4');
 assert.match(ed4,/<label class=mut>작성자<\/label><input id=e_a value="팬"/);
 assert.doesNotMatch(ed4,/id=e_nick/);
});

test('FULL_FORM_TEXT(v64)와 관리 탭 도움말에 닉네임·아이디 분리 문법이 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v64 기준\)\]/);
 assert.ok(form.includes('닉네임 (@아이디)'));
 assert.ok(form.includes('아이디 | 닉네임'));
 assert.ok(form.includes('@: X | 서아 (@seoa.daily)'));
 assert.ok(form.includes('@: X | seoa.daily | 서아'));
 assert.ok(form.includes('**닉네임** 서아'));
 const admin=run('adminView(W())');
 assert.match(admin,/계정 닉네임·아이디 분리 \(X·인스타그램·인스타 스토리·댓글\)/);
 assert.match(admin,/서아 \(@seoa\.daily\)/);
 assert.ok(admin.includes('아이디 (@ 없이)'));
 assert.ok(admin.includes('닉네임(선택)'));
 // 안내한 예시가 그대로 나뉘어 파싱된다
 const ex=P(run,`@: X | 서아 (@seoa.daily)${DATE}\n서아의 트윗 본문입니다.`);
 assert.equal(ex.author,'seoa.daily');assert.equal(ex.authorNick,'서아');
 assert.deepEqual(ex.warns||[],[]);
 const ex2=P(run,`@: X | seoa.daily | 서아${DATE}\n아이디 | 닉네임 순서도 같은 뜻이에요.`);
 assert.equal(ex2.author,'seoa.daily');assert.equal(ex2.authorNick,'서아');
});
