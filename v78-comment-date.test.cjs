const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v78 — 댓글 추가·댓글 일괄 추가의 **작성일** 지시 인식(미래 날짜 보존·여러 날짜)과 댓글 작성일 수정
function fixture(){
 const els={},store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>els[id]??null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'cm1',platform:'cm',author:'곰팬',title:'[루나 래빗츠] 성지순례 후기',body:'본문입니다.',club:'루나 래빗츠',comments:[],time:postParseDate('2027-04-06 12:00'),views:3,likes:0,up:0,lk:[]},
  {id:'cm2',platform:'cm',author:'루나팬',title:'[루나] 경기 후기',body:'본문',club:'루나 래빗츠',comments:[{a:'제니스팬',t:'부럽다',re:-1,time:1000}],time:1000,views:3,likes:0,up:0,lk:[]},
  {id:'ig1',platform:'ig',author:'seoa',body:'인스타 게시물',imgs:[],comments:[{a:'old',t:'이전 댓글',re:-1,time:1000}],time:1000,likes:0,views:0,rt:0,up:0,lk:[]},
  {id:'ig2',platform:'ig',author:'seoa',body:'인스타 게시물',imgs:[],comments:[
   {a:'fan1',t:'첫 댓글',re:-1,time:postParseDate('2027-10-05 20:32')},
   {a:'fan2',t:'둘째 댓글',re:-1,time:postParseDate('2027-10-06 09:00')}
  ],time:postParseDate('2027-04-06 12:00'),likes:0,views:0,rt:0,up:0,lk:[]}
 ],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],cmPeople:{},last:{},seq:10}]};
 save=async()=>{};render=()=>{};ui.bc=null;ui.rt=null;ui.msReply=null;ui.edit=false;ui.ed=null;`);
 const field=(id,value,dataset)=>{els[id]={value,dataset:dataset||{},setCustomValidity(){},reportValidity(){}};return els[id]};
 return {run,els,field};
}
const P=(run,text)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(text)}))`));
const parsed=(run,text,platform='cm')=>JSON.parse(run(`JSON.stringify(bulkCommentParse(${JSON.stringify(text)},${JSON.stringify(platform)}))`));
const post=run=>id=>JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));

test('@: 댓글 추가 | 커뮤니티: **작성일** 2027-10-05 20:32 줄은 댓글이 아니라 지시로 읽고, 2027-04-06 글에 미래 댓글 날짜를 그대로 넣는다',()=>{
 const {run}=fixture();
 const paste=`@: 댓글 추가 | 커뮤니티 | 성지순례 후기
**작성일** 2027-10-05 20:32
**삼일곰** 성지순례 왔습니다
ㄴ **곰의하루** 저도 왔어요
**곰의하루** 성지순례 왔습니다`;
 const p=P(run,paste);
 assert.equal(p.platform,'ca');assert.equal(p.bad,undefined);
 assert.deepEqual(p.comments.map(c=>c.a),['삼일곰','곰의하루','곰의하루']);
 assert.ok(p.comments.every(c=>c.a!=='작성일'&&c.a!=='날짜'));
 assert.deepEqual(p.comments.map(c=>c.re),[-1,0,-1]);
 assert.deepEqual(p.comments.map(c=>run(`msDateField(${c.time})`)),['2027-10-05T20:32','2027-10-05T20:33','2027-10-05T20:34']);
 const up=JSON.parse(run(`JSON.stringify(reg(W(),splitBlocks(${JSON.stringify(paste)}),postNow(W()),'paste'))`));
 const cm=post(run)('cm1');
 assert.equal(run(`msDateField(FP('cm1').time)`),'2027-04-06T12:00');
 assert.deepEqual(cm.comments.map(c=>c.a),['삼일곰','곰의하루','곰의하루']);
 assert.deepEqual(cm.comments.map(c=>run(`msDateField(${c.time})`)),['2027-10-05T20:32','2027-10-05T20:33','2027-10-05T20:34']);
 assert.equal(cm.comments[1].re,0);
 // 게시물(2027-04-06)보다 뒤이고 지금(2026-12-26)보다도 미래인 날짜가 글 시각·지금으로 잘리지 않는다.
 assert.ok(cm.comments.every(c=>c.time>cm.time));
 assert.equal(up.commentAdds[0].count,3);
});

test('작성일·날짜 지시 표기 변형을 모두 읽고 댓글로 만들지 않는다',()=>{
 const {run}=fixture();
 const cases=[
  ['**작성일** 2027-10-05 20:32','2027-10-05T20:32'],
  ['작성일: 2027-10-05 20:32','2027-10-05T20:32'],
  ['작성일 2027-10-05','2027-10-05T00:00'],
  ['**날짜** 2027-10-05 20:32','2027-10-05T20:32'],
  ['날짜: 2027-10-05 20:32','2027-10-05T20:32'],
  ['**작성일:** 2027-10-05 20:32','2027-10-05T20:32'],
  ['**작성일**: 2027-10-05 20:32','2027-10-05T20:32'],
  ['작성일: 2027.10.05 20:32','2027-10-05T20:32'],
  ['**날짜** 2027-10-5 9:05','2027-10-05T09:05']
 ];
 for(const [line,want] of cases){
  const r=parsed(run,`${line}\n**팬** 댓글`);
  assert.equal(r.error,undefined,line);
  assert.equal(r.comments.length,1,line);
  assert.equal(r.comments[0].a,'팬',line);
  assert.equal(run(`msDateField(${r.comments[0].time})`),want,line);
 }
 // 날짜가 아닌 지시 값은 댓글로 만들지 않고 형식 오류로 알려 준다.
 const bad=parsed(run,'**작성일** 오늘\n**팬** 댓글');
 assert.match(bad.error,/작성일 형식 오류/);
 // 작성일로 시작하는 평범한 닉네임은 그대로 댓글이다.
 const nick=parsed(run,'**작성일반** 안녕');
 assert.deepEqual(nick.comments.map(c=>[c.a,c.t]),[['작성일반','안녕']]);
});

test('중간에 두 번째 **작성일** 줄이 나오면 그 아래 댓글부터 새 날짜로 바뀐다',()=>{
 const {run}=fixture();
 const text=`**작성일** 2027-10-05 20:32
**곰1** 첫날 댓글
**곰2** 첫날 둘째 댓글
**작성일** 2027-10-06 09:00
**곰3** 둘째 날 댓글
ㄴ **곰4** 둘째 날 답글`;
 const r=parsed(run,text);
 assert.deepEqual(r.comments.map(c=>c.a),['곰1','곰2','곰3','곰4']);
 assert.deepEqual(r.comments.map(c=>run(`msDateField(${c.time})`)),['2027-10-05T20:32','2027-10-05T20:33','2027-10-06T09:00','2027-10-06T09:01']);
 assert.deepEqual(r.comments.map(c=>c.re),[-1,-1,-1,2]);
 const paste=`@: 댓글 추가 | 커뮤니티 | 경기 후기\n${text}`;
 run(`reg(W(),splitBlocks(${JSON.stringify(paste)}),postNow(W()),'multi')`);
 const cm=post(run)('cm2');
 assert.equal(cm.comments.length,5);
 assert.equal(cm.comments[0].time,1000);
 assert.deepEqual(cm.comments.slice(1).map(c=>run(`msDateField(${c.time})`)),['2027-10-05T20:32','2027-10-05T20:33','2027-10-06T09:00','2027-10-06T09:01']);
 assert.equal(cm.comments[4].re,3);
});

test('**작성일** 줄이 없으면 기존처럼 마지막 댓글에서 7분 간격이고 지금 시각을 넘지 않는다',()=>{
 const {run}=fixture();
 const text='**뉴비** 새 댓글\n**올드팬** 마지막 댓글';
 const r=parsed(run,text,'ig');
 assert.ok(r.comments.every(c=>c.time===undefined));
 const n=run(`bulkCommentCommit(W(),FP('ig1'),bulkCommentParse(${JSON.stringify(text)},'ig').comments)`);
 assert.equal(n,2);
 let ig=post(run)('ig1');
 assert.deepEqual(ig.comments.slice(1).map(c=>c.time),[1000+42e4,1000+2*42e4]);
 // 같은 글에서도 **작성일** 지시가 있으면 그 시각 그대로 들어간다.
 const dated='**작성일** 2027-10-05 20:32\n**곰** 지시된 댓글';
 run(`bulkCommentCommit(W(),FP('ig1'),bulkCommentParse(${JSON.stringify(dated)},'ig').comments)`);
 ig=post(run)('ig1');
 assert.equal(run(`msDateField(FP('ig1').comments[3].time)`),'2027-10-05T20:32');
});

test('앱의 댓글 일괄 추가(bcAdd·bcInput)도 같은 날짜 지시를 읽고 미리보기 개수에서 빼 준다',()=>{
 const {run,els}=fixture();
 els.bc_t={value:'**작성일** 2027-10-05 20:32\n**삼일곰** 성지순례 왔습니다\n**곰의하루** 성지순례 왔습니다'};
 els.bc_reply={checked:false};
 run(`ui.bc={pid:'cm1',text:'',error:'',rt:-1,reply:false};bcAdd()`);
 const cm=post(run)('cm1');
 assert.deepEqual(cm.comments.map(c=>[c.a,c.t]),[['삼일곰','성지순례 왔습니다'],['곰의하루','성지순례 왔습니다']]);
 assert.deepEqual(cm.comments.map(c=>run(`msDateField(${c.time})`)),['2027-10-05T20:32','2027-10-05T20:33']);
 assert.equal(run('ui.bc'),null);
 els.bc_count={textContent:''};
 const preview='**작성일** 2027-10-05 20:32\n**삼일곰** 성지순례 왔습니다';
 run(`ui.bc={pid:'cm1',text:'',error:'',rt:-1,reply:false};bcInput({value:${JSON.stringify(preview)}})`);
 assert.equal(els.bc_count.textContent,'댓글 1개');
});

test('게시물 수정 화면: 댓글마다 작성일 입력이 있고, 건드리지 않으면 기존 시각(미래 날짜 포함)을 그대로 둔다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='ig2';window.__ed=edHtml(W())`);
 const ed=run('window.__ed');
 assert.match(ed,/id=e_ctm0 value="2027-10-05T20:32" data-orig="2027-10-05T20:32"/);
 assert.match(ed,/id=e_ctm1 value="2027-10-06T09:00" data-orig="2027-10-06T09:00"/);
 assert.ok(ed.includes('댓글 작성일'));
 assert.ok(ed.includes('댓글 작성일은 댓글마다 바꿀 수 있고, 미래 날짜도 그대로 저장돼요.'));
 const base=()=>({e_a:'seoa',e_nick:'',e_b:'인스타 게시물',e_l:'0',e_v:'0',e_r:'0',e_tm:run(`msDateField(FP('ig2').time)`),
  e_cai0:'fan1',e_cni0:'',e_ct0:'첫 댓글',e_cai1:'fan2',e_cni1:'',e_ct1:'둘째 댓글'});
 const before=JSON.parse(run(`JSON.stringify(FP('ig2'))`));
 for(const [k,v] of Object.entries(base()))field(k,v);
 field('e_ctm0','2027-10-05T20:32',{orig:'2027-10-05T20:32'});
 field('e_ctm1','2027-10-06T09:00',{orig:'2027-10-06T09:00'});
 run(`ui.ed='ig2';saveEd()`);
 let ig=post(run)('ig2');
 assert.equal(ig.comments[0].time,before.comments[0].time);
 assert.equal(ig.comments[1].time,before.comments[1].time);
 assert.equal(run(`msDateField(FP('ig2').comments[0].time)`),'2027-10-05T20:32');
 // 한 댓글의 날짜를 바꾸면 그 댓글만 바뀐다
 for(const [k,v] of Object.entries(base()))field(k,v);
 field('e_ctm0','2027-11-01T08:15',{orig:'2027-10-05T20:32'});
 field('e_ctm1','2027-10-06T09:00',{orig:'2027-10-06T09:00'});
 run(`ui.ed='ig2';saveEd()`);
 ig=post(run)('ig2');
 assert.equal(run(`msDateField(FP('ig2').comments[0].time)`),'2027-11-01T08:15');
 assert.equal(run(`msDateField(FP('ig2').comments[1].time)`),'2027-10-06T09:00');
 // 게시물 날짜를 바꿔도 댓글 날짜를 건드리지 않았으면 기존처럼 상대 간격이 유지된다
 const t0=ig.comments[0].time-ig.time,t1=ig.comments[1].time-ig.time;
 for(const [k,v] of Object.entries(base()))field(k,v);
 field('e_tm','2027-04-07T12:00');
 field('e_ctm0','2027-11-01T08:15',{orig:'2027-11-01T08:15'});
 field('e_ctm1','2027-10-06T09:00',{orig:'2027-10-06T09:00'});
 run(`ui.ed='ig2';saveEd()`);
 ig=post(run)('ig2');
 assert.equal(run(`msDateField(FP('ig2').time)`),'2027-04-07T12:00');
 assert.equal(ig.comments[0].time-ig.time,t0);
 assert.equal(ig.comments[1].time-ig.time,t1);
});

test('인라인 댓글 수정(ceEditor·ceSave)에서도 댓글 작성일을 보고 바꿀 수 있고, 빈 값은 기존 시각을 지킨다',()=>{
 const {run,field}=fixture();
 run(`ui.ce={pid:'ig2',i:0};window.__ce=ceEditor(W(),FP('ig2'),FP('ig2').comments[0],0)`);
 const ce=run('window.__ce');
 assert.match(ce,/id=ce_tm value="2027-10-05T20:32" data-orig="2027-10-05T20:32"/);
 const put=(tm,orig)=>{for(const [k,v] of Object.entries({ce_id:'fan1',ce_nick:'',ce_t:'첫 댓글'}))field(k,v);field('ce_tm',tm,{orig})};
 put('2027-10-05T20:32','2027-10-05T20:32');
 run(`ui.ce={pid:'ig2',i:0};ceSave()`);
 assert.equal(run(`msDateField(FP('ig2').comments[0].time)`),'2027-10-05T20:32');
 put('2027-12-01T10:00','2027-10-05T20:32');
 run(`ui.ce={pid:'ig2',i:0};ceSave()`);
 assert.equal(run(`msDateField(FP('ig2').comments[0].time)`),'2027-12-01T10:00');
 put('','2027-12-01T10:00');
 run(`ui.ce={pid:'ig2',i:0};ceSave()`);
 assert.equal(run(`msDateField(FP('ig2').comments[0].time)`),'2027-12-01T10:00');
});

test('전체 양식 v81·10번 댓글 추가 예시에 **작성일** 지시와 미래 날짜·여러 날짜 안내가 있고, 서비스워커 캐시는 v81이다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v87 기준\)\]/);
 const sec=form.split('\n\n---\n\n').find(c=>c.startsWith('10) 기존 글 댓글만 추가'));
 assert.ok(sec);
 assert.ok(sec.includes('**작성일** 2027-10-05 20:32'));
 assert.ok(sec.includes('미래 날짜도 그대로'));
 assert.ok(sec.includes('새 날짜로 바뀌어요'));
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v87';"));
});
