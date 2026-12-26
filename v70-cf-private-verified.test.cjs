const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v70 — 인스스 친친 · X 비계 · 파딱(인증) 배지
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
const w=mkWorld('테스트');w.id='w';
w.accounts=[
 {id:'pipi_daily',nick:'피피',emoji:'🥕',bio:'',type:'인플루언서',verified:true,club:'',followers:100,following:10},
 {id:'other_user',nick:'다른',emoji:'🌷',bio:'',type:'팬',verified:false,club:'',followers:10,following:10},
 {id:'seen_user',nick:'읽음',emoji:'🎬',bio:'',type:'팬',verified:false,club:'',followers:10,following:10},
 {id:'luna_rabbits',nick:'루나 래빗츠',emoji:'🐰',bio:'',type:'구단',verified:true,club:'',followers:10,following:10,protected:true},
 {id:'priv_only',nick:'비계만',emoji:'🔐',bio:'',type:'팬',verified:false,club:'',followers:10,following:10,protected:true},
 {id:'vf_only',nick:'파딱만',emoji:'⚾',bio:'',type:'팬',verified:true,club:'',followers:10,following:10},
 {id:'fan_a',nick:'팬에이',emoji:'🐻',bio:'',type:'팬',verified:false,club:'',followers:10,following:10}
];
w.posts=[
 {id:'st1',platform:'igs',author:'pipi_daily',body:'친친 스토리',time:100,imgs:[],comments:[],cf:true},
 {id:'st2',platform:'igs',author:'other_user',body:'일반 스토리',time:200,imgs:[],comments:[]},
 {id:'st3',platform:'igs',author:'seen_user',body:'읽은 친친',time:300,imgs:[],comments:[],cf:true},
 {id:'ig1',platform:'ig',author:'pipi_daily',body:'피드 글',time:400,imgs:[],comments:[{a:'pipi_daily',t:'내 댓글',re:-1},{a:'fan_a',t:'팬 댓글',re:-1}]},
 {id:'x0',platform:'x',author:'luna_rabbits',body:'원본 트윗',time:500,imgs:[],comments:[],likes:5,rt:1,views:100,protected:true},
 {id:'x1',platform:'x',author:'luna_rabbits',body:'비계+파딱 트윗',time:600,imgs:[],comments:[{a:'luna_rabbits',t:'내 답글',re:-1},{a:'fan_a',t:'일반 답글',re:-1}],likes:10,rt:2,views:1000,quoteId:'x0',quote:'luna_rabbits'},
 {id:'x2',platform:'x',author:'priv_only',body:'계정 비계만',time:700,imgs:[],comments:[]},
 {id:'x3',platform:'x',author:'vf_only',body:'계정 파딱만',time:800,imgs:[],comments:[]},
 {id:'x4',platform:'x',author:'fan_a',body:'아무 표시 없음',time:900,imgs:[],comments:[]}
];
w.dms=[{id:'d1',members:['pipi_daily','fan_a'],msgs:[{id:'m1',from:'pipi_daily',text:'안녕',time:1000}]}];
w.seen={st3:1};
S={cur:'w',worlds:[w]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='ig';ui.view=null;ui.story=null;ui.edit=false;ui.ed=null;ui.eda=null;ui.np=null;ui.seen={};`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 const box=(id,checked)=>{elements[id]={checked};return elements[id]};
 const P=src=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
 return {run,field,box,P};
}
const IG_HEAD='@: Instagram Story | pipi_daily';
const X_HEAD='@: X | luna_rabbits';
const DATE='\n**작성일** 2026-12-24 10:00';
// 파딱·비계·친친 글에 이모지/문자 기호가 새로 끼어들지 않았는지 본다.
const NO_EMOJI=/[🔒🔓⭐★☆✓✔☑✅]/u;

/* ---------- 1. 인스스 친친 파싱 ---------- */
test('인스스 친친: **친친**·**친한친구**·**공개범위** 줄의 예/네/true/O/y/1을 cf로 읽고 본문에서 줄을 지운다',()=>{
 const {P}=fixture();
 for(const line of ['**친친** 예','**친친** 네','**친친** true','**친친** O','**친친** y','**친친** 1','**친친** YES','**친한친구** 예','**공개범위** 친친','**공개범위** 친한 친구','**공개범위** close friends','공개 범위: 친한 친구']){
  const p=P(`${IG_HEAD}${DATE}\n${line}\n오늘의 스토리`);
  assert.equal(p.bad,undefined,line);
  assert.equal(p.platform,'igs',line);
  assert.equal(p.cf,true,line);
  assert.equal(p.body,'오늘의 스토리',line);
 }
 const plain=P(`${IG_HEAD}${DATE}\n오늘의 스토리`);
 assert.equal(plain.cf,undefined);
 assert.equal(plain.body,'오늘의 스토리');
});

test('인스스 친친 인라인 태그 [친친]·[친한친구]는 본문에서 지워지고 cf가 된다',()=>{
 const {P}=fixture();
 for(const tag of ['[친친]','[친한친구]','[친한 친구]','[ close friends ]']){
  const p=P(`${IG_HEAD}${DATE}\n${tag} 오늘의 스토리`);
  assert.equal(p.cf,true,tag);
  assert.equal(p.body,'오늘의 스토리',tag);
  assert.ok(!p.body.includes('['),tag);
 }
 // 줄 가운데 태그도 지운다.
 const mid=P(`${IG_HEAD}${DATE}\n오늘 [친친] 스토리`);
 assert.equal(mid.cf,true);
 assert.equal(mid.body,'오늘 스토리');
});

test('인스스 친친 아니오/해제는 켜지 않고 줄만 정리한다 · 친친은 스토리에만 적용된다',()=>{
 const {P}=fixture();
 const off=P(`${IG_HEAD}${DATE}\n**친친** 아니오\n일반 스토리`);
 assert.equal(off.cf,undefined);
 assert.equal(off.body,'일반 스토리');
 const pub=P(`${IG_HEAD}${DATE}\n**공개범위** 전체 공개\n전체 스토리`);
 assert.equal(pub.cf,undefined);
 assert.equal(pub.body,'전체 스토리');
 // 인스타 피드 글의 **친친** 예 줄은 스토리 전용이라 본문 그대로 둔다.
 const feed=P(`@: Instagram | pipi_daily${DATE}\n**친친** 예\n피드 글`);
 assert.equal(feed.cf,undefined);
 assert.equal(feed.platform,'ig');
});

/* ---------- 2. X 비계 파싱 ---------- */
test('X 비계: **비계**·**비공개**·**공개범위** 줄의 예/네/true/O/y/1을 protected로 읽고 줄을 지운다',()=>{
 const {P}=fixture();
 for(const line of ['**비계** 예','**비계** 네','**비계** true','**비계** O','**비계** y','**비계** 1','**비공개** 예','**비공개 계정** 네','**공개범위** 비계','**공개범위** 비공개','**공개범위** 프로텍트','**공개범위** protected','공개 범위: 비계']){
  const p=P(`${X_HEAD}${DATE}\n${line}\n비공개 트윗 본문`);
  assert.equal(p.bad,undefined,line);
  assert.equal(p.platform,'x',line);
  assert.equal(p.protected,true,line);
  assert.equal(p.body,'비공개 트윗 본문',line);
 }
 const plain=P(`${X_HEAD}${DATE}\n평범한 트윗`);
 assert.equal(plain.protected,undefined);
 const off=P(`${X_HEAD}${DATE}\n**비계** 아니오\n공개 트윗`);
 assert.equal(off.protected,undefined);
 assert.equal(off.body,'공개 트윗');
 const pub=P(`${X_HEAD}${DATE}\n**공개범위** 전체 공개\n공개 트윗`);
 assert.equal(pub.protected,undefined);
});

test('X 비계 인라인 태그 [비계]·[비공개]는 본문에서 지워지고 protected가 된다',()=>{
 const {P}=fixture();
 for(const tag of ['[비계]','[비공개]','[비공개 계정]','[프로텍트]']){
  const p=P(`${X_HEAD}${DATE}\n${tag} 비밀 트윗입니다`);
  assert.equal(p.protected,true,tag);
  assert.equal(p.body,'비밀 트윗입니다',tag);
 }
 // 인스타 스토리에는 X 비계가 적용되지 않는다.
 const igs=P(`${IG_HEAD}${DATE}\n[비계] 아닌 태그`);
 assert.equal(igs.protected,undefined);
 assert.ok(igs.body.includes('[비계]'));
});

/* ---------- 3. 파딱(인증) 파싱 ---------- */
test('파딱: **파딱**·**인증**·**공식** 줄과 [파딱] 태그를 읽어 작성자 계정을 인증한다',()=>{
 const {run,P}=fixture();
 for(const line of ['**파딱** 예','**파딱** true','**인증** Y','**인증** 예','**인증 배지** 네','**공식** 예','**공식 계정** O']){
  const p=P(`@: X | vf_only${DATE}\n${line}\n인증 트윗`);
  assert.equal(p.authorVerified,true,line);
  assert.equal(p.body,'인증 트윗',line);
 }
 const tag=P(`@: Instagram | pipi_daily${DATE}\n[파딱] 인스타 글`);
 assert.equal(tag.authorVerified,true);
 assert.equal(tag.body,'인스타 글');
 assert.equal(tag.platform,'ig');
 const igstory=P(`${IG_HEAD}${DATE}\n[인증] 스토리`);
 assert.equal(igstory.authorVerified,true);
 assert.equal(igstory.body,'스토리');
 // reg가 계정의 verified를 켜고 임시 authorVerified 표시는 게시물에서 지운다.
 run(`W().posts=[];W().hashes=[];W().uploads=[];W().accounts=W().accounts.filter(a=>a.id!=='fresh_vf');`);
 const u=run(`JSON.stringify(reg(W(),[${JSON.stringify(`@: X | fresh_vf${DATE}\n**파딱** 예\n**비계** 예\n새 계정 트윗`)}],Date.now(),'직접 작성',false,null))`);
 const res=JSON.parse(u);
 assert.equal(res.ids.length,1);
 const p=JSON.parse(run(`JSON.stringify(FP(${JSON.stringify(res.ids[0])}))`));
 assert.equal(p.protected,true);
 assert.equal(p.authorVerified,undefined);
 assert.equal(p.body,'새 계정 트윗');
 assert.equal(run(`acc(W(),'fresh_vf').verified`),true);
});

/* ---------- 4. 배지 SVG ---------- */
test('파딱 배지: 레퍼런스 별 실루엣 SVG(인스타 #0095f6 · X #1d9bf0)와 흰 체크, 이모지 없음',()=>{
 const {run}=fixture();
 const ig=run(`vfSvg('ig')`);
 const x=run(`vfSvg('x')`);
 assert.ok(ig.includes('#0095f6'));
 assert.ok(x.includes('#1d9bf0'));
 assert.ok(!ig.includes('#1d9bf0'));
 assert.ok(!x.includes('#0095f6'));
 for(const svg of [ig,x]){
  assert.match(svg,/^<svg class="vfb /);
  assert.match(svg,/viewBox="0 0 24 24"/);
  assert.match(svg,/fill="none"/);
  assert.match(svg,/stroke="#fff"/);
  assert.match(svg,new RegExp('fill="'+(ig===svg?'#0095f6':'#1d9bf0')+'"'));
  assert.match(svg,/stroke-width="1.5"/);
  assert.match(svg,/stroke-linecap="round"/);
  assert.match(svg,/stroke-linejoin="round"/);
  assert.match(svg,/vertical-align:middle/);
  assert.ok(!NO_EMOJI.test(svg),'이모지 금지: '+svg);
  assert.ok(!svg.includes('✔')&&!svg.includes('✓')&&!svg.includes('★'));
 }
 // 별 실루엣은 11갈래 둥근 별(모서리마다 Q 곡선 2개 = 22개).
 const star=run('VF_STAR');
 assert.equal((star.match(/Q/g)||[]).length,22);
 assert.match(star,/^M[\d.]+ [\d.]+ Q/);
 // 플랫폼별 색 차이와 verified=false일 때 빈 문자열.
 assert.ok(run(`vf({verified:true},'ig')`).includes('#0095f6'));
 assert.ok(run(`vf({verified:true},'x')`).includes('#1d9bf0'));
 assert.equal(run(`vf({verified:false},'ig')`),'');
 assert.equal(run(`vf({},'x')`),'');
});

test('X 잠금 아이콘: 모노크롬 currentColor 인라인 padlock SVG(이모지 금지)',()=>{
 const {run}=fixture();
 const lock=run('XLK');
 assert.match(lock,/^<svg class="xlk" /);
 assert.match(lock,/stroke="currentColor"/);
 assert.match(lock,/fill="currentColor"/);
 assert.match(lock,/fill-rule="evenodd"/);
 assert.match(lock,/aria-label="비공개 계정"/);
 assert.match(lock,/vertical-align:middle/);
 assert.ok(!NO_EMOJI.test(lock),'이모지 금지');
 assert.equal(run(`xLockAcc({protected:true})`),lock);
 assert.equal(run(`xLockAcc({private:true})`),lock);
 assert.equal(run(`xLockAcc({})`),'');
});

/* ---------- 5. IG 렌더링 ---------- */
test('인스타 파딱은 피드 머리·프로필·댓글·DM 목록·DM 머리에서 인스타 파랑(#0095f6) SVG로 붙는다',()=>{
 const {run}=fixture();
 const feed=run(`igView(W())`);
 // 피드 게시물 머리
 assert.match(feed,/<b>pipi_daily<\/b><svg class="vfb vfb-ig"[^>]*>.*?#0095f6/);
 // 인증 안 된 계정은 배지가 없다.
 assert.equal(run(`vf(acc(W(),'fan_a'),'ig')`),'');
 // 프로필 머리
 run(`ui.view={t:'prof',id:'pipi_daily',pl:'ig'}`);
 const prof=run(`igView(W())`);
 assert.match(prof,/<b>피피<\/b><svg class="vfb vfb-ig"/);
 assert.ok(prof.includes('#0095f6'));
 assert.ok(!prof.includes('class="xlk"'),'IG 프로필에는 X 잠금이 없어요');
 // IG 댓글: 인증 계정 댓글에만 배지
 const cm=run(`icm(FP('ig1'),W())`);
 assert.equal((cm.match(/class="vfb vfb-ig"/g)||[]).length,1);
 assert.ok(cm.includes('#0095f6'));
 // DM 목록
 run(`ui.view={t:'dm'}`);
 const list=run(`dmView(W())`);
 assert.match(list,/<b>@pipi_daily<\/b><svg class="vfb vfb-ig"/);
 assert.ok(list.includes('#0095f6'));
 // DM 대화방 머리(두 참가자 표시)
 run(`ui.view={t:'dm',id:'d1'}`);
 const thread=run(`dmView(W())`);
 assert.match(thread,/<b>@pipi_daily<\/b><svg class="vfb vfb-ig"/);
});

test('인스스 친친: 안 읽은 친친 스토리는 초록 링, 다 읽으면 회색 링, 일반 스토리는 무지개 링',()=>{
 const {run}=fixture();
 const box=run(`igView(W())`);
 assert.match(box,/igOpenStory\('pipi_daily'\)"><span class="ring cf">/);
 assert.match(box,/igOpenStory\('other_user'\)"><span class="ring">/);
 assert.match(box,/igOpenStory\('seen_user'\)"><span class="ring seen">/);
 assert.equal(run(`igAccCF(W(),'pipi_daily')`),true);
 assert.equal(run(`igAccCF(W(),'other_user')`),false);
 assert.equal(run(`igAccCF(W(),'seen_user')`),false);
 assert.ok(html.includes('.ring.cf{background:linear-gradient(45deg,#1cd14f,#00ba3c)}'));
});

test('스토리 뷰어 머리: 친친이면 초록 별 알약 + 파딱이면 IG 파랑 배지가 나란히 있고 390px에서 넘치지 않게 줄임',()=>{
 const {run}=fixture();
 run(`ui.story={a:'pipi_daily',i:0}`);
 const ov=run(`storyOv(W())`);
 assert.match(ov,/<span class=st-hd><span class=av[^>]*>.*?<\/span><b>pipi_daily<\/b><svg class="vfb vfb-ig"/);
 assert.match(ov,/<span class="cfpill"><svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"[^>]*><path d="M[^"]+" fill="#fff"\/><\/svg>친한 친구<\/span>/);
 assert.ok(ov.includes('#0095f6'));
 assert.ok(html.includes('.cfpill{')&&html.includes('background:#1cd14f'));
 assert.ok(!NO_EMOJI.test(ov));
 // 친친이 아닌 스토리에는 알약이 없다.
 run(`ui.story={a:'other_user',i:0}`);
 const plain=run(`storyOv(W())`);
 assert.ok(!plain.includes('cfpill'));
 assert.ok(!plain.includes('친한 친구'));
 // CSS: 초록 알약과 머리 줄임
 assert.ok(run('cfPill()').includes('cfpill'));
 assert.ok(html.includes('.st-hd b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'));
});

/* ---------- 6. X 렌더링 ---------- */
test('X 타임라인·상세·인용·프로필·답글: 파딱은 X 파랑(#1d9bf0), 비계는 잠금 SVG가 이름 옆에 붙는다',()=>{
 const {run}=fixture();
 // 타임라인: luna_rabbits는 계정 verified+protected이자 글 protected
 const tl=run(`xp(W(),FP('x1'),1)`);
 assert.match(tl,/<b>루나 래빗츠<\/b><svg class="vfb vfb-x"[^>]*>.*?#1d9bf0.*?<\/svg><svg class="xlk"/);
 const nameAt=tl.indexOf('<b>루나 래빗츠</b>'),vfAt=tl.indexOf('vfb-x'),lockAt=tl.indexOf('xlk');
 assert.ok(nameAt<vfAt&&vfAt<lockAt,'이름 → 파딱 → 잠금 순서로 나란히');
 // 상세
 run(`ui.view={t:'post',id:'x1'}`);
 const detail=run(`xView(W())`);
 assert.ok(detail.includes('data-xview="detail"'));
 assert.match(detail,/<b>루나 래빗츠<\/b><svg class="vfb vfb-x"[^>]*>.*?<\/svg><svg class="xlk"/);
 // 인용 카드도 원글 작성자의 파딱+잠금을 보여 준다.
 assert.match(detail,/<div class=qt [^>]*>.*?<b>루나 래빗츠<\/b><svg class="vfb vfb-x"[^>]*>.*?<\/svg><svg class="xlk"/);
 // 답글: luna_rabbits 댓글에만 배지+잠금, fan_a 댓글에는 없다.
 const rep=run(`xrep(FP('x1'),W())`);
 assert.equal((rep.match(/class="vfb vfb-x"/g)||[]).length,1);
 assert.equal((rep.match(/class="xlk"/g)||[]).length,1);
 assert.match(rep,/<b>루나 래빗츠<\/b><svg class="vfb vfb-x"[^>]*>.*?<\/svg><svg class="xlk"/);
 // 프로필 머리
 run(`ui.view={t:'prof',id:'luna_rabbits',pl:'x'}`);
 const prof=run(`xView(W())`);
 assert.match(prof,/<b>루나 래빗츠<\/b><svg class="vfb vfb-x"[^>]*>.*?<\/svg><svg class="xlk"/);
 assert.ok(prof.includes('#1d9bf0'));
 assert.ok(!NO_EMOJI.test(tl)&&!NO_EMOJI.test(detail)&&!NO_EMOJI.test(rep));
});

test('X 비계: 글 단위 protected와 계정 단위 protected/private 둘 다 잠금이 붙고 일반 계정은 붙지 않는다',()=>{
 const {run}=fixture();
 // 계정 protected만 있는 글
 const accOnly=run(`xp(W(),FP('x2'),1)`);
 assert.ok(accOnly.includes('class="xlk"'));
 assert.ok(!accOnly.includes('vfb-x'));
 // 파딱만 있는 글
 const vfOnly=run(`xp(W(),FP('x3'),1)`);
 assert.ok(vfOnly.includes('class="vfb vfb-x"'));
 assert.ok(!vfOnly.includes('class="xlk"'));
 // 아무 표시 없음
 const plain=run(`xp(W(),FP('x4'),1)`);
 assert.ok(!plain.includes('class="xlk"')&&!plain.includes('vfb-'));
 // 글 단위 protected(계정은 비계 아님)도 잠금이 붙는다.
 run(`W().accounts.push({id:'one_off',nick:'한번만',emoji:'⚾',type:'팬',verified:false,followers:0,following:0});
W().posts.push({id:'x5',platform:'x',author:'one_off',body:'글 단위 비계',time:950,imgs:[],comments:[],protected:true});`);
 const post=run(`xp(W(),FP('x5'),1)`);
 assert.ok(post.includes('class="xlk"'));
 // 실제 X 잠금 실루엣은 currentColor라 테마 색을 그대로 따른다.
 assert.ok(run('XLK').includes('stroke="currentColor"'));
 // 계정에 legacy private만 있어도 비계로 본다.
 assert.equal(run(`xProtAcc({private:true})`),true);
});

test('파딱+비계가 같이 있어도 이름 바로 뒤에 붙어 줄바꿈 없이 나란히 선다',()=>{
 const {run}=fixture();
 const html=run(`xp(W(),FP('x1'),1)`);
 const between=html.match(/<b>루나 래빗츠<\/b>(.*?)<span class=mut>/)[1];
 assert.ok(between.includes('vfb vfb-x')&&between.includes('class="xlk"'));
 assert.ok(!between.includes('</div>')&&!between.includes('<br>')&&!between.includes('\n'));
 assert.ok(between.indexOf('vfb')<between.indexOf('xlk'));
});

/* ---------- 7. 토글 UI ---------- */
test('IG 스토리 수정 화면에는 친친(초록 링)·파딱 체크박스가, X 수정 화면에는 비계·파딱 체크박스가 있다',()=>{
 const {run}=fixture();
 run(`ui.ed='st1'`);
 const igs=run(`edHtml(W())`);
 assert.match(igs,/id=e_cf checked/);
 assert.match(igs,/id=e_vf checked/);
 assert.ok(igs.includes('친친(초록 링)'));
 assert.ok(igs.includes('파딱(인증 배지)'));
 run(`ui.ed='st2'`);
 assert.match(run(`edHtml(W())`),/id=e_cf >/);
 run(`ui.ed='x1'`);
 const x=run(`edHtml(W())`);
 assert.match(x,/id=e_prot checked/);
 assert.match(x,/id=e_vf checked/);
 assert.ok(x.includes('비계(비공개 계정)'));
 run(`ui.ed='x2'`);
 // 글 단위 protected 없이 계정이 비계여도 체크되어 보인다.
 const x2=run(`edHtml(W())`);
 assert.match(x2,/id=e_prot checked/);
 assert.match(x2,/id=e_vf >/);
});

test('+ 새 게시물: IG 스토리는 친친·파딱, X는 비계·파딱 체크박스가 보이고 다른 플랫폼에서는 숨는다',()=>{
 const {run}=fixture();
 run(`ui.np={pl:'igs'}`);
 const igs=run(`npHtml(W())`);
 assert.match(igs,/id=n_mu style="display:block/);
 assert.match(igs,/id=n_cf>/);
 assert.match(igs,/id=n_igvf>/);
 assert.ok(igs.includes('친친(초록 링)'));
 run(`ui.np={pl:'x'}`);
 const x=run(`npHtml(W())`);
 assert.match(x,/id=n_xq style="display:block/);
 assert.match(x,/id=n_prot>/);
 assert.match(x,/id=n_xvf>/);
 assert.ok(x.includes('비계(비공개 계정)'));
 run(`ui.np={pl:'ig'}`);
 const ig=run(`npHtml(W())`);
 assert.match(ig,/id=n_mu style="display:none/);
 assert.match(ig,/id=n_xq style="display:none/);
 // 숨은 패널 안에 있어 보이지 않는다.
 assert.match(ig,/<div id=n_mu style="display:none[^>]*><div class=tog-row><label class=tog><input type=checkbox id=n_cf>/);
 assert.match(ig,/<div id=n_xq style="display:none[^>]*><div class=tog-row><label class=tog><input type=checkbox id=n_prot>/);
});

test('프로필 편집 화면: 파딱·비계 체크박스가 현재 account 값(protected/private 포함)을 보여 준다',()=>{
 const {run}=fixture();
 run(`ui.eda='luna_rabbits'`);
 const ed=run(`eaHtml(W())`);
 assert.match(ed,/id=a_v checked/);
 assert.match(ed,/id=a_p checked/);
 assert.ok(ed.includes('파딱(인증 배지)'));
 assert.ok(ed.includes('비계(비공개 계정)'));
 run(`ui.eda='other_user'`);
 const plain=run(`eaHtml(W())`);
 assert.match(plain,/id=a_v >/);
 assert.match(plain,/id=a_p >/);
});

test('관리 탭 계정 줄: 파딱 Y · 비계 Y를 읽고 목록에 [파딱] [비계]로 표시한다',()=>{
 const {run,field}=fixture();
 run(`window.__admin=adminView(W())`);
 const view=run('window.__admin');
 assert.ok(view.includes('[파딱]'));
 assert.ok(view.includes('[비계]'));
 assert.ok(view.includes('파딱 Y | 비계 Y'));
 field('at','new_acc | 새 계정 | 🙂 | 팬 | | Y | Y');
 run(`addAcc()`);
 const a=JSON.parse(run(`JSON.stringify(W().accounts.find(a=>a.id==='new_acc'))`));
 assert.equal(a.verified,true);
 assert.equal(a.protected,true);
 // 기존 형식(7번째 칸 없음)은 그대로 둔다.
 field('at','luna_rabbits | 루나 래빗츠 | 🐰 | 구단 | | Y');
 run(`addAcc()`);
 assert.equal(run(`xProtAcc(W().accounts.find(a=>a.id==='luna_rabbits'))`),true);
});

/* ---------- 8. 저장 경로 ---------- */
test('+ 새 게시물에서 친친·파딱을 체크하면 **친친** 예·**파딱** 예가 붙어 저장되고 스토리 cf·계정 verified가 된다',()=>{
 const {run,field,box}=fixture();
 const base={n_pl:'igs',n_body:'체크박스 스토리',n_tm:'2026-12-24 11:00',n_new:'new_story',n_acc:'new_story',n_newnick:'',n_mk:'',n_mt:'',n_mq:'',n_mqa:'',n_ma:''};
 for(const [id,v] of Object.entries(base))field(id,v);
 box('n_cf',true);box('n_igvf',true);
 run(`ui.np={pl:'igs'};npSave()`);
 const p=JSON.parse(run(`JSON.stringify(vis(W(),'igs')[0])`));
 assert.equal(p.platform,'igs');
 assert.equal(p.author,'new_story');
 assert.equal(p.cf,true);
 assert.equal(p.body,'체크박스 스토리');
 assert.equal(run(`acc(W(),'new_story').verified`),true);
 assert.equal(p.authorVerified,undefined);
 // 체크하지 않으면 cf도 verified도 없다.
 for(const [id,v] of Object.entries({...base,n_body:'그냥 스토리',n_new:'plain_story',n_acc:'plain_story'}))field(id,v);
 box('n_cf',false);box('n_igvf',false);
 run(`ui.np={pl:'igs'};npSave()`);
 const q=JSON.parse(run(`JSON.stringify(vis(W(),'igs')[0])`));
 assert.equal(q.cf,undefined);
 assert.equal(q.body,'그냥 스토리');
 assert.equal(run(`acc(W(),'plain_story').verified`),false);
});

test('+ 새 게시물에서 X 비계를 체크하면 **비계** 예가 붙어 protected로 저장된다',()=>{
 const {run,field,box}=fixture();
 const base={n_pl:'x',n_body:'비계 체크 트윗',n_tm:'2026-12-24 11:10',n_new:'x_priv',n_acc:'x_priv',n_newnick:'',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''};
 for(const [id,v] of Object.entries(base))field(id,v);
 box('n_prot',true);box('n_xvf',false);
 run(`ui.np={pl:'x'};npSave()`);
 const p=JSON.parse(run(`JSON.stringify(vis(W(),'x')[0])`));
 assert.equal(p.platform,'x');
 assert.equal(p.author,'x_priv');
 assert.equal(p.protected,true);
 assert.equal(p.body,'비계 체크 트윗');
 assert.equal(run(`acc(W(),'x_priv').verified`),false);
});

test('게시물 수정 저장(appEd)이 e_cf·e_prot·e_vf 체크박스를 게시물과 계정에 반영한다',()=>{
 const {run,field,box}=fixture();
 // st2(친친 아님, other_user 비인증)를 친친+파딱으로
 run(`ui.ed='st2'`);
 field('e_b','수정된 스토리');
 field('e_tm','2026-12-24 10:00');
 field('e_a','other_user');field('e_nick','다른');
 field('e_l',0);field('e_v',0);
 box('e_cf',true);box('e_vf',true);
 run(`appEd()`);
 let p=JSON.parse(run(`JSON.stringify(FP('st2'))`));
 assert.equal(p.cf,true);
 assert.equal(p.body,'수정된 스토리');
 assert.equal(run(`acc(W(),'other_user').verified`),true);
 // 다시 끄면 지워진다.
 run(`ui.ed='st2'`);
 field('e_b','수정된 스토리');field('e_tm','2026-12-24 10:00');field('e_a','other_user');field('e_nick','다른');field('e_l',0);field('e_v',0);
 box('e_cf',false);box('e_vf',false);
 run(`appEd()`);
 p=JSON.parse(run(`JSON.stringify(FP('st2'))`));
 assert.equal(p.cf,undefined);
 assert.equal(run(`acc(W(),'other_user').verified`),false);
 // X 글: 비계 체크 → protected, 해제 → 삭제
 run(`ui.ed='x4'`);
 field('e_b','고친 트윗');field('e_tm','2026-12-24 10:00');field('e_a','fan_a');field('e_nick','팬에이');field('e_l',0);field('e_v',0);field('e_r',0);field('e_q','');
 box('e_prot',true);box('e_vf',false);
 run(`appEd()`);
 assert.equal(JSON.parse(run(`JSON.stringify(FP('x4'))`)).protected,true);
 run(`ui.ed='x4'`);
 field('e_b','고친 트윗');field('e_tm','2026-12-24 10:00');field('e_a','fan_a');field('e_nick','팬에이');field('e_l',0);field('e_v',0);field('e_r',0);field('e_q','');
 box('e_prot',false);box('e_vf',false);
 run(`appEd()`);
 assert.equal(JSON.parse(run(`JSON.stringify(FP('x4'))`)).protected,undefined);
});

/* ---------- 9. 예전 데이터 호환 · 전체 양식 ---------- */
test('예전 게시물·계정(cf/protected/verified 없음)은 그대로 렌더되고 새 표시가 붙지 않는다',()=>{
 const {run}=fixture();
 run(`W().accounts=[{id:'old_a',nick:'옛날',emoji:'⚾',bio:'',type:'팬',followers:0,following:0}];
W().posts=[{id:'old_x',platform:'x',author:'old_a',body:'옛 트윗',time:100,imgs:[],comments:[{a:'old_a',t:'댓글',re:-1}],likes:0,rt:0,views:0},
 {id:'old_s',platform:'igs',author:'old_a',body:'옛 스토리',time:200,imgs:[],comments:[]}];`);
 assert.ok(!run(`xp(W(),FP('old_x'),1)`).includes('vfb-'));
 assert.ok(!run(`xp(W(),FP('old_x'),1)`).includes('class="xlk"'));
 assert.match(run(`igView(W())`),/igOpenStory\('old_a'\)"><span class="ring cf">|<span class="ring">/);
 run(`ui.story={a:'old_a',i:0}`);
 assert.ok(!run(`storyOv(W())`).includes('cfpill'));
 assert.equal(run(`vf(acc(W(),'old_a'),'ig')`),'');
});

test('전체 양식(v70)에 친친·비계·파딱 규칙이 들어 있고 안내 문구에 이모지가 없다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v85 기준\)\]/);
 assert.ok(form.includes('**친친** 예'));
 assert.ok(form.includes('[친친]'));
 assert.ok(form.includes('**비계** 예'));
 assert.ok(form.includes('[비계]'));
 assert.ok(form.includes('**파딱** 예'));
 assert.ok(form.includes('친한 친구'));
 assert.ok(form.includes('#1cd14f'));
 assert.ok(form.includes('#0095f6'));
 assert.ok(form.includes('#1d9bf0'));
 assert.ok(!NO_EMOJI.test(form));
 // 미리보기가 새 메타를 태그로 보여 준다.
 run(`W().posts=[];W().accounts=W().accounts.filter(a=>a.id!=='pv_vf');ui.pv={blocks:[${JSON.stringify(`@: X | pv_vf${DATE}\n**파딱** 예\n**비계** 예\n미리보기 트윗`)}]};`);
 const pv=run('pvHtml(W())');
 assert.ok(pv.includes('<span class=tag>비계</span>'));
 assert.ok(pv.includes('<span class=tag>파딱</span>'));
});

test('파딱·비계·친친 마크업 어디에도 문자 체크·별·자물쇠 이모지가 남지 않는다',()=>{
 const {run}=fixture();
 const out=[
  run('vfSvg(\'ig\')'),run('vfSvg(\'x\')'),run('XLK'),run('cfPill()'),
  run(`xp(W(),FP('x1'),1)`),run(`igView(W())`)
 ].join('\n');
 for(const ch of ['✔','✓','★','☆','🔒','⭐','☑'])assert.ok(!out.includes(ch),'남으면 안 되는 문자: '+ch);
 // CSS 초록 링·알약 값
 assert.ok(run(`igView(W())`).includes('ring cf'));
});
