const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const POSTS=[
 {id:'cm1',platform:'cm',author:'아렌팬',title:'[아렌] 9회 역전승 후기',body:'본문입니다.',club:'아렌 브루인스',comments:[{a:'로얄팬',t:'부럽다',re:-1,time:1000}],time:1000,views:3,likes:0,up:0,lk:[]},
 {id:'cm2',platform:'cm',author:'오션팬',title:'주말 직관 후기',body:'바다가 보이는 구장.',club:'오션 샤크스',comments:[],time:2000,views:7,likes:0,up:0,lk:[]},
 {id:'x1',platform:'x',author:'ballpark',body:'오늘 경기 9회 역전',imgs:[],comments:[],time:2000,likes:0,views:0,rt:0,up:0,lk:[]},
 {id:'x2',platform:'x',author:'ballpark',body:'내일도 직관 간다',imgs:[],comments:[],time:5000,likes:0,views:0,rt:0,up:0,lk:[]},
 {id:'ig1',platform:'ig',author:'seoa',body:'오늘 꽃을 샀다',imgs:[],comments:[],time:3000,likes:0,views:0,rt:0,up:0,lk:[]},
 {id:'yt1',platform:'yt',ch:'ch0',chn:'브루인스 TV',author:'브루인스 TV',title:'홈 개막전 | 하이라이트',len:'1:00',views:1,imgs:[],comments:[],body:'',time:3000,likes:0,lk:[]},
 {id:'ytc1',platform:'ytc',ch:'ch0',chn:'브루인스 TV',author:'브루인스 TV',title:'팬 여러분께',body:'개막전 소식입니다.',imgs:[],comments:[],time:3000,likes:0,lk:[]},
 {id:'ms1',platform:'ms',outlet:'브루인스 스포츠',author:'정하늘',title:'아렌 브루인스 홈 개막전 승리',body:'본문',imgs:[],comments:[],time:4000,msComments:true,msReactions:[0,0,0,0],msKey:'bruins-opening'}
];
function fixture(){
 const store=new Map(),els={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>els[id]??null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[{id:'ch0',name:'브루인스 TV',handle:'@bruins',subs:1}],subs:[],episodes:[],cmPeople:{},last:{},seq:10}]};save=async()=>{};render=()=>{};ui.pv=null;ui.arm='';ui.ur=0;ui.uo='';ui.bc=null;`);
 return {run,els};
}
const parseBlock=(run,text)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(text)}))`));
const split=(run,text)=>JSON.parse(run(`JSON.stringify(splitBlocks(${JSON.stringify(text)}))`));
const registered=(run,paste,base=1000)=>JSON.parse(run(`JSON.stringify(reg(W(),splitBlocks(${JSON.stringify(paste)}),${base},'테스트'))`));
const post=run=>id=>JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(id)}))`));

test('헤더: 댓글 추가 | 플랫폼 | 대상 — 여섯 플랫폼 별칭·굵은글씨·붙여쓴 표기 인식',()=>{
 const {run}=fixture();
 const cases=[['커뮤니티','cm'],['cm','cm'],['게시판','cm'],['X','x'],['Twitter','x'],['트위터','x'],['인스타','ig'],['인스타그램','ig'],['Instagram','ig'],['ig','ig'],['유튜브','yt'],['YouTube','yt'],['yt','yt'],['유튜브 커뮤니티','ytc'],['YouTube Community','ytc'],['ytc','ytc'],['M스포츠','ms'],['M SPORTS','ms'],['ms','ms']];
 for(const [name,plat] of cases){
  for(const head of [`@: 댓글 추가 | ${name} | 대상 글`,`@: **댓글 추가** | ${name} | 대상 글`,`@: 댓글추가|${name}|대상 글`]){
   const p=parseBlock(run,head+'\n**댓글**\n**아렌팬** 안녕');
   assert.equal(p.bad,undefined,head);
   assert.equal(p.platform,'ca',head);
   assert.equal(p.target,plat,head);
   assert.equal(p.query,'대상 글',head);
   assert.equal(p.comments.length,1,head);
  }
 }
 // 플랫폼·대상이 비면 미리보기에서 바로 알 수 있는 오류가 된다.
 assert.match(parseBlock(run,'@: 댓글 추가 | 수영 | 대상').bad,/플랫폼을 알 수 없습니다/);
 assert.match(parseBlock(run,'@: 댓글 추가 | 커뮤니티').bad,/대상 글을 적어 주세요/);
 assert.match(parseBlock(run,'@: 댓글 추가 | 커뮤니티 | 제목\n   \n\n').bad,/추가할 댓글이 없습니다/);
});

test('본문: **댓글**/**답글** 머리글 유무·ㄴ 깊이·추천수를 일괄 등록과 같게 읽는다',()=>{
 const {run}=fixture();
 const text='**댓글**\n**아렌팬** 첫 댓글\nㄴ **오션팬** 대댓글\nㄴㄴ **로얄팬** 대대댓글\n**타이탄팬** 둘째 댓글 | +7 -2';
 const p=parseBlock(run,`@: 댓글 추가 | M스포츠 | bruins-opening\n${text}`);
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re,c.up,c.down]),[
  ['아렌팬','첫 댓글',-1,undefined,undefined],
  ['오션팬','대댓글',0,undefined,undefined],
  ['로얄팬','대대댓글',1,undefined,undefined],
  ['타이탄팬','둘째 댓글',-1,7,2]
 ]);
 const noHead=parseBlock(run,'@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\n**아렌팬** 첫 댓글\nㄴ **오션팬** 대댓글');
 assert.deepEqual(noHead.comments.map(c=>[c.a,c.re]),[['아렌팬',-1],['오션팬',0]]);
 assert.match(parseBlock(run,'@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\nㄴ **아렌팬** 대댓글만').bad,/상위 댓글/);
});

test('블록 나누기: --- 로 나눈 댓글 추가 블록이 앞 게시물에 붙지 않는다',()=>{
 const {run}=fixture();
 const blocks=split(run,'@: **KBO 공식 팬 커뮤니티**\n\n**제목**\n\n본문\n\n---\n\n@: 댓글 추가 | 커뮤니티 | 제목\n**팬** 댓글');
 assert.equal(blocks.length,2);
 assert.match(blocks[1],/^@: 댓글 추가/);
});

test('대상 매칭: 커뮤니티는 완전 일치 → [팀명] 뗀 일치 → 부분 일치 순',()=>{
 const {run}=fixture();
 const find=q=>run(`(caFind(W(),{target:'cm',query:${JSON.stringify(q)}},[])||{}).id`);
 assert.equal(find('[아렌] 9회 역전승 후기'),'cm1');
 assert.equal(find('9회 역전승 후기'),'cm1');
 assert.equal(find('역전승'),'cm1');
 assert.equal(find('직관'),'cm2');
 assert.equal(find('없는 글'),undefined);
});

test('대상 매칭: X·인스타는 @아이디 | 키워드, 키워드가 없으면 그 계정의 최신 글',()=>{
 const {run}=fixture();
 const find=(t,q)=>run(`(caFind(W(),{target:${JSON.stringify(t)},query:${JSON.stringify(q)}},[])||{}).id`);
 assert.equal(find('x','@ballpark | 역전'),'x1');
 assert.equal(find('x','@ballpark | 직관'),'x2');
 assert.equal(find('x','@ballpark'),'x2');
 assert.equal(find('x','@없는사람'),undefined);
 assert.equal(find('ig','@seoa | 꽃'),'ig1');
 assert.equal(find('ig','@seoa'),'ig1');
});

test('대상 매칭: 유튜브 제목(| 포함)·유튜브 커뮤니티 채널|키워드·M스포츠 ID/제목',()=>{
 const {run}=fixture();
 const find=(t,q)=>run(`(caFind(W(),{target:${JSON.stringify(t)},query:${JSON.stringify(q)}},[])||{}).id`);
 assert.equal(find('yt','홈 개막전 | 하이라이트'),'yt1');
 assert.equal(find('yt','개막전'),'yt1');
 assert.equal(find('ytc','브루인스 TV | 개막전'),'ytc1');
 assert.equal(find('ytc','브루인스 TV'),'ytc1');
 assert.equal(find('ms','bruins-opening'),'ms1');
 assert.equal(find('ms','홈 개막전'),'ms1');
 assert.equal(find('ms','없는 기사'),undefined);
});

test('등록: 기존 댓글 뒤에 이어 붙이고 re 인덱스를 기존 개수만큼 민다',()=>{
 const {run}=fixture();
 const paste='@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\n**아렌팬** [아렌] 새 댓글\nㄴ **오션팬** 대댓글';
 const up=registered(run,paste);
 const p=post(run)('cm1');
 assert.deepEqual(p.comments.map(c=>[c.a,c.t,c.re]),[['로얄팬','부럽다',-1],['아렌팬','새 댓글',-1],['오션팬','대댓글',1]]);
 assert.equal(p.comments[1].unread,true);
 assert.equal(p.comments[2].unread,true);
 // `[구단명]`은 구단 색으로 연결되고 본문에서는 사라진다.
 assert.equal(run(`cmIdentity.clubName(W(),FP('cm1').comments[1])`),'아렌 브루인스');
 assert.deepEqual(up.commentAdds,[{postId:'cm1',count:2}]);
 assert.equal(up.ids.length,0);
 assert.equal(run('W().uploads.length'),1);
 // 새 댓글 시간은 기존 마지막 댓글에서 이어지고 지금을 넘지 않는다.
 assert.ok(p.comments[1].time>=1000);
 assert.ok(p.comments[2].time>=p.comments[1].time);
});

test('등록: X·유튜브는 새 계정을 만들고 추천수·고정·채널 운영자 표시를 유지',()=>{
 const {run}=fixture();
 registered(run,'@: 댓글 추가 | X | @ballpark | 역전\n**서아** 답글\nㄴ **차도윤** 대댓글');
 assert.deepEqual(post(run)('x1').comments.map(c=>[c.a,c.re]),[['서아',-1],['차도윤',0]]);
 assert.equal(run('W().accounts.some(a=>a.id==="서아")'),true);
 assert.equal(run('W().accounts.some(a=>a.id==="차도윤")'),true);
 registered(run,'@: 댓글 추가 | 유튜브 | 홈 개막전 | 하이라이트\n[고정] **브루인스 TV** 채널 댓글 | +12 -1\nㄴ **팬** 대댓글');
 const yt=post(run)('yt1');
 assert.deepEqual(yt.comments.map(c=>[c.a,c.t,c.re,c.likes]),[['브루인스 TV','채널 댓글',-1,12],['팬','대댓글',0,0]]);
 assert.equal(yt.comments[0].pin,true);
 assert.equal(yt.comments[0].op,1);
});

test('등록: 같은 붙여넣기에서 방금 올린 글도 대상이 된다',()=>{
 const {run}=fixture();
 const paste='@: **KBO 공식 팬 커뮤니티**\n\n**오늘의 공통 제목**\n\n작성자 | **아렌팬**\n\n본문입니다.\n\n---\n\n@: 댓글 추가 | 커뮤니티 | 오늘의 공통 제목\n**로얄팬** 배치 글에 붙는 댓글';
 const up=registered(run,paste);
 assert.equal(up.ids.length,1);
 const newId=up.ids[0];
 assert.deepEqual(post(run)(newId).comments.map(c=>[c.a,c.t,c.re]),[['로얄팬','배치 글에 붙는 댓글',-1]]);
 assert.deepEqual(up.commentAdds,[{postId:newId,count:1}]);
 assert.equal(post(run)('cm2').comments.length,0);
});

test('등록: 대상 글을 찾지 못하면 조용히 건너뛰지 않고 실패로 남긴다',()=>{
 const {run}=fixture();
 const paste='@: 댓글 추가 | 커뮤니티 | 존재하지 않는 글\n**아렌팬** 댓글\n\n---\n\n@: **KBO 공식 팬 커뮤니티**\n\n**새 글 제목**\n\n작성자 | **아렌팬**\n\n본문';
 const up=registered(run,paste);
 assert.equal(up.ids.length,1);
 assert.equal(up.commentFails,1);
 assert.equal(up.commentAdds,undefined);
 assert.match(up.errors.join(' '),/대상 글을 찾지 못했습니다: 존재하지 않는 글/);
 assert.equal(post(run)('cm1').comments.length,1);
 // 실패해도 올린 원문은 기록에 남는다.
 assert.equal(run('W().uploads.length'),1);
 assert.match(run('W().uploads[0].code'),/존재하지 않는 글/);
});

test('일괄 취소: 이번 배치로 추가한 댓글만 지우고 기존 댓글·다른 글은 남긴다',()=>{
 const {run}=fixture();
 const up=registered(run,'@: 댓글 추가 | X | @ballpark | 역전\n**서아** 답글\nㄴ **차도윤** 대댓글');
 assert.equal(post(run)('x1').comments.length,2);
 run(`undo(${JSON.stringify(up.id)})`);
 assert.equal(post(run)('x1').comments.length,2);
 run(`undo(${JSON.stringify(up.id)})`);
 assert.equal(post(run)('x1').comments.length,0);
 assert.equal(post(run)('cm1').comments.length,1);
 assert.equal(run('W().uploads.length'),0);
});

test('일괄 취소: 나중에 달린 댓글이 있어도 이번 배치 댓글만 지우고 re를 다시 매긴다',()=>{
 const {run}=fixture();
 const up=registered(run,'@: 댓글 추가 | X | @ballpark | 역전\n**서아** 첫 댓글\nㄴ **차도윤** 대댓글');
 assert.deepEqual(post(run)('x1').comments.map(c=>[c.a,c.addedBy]),[['서아',up.id],['차도윤',up.id]]);
 // 사용자가 나중에 일괄 댓글 아래에 답글을 하나 더 달았다.
 run(`FP('x1').comments.push({a:'손님',t:'나중 댓글',re:0,time:9000})`);
 run(`undo(${JSON.stringify(up.id)})`);run(`undo(${JSON.stringify(up.id)})`);
 assert.deepEqual(post(run)('x1').comments.map(c=>[c.a,c.t,c.re]),[['손님','나중 댓글',-1]]);
});

test('일괄 취소: 같은 배치가 다른 글에도 댓글을 붙였으면 그 글에서만 그 개수만큼 지운다',()=>{
 const {run}=fixture();
 const up=registered(run,'@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\n**아렌팬** 하나\n\n---\n\n@: 댓글 추가 | 커뮤니티 | 주말 직관 후기\n**오션팬** 둘');
 assert.equal(post(run)('cm1').comments.length,2);
 assert.equal(post(run)('cm2').comments.length,1);
 assert.deepEqual(up.commentAdds,[{postId:'cm1',count:1},{postId:'cm2',count:1}]);
 run(`undo(${JSON.stringify(up.id)})`);run(`undo(${JSON.stringify(up.id)})`);
 assert.equal(post(run)('cm1').comments.length,1);
 assert.equal(post(run)('cm2').comments.length,0);
});

test('미리보기: 댓글 추가 블록·대상 글·댓글 수를 보여 주고 못 찾으면 경고',()=>{
 const {run}=fixture();
 const paste='@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\n**아렌팬** 하나\nㄴ **오션팬** 둘\n\n---\n\n@: 댓글 추가 | 인스타 | @seoa | 없는키워드\n**팬** 셋';
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(paste)})}`);
 const html=run('pvHtml(W())');
 assert.match(html,/댓글 추가/);
 assert.match(html,/9회 역전승 후기/);
 assert.match(html,/댓글 2개를 이어 붙입니다/);
 assert.match(html,/대상 글을 찾지 못했습니다/);
 assert.match(html,/게시물 0/);
 assert.match(html,/댓글 추가 2\(3개 · 못 찾음 1\)/);
});

test('미리보기: 같은 붙여넣기 위쪽의 새 글을 댓글 대상으로 찾아 준다',()=>{
 const {run}=fixture();
 const paste='@: **KBO 공식 팬 커뮤니티**\n\n**미리보기 공통 제목**\n\n작성자 | **아렌팬**\n\n본문\n\n---\n\n@: 댓글 추가 | 커뮤니티 | 미리보기 공통 제목\n**팬** 댓글';
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(paste)})}`);
 const html=run('pvHtml(W())');
 assert.match(html,/댓글 1개를 이어 붙입니다/);
 assert.doesNotMatch(html,/대상 글을 찾지 못했습니다/);
});

test('붙여넣기: 댓글 사이의 --- 줄은 댓글 본문에 남지 않는다',()=>{
 const {run}=fixture();
 const block=split(run,'@: 댓글 추가 | 커뮤니티 | 9회 역전승 후기\n**아렌팬** 하나\n\n---\n\n**오션팬** 둘')[0];
 const p=parseBlock(run,block);
 assert.deepEqual(p.comments.map(c=>[c.a,c.t]),[['아렌팬','하나'],['오션팬','둘']]);
});
