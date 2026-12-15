const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map(),els={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>els[id]??null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'ig1',platform:'ig',author:'seoa',body:'인스타 게시물',imgs:[],comments:[{a:'old',t:'이전 댓글',re:-1,time:1000}],time:1000,likes:0,views:0,rt:0,up:0,lk:[]},
  {id:'x1',platform:'x',author:'ballpark',body:'트윗 본문',imgs:[],comments:[],time:1000,likes:0,views:0,rt:0,up:0,lk:[]},
  {id:'cm1',platform:'cm',author:'루나팬',title:'[루나] 경기 후기',body:'본문',club:'루나 래빗츠',comments:[],time:1000,views:3,likes:0,up:0,lk:[]},
  {id:'yt1',platform:'yt',ch:'ch0',chn:'래빗츠 TV',author:'래빗츠 TV',title:'홈 개막전',len:'1:00',views:1,imgs:[],comments:[],body:'',time:1000,likes:0,lk:[]},
  {id:'ms1',platform:'ms',outlet:'래빗츠 스포츠',author:'정하늘',title:'기사',body:'본문',imgs:[],comments:[],time:1000,msComments:true,msReactions:[0,0,0,0],msKey:'k1'}
 ],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[{id:'ch0',name:'래빗츠 TV',handle:'@bruins',subs:1}],subs:[],episodes:[],cmPeople:{},last:{},seq:10}]};
 save=async()=>{};render=()=>{};ui.bc=null;ui.rt=null;ui.msReply=null;ui.edit=false;`);
 return {run,context,els};
}
const parsed=(run,text,platform='')=>JSON.parse(run(`JSON.stringify(bulkCommentParse(${JSON.stringify(text)},${JSON.stringify(platform)}))`));
const post=run=>id=>JSON.parse(run(`JSON.stringify(W().posts.find(p=>p.id===${JSON.stringify(id)}))`));

test('파싱: **댓글**/**답글** 머리글이 있어도 없어도 같은 댓글·대댓글 트리',()=>{
 const {run}=fixture();
 const body='**루나팬** 첫 댓글\nㄴ **루멘팬** 대댓글\nㄴㄴ **제니스팬** 대대댓글\n**버텍스팬** 둘째 댓글';
 for(const text of [body,`**댓글**\n\n${body}`,`**답글**\n${body}`]){
  const r=parsed(run,text,'cm');
  assert.equal(r.error,undefined);
  assert.deepEqual(r.comments.map(c=>[c.a,c.t,c.re]),[
   ['루나팬','첫 댓글',-1],['루멘팬','대댓글',0],['제니스팬','대대댓글',1],['버텍스팬','둘째 댓글',-1]
  ]);
 }
 // 이어지는 줄은 같은 댓글의 본문이 된다.
 const cont=parsed(run,'**루나팬** 첫 줄\n둘째 줄\n@없는아이디','');
 assert.equal(cont.comments[0].t,'첫 줄\n둘째 줄\n@없는아이디');
});

test('파싱 오류: 상위 댓글 없는 ㄴ·빈 입력·빈 내용은 저장 전에 막힘',()=>{
 const {run}=fixture();
 assert.match(parsed(run,'ㄴ **루나팬** 대댓글','cm').error,/상위 댓글/);
 assert.match(parsed(run,'   \n\n','cm').error,/추가할 댓글이 없습니다/);
 assert.match(parsed(run,'그냥 문장입니다','cm').error,/첫 댓글/);
 assert.match(parsed(run,'**루나팬**   ','cm').error,/내용이 비어/);
});

test('인스타: 기존 댓글은 그대로 두고 re 인덱스를 기존 개수만큼 밀어서 이어 붙임',()=>{
 const {run}=fixture();
 const r=parsed(run,'**댓글**\n**뉴비** 새 댓글\nㄴ **루키** 대댓글\n**올드팬** 마지막 댓글','ig');
 assert.equal(run('bulkCommentCommit(W(),FP("ig1"),bulkCommentParse('+JSON.stringify('**뉴비** 새 댓글\nㄴ **루키** 대댓글\n**올드팬** 마지막 댓글')+',"ig").comments)'),3);
 const p=post(run)('ig1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re]),[
  ['old','이전 댓글',-1],['뉴비','새 댓글',-1],['루키','대댓글',1],['올드팬','마지막 댓글',-1]
 ]);
 // 시간은 마지막 댓글(1000)에서 7분씩 이어지고 지금을 넘지 않는다.
 assert.deepEqual(p.comments.slice(1).map(c=>c.time),[1000+42e4,1000+2*42e4,1000+3*42e4]);
 // 새 계정은 프로필에서도 열리도록 등록된다.
 assert.deepEqual(p.comments.slice(1).map(c=>c.a).filter(a=>!run(`W().accounts.some(x=>x.id===${JSON.stringify(a)})`)),[]);
 assert.equal(r.error,undefined);
});

test('X: 새 계정 등록과 대댓글 부모 인덱스',()=>{
 const {run}=fixture();
 run(`bulkCommentCommit(W(),FP("x1"),bulkCommentParse("**댓글**\\n**서아** 답글\\nㄴ **차도윤** 대댓글","x").comments)`);
 const p=post(run)('x1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.re]),[['서아',-1],['차도윤',0]]);
 assert.equal(run('W().accounts.some(a=>a.id==="서아")'),true);
 assert.equal(run('W().accounts.some(a=>a.id==="차도윤")'),true);
});

test('커뮤니티: [구단명] 색·[인물: id] 묶기·unread·본문에서 표기 제거',()=>{
 const {run}=fixture();
 run(`bulkCommentCommit(W(),FP("cm1"),bulkCommentParse("**루나팬** [루나] 첫 댓글\\nㄴ **루멘팬** 대댓글\\n**제니스팬** [인물: royal1] 같은 인물\\n**제니스팬** [인물: royal1] 두 번째","cm").comments)`);
 const p=post(run)('cm1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re,c.unread]),[
  ['루나팬','첫 댓글',-1,true],['루멘팬','대댓글',0,true],['제니스팬','같은 인물',-1,true],['제니스팬','두 번째',-1,true]
 ]);
 // [루나]은 구단 색으로 이어지고, 같은 [인물: royal1]은 한 사람으로 묶인다.
 const club=run('cmIdentity.clubName(W(),FP("cm1").comments[0])');
 assert.equal(club,'루나 래빗츠');
 assert.match(run('cmIdentity.name(W(),FP("cm1").comments[0].a,FP("cm1").comments[0],FP("cm1"))'),/cm-name/);
 assert.equal(run('cmIdentity.get(W(),"text:royal1").nick'),'제니스팬');
 assert.equal(p.comments[2].cmPerson,p.comments[3].cmPerson);
 assert.equal(run('Object.keys(W().cmPeople).length'),3);
});

test('유튜브: | +12 -1 추천수·채널 운영자 표시·[고정]',()=>{
 const {run}=fixture();
 run(`bulkCommentCommit(W(),FP("yt1"),bulkCommentParse("**래빗츠 TV** 채널 댓글 | +12 -1\\n[고정] **팬** 일반 댓글\\nㄴ **팬2** 대댓글","yt").comments)`);
 const p=post(run)('yt1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re]),[
  ['래빗츠 TV','채널 댓글',-1],['팬','일반 댓글',-1],['팬2','대댓글',1]
 ]);
 assert.equal(p.comments[0].likes,12);assert.equal(p.comments[0].op,1);
 assert.equal(p.comments[1].pin,true);assert.equal(p.comments[1].op,undefined);
 assert.equal(run('W().accounts.some(a=>a.id==="팬")'),true);
});

test('M스포츠: | +n -n을 up·down으로, 부모 인덱스와 시간',()=>{
 const {run}=fixture();
 run(`bulkCommentCommit(W(),FP("ms1"),bulkCommentParse("**루나팬** 첫 댓글 | +7 -2\\nㄴ **루멘팬** 대댓글 | +1 -0\\n**제니스팬** 마지막","ms").comments)`);
 const p=post(run)('ms1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re,c.up,c.down]),[
  ['루나팬','첫 댓글',-1,7,2],['루멘팬','대댓글',0,1,0],['제니스팬','마지막',-1,0,0]
 ]);
 assert.ok(p.comments.every(c=>c.time>1000));
 assert.ok(p.comments.every(c=>c.time<=run('Math.max(FP("ms1").time,postNow(W()))')));
});

test('특정 댓글을 부모로 지정하면 새 댓글이 그 답글로 붙음',()=>{
 const {run}=fixture();
 run(`bulkCommentCommit(W(),FP("ig1"),bulkCommentParse("**뉴비** 새 댓글\\n**루키** 둘째","ig").comments,0)`);
 const p=post(run)('ig1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.re]),[['old',-1],['뉴비',0],['루키',0]]);
});

test('버튼·모달: 댓글 일괄 추가 진입점과 형식 안내, 오류 표시',()=>{
 const {run,els}=fixture();
 const bar=run('bcBar(FP("cm1"))');
 assert.match(bar,/댓글 일괄 추가/);assert.match(bar,/bcOpen\('cm1'\)/);
 assert.match(run('bcBar(FP("ms1"))'),/bcOpen\('ms1'\)/);
 run('ui.bc={pid:"ig1",text:"**뉴비** 안녕",error:"",rt:-1,reply:false}');
 const html=run('bcHtml(W())');
 assert.match(html,/placeholder="\*\*닉네임\*\* 댓글 내용&#10;ㄴ \*\*대댓글\*\* 내용"/);
 assert.match(html,/댓글 일괄 추가/);
 assert.match(html,/\*\*뉴비\*\* 안녕/);
 assert.match(html,/기존 댓글 1개 뒤에 이어 붙입니다/);
 assert.match(html,/bcAdd\(\)/);
 run('ui.bc.error="ㄴ 대댓글의 상위 댓글이 없습니다."');
 assert.match(run('bcHtml(W())'),/bc-err/);
 // 커뮤니티 모달은 구단·인물 표기 안내를 보여 준다.
 run('ui.bc={pid:"cm1",text:"",error:"",rt:-1,reply:false}');
 assert.match(run('bcHtml(W())'),/\[구단명\]/);
});

test('추가 실행: 형식 오류면 아무 것도 저장하지 않고 오류를 남김',()=>{
 const {run,els}=fixture();
 els.bc_t={value:'ㄴ **루나팬** 대댓글만 있음'};
 els.bc_reply={checked:false};
 run('ui.bc={pid:"ig1",text:"",error:"",rt:-1,reply:false}');
 run('bcAdd()');
 assert.equal(run('FP("ig1").comments.length'),1);
 assert.match(run('ui.bc.error'),/상위 댓글/);
});

test('추가 실행: 정상 입력이면 모달을 닫고 댓글을 저장',()=>{
 const {run,els}=fixture();
 els.bc_t={value:'**댓글**\n**뉴비** 안녕\nㄴ **루키** 반가워'};
 els.bc_reply={checked:false};
 run('ui.bc={pid:"x1",text:"",error:"",rt:-1,reply:false}');
 run('bcAdd()');
 assert.equal(run('ui.bc'),null);
 const p=post(run)('x1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re]),[['뉴비','안녕',-1],['루키','반가워',0]]);
});
