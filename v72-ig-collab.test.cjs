const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v72 — 인스타그램 피드(ig) 공동작업자(Collab)
// p.collabs(계정 id 배열) · 겹친 프사 2개와 'a님과 b님'/'a님 외 N명' 헤더 · 프로필 선택 시트 ·
// 공동작업자 프로필 그리드·게시물 수 · 일괄 등록 두 가지 방식 · + 작성/수정 · 미리보기 · 카드.
function fixture(){
 const store=new Map(),elements={},alerts=[];
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert:m=>alerts.push(m),navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[
  {id:'a_daily',nick:'에이',emoji:'🌙',verified:true,club:'',type:'인플루언서',followers:100,following:10},
  {id:'b_daily',nick:'비',emoji:'☕',verified:true,club:'',type:'팬',followers:50,following:10},
  {id:'c_daily',nick:'씨',emoji:'🌷',verified:false,club:'',type:'팬',followers:30,following:10},
  {id:'d_daily',nick:'디',emoji:'⚾',verified:false,club:'',type:'팬',followers:20,following:10},
  {id:'other',nick:'기타',emoji:'⭐',verified:false,club:'',type:'팬',followers:10,following:10}
 ],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
save=async()=>{};render=()=>{};ui.tab='ig';ui.view=null;ui.story=null;ui.igc=null;ui.pv=null;ui.ed=null;ui.np=null;ui.sc=null;ui.arm='';`);
 const field=(id,value)=>{elements[id]={id,value,checked:false,setCustomValidity(){},reportValidity(){}};return elements[id]};
 const check=(id,checked)=>{elements[id]={id,checked,value:'',setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,check,elements,alerts,context};
}
const js=v=>JSON.stringify(v);
const P=(run,block)=>JSON.parse(run(`JSON.stringify(parse(${js(block)}))`));

const IG2=`@: **Instagram | a_daily | 에이**
공동작업자: @b_daily
**작성일** 2026-12-24 12:00
같이 올린 사진

**좋아요** 10`;
const IG3=`@: Instagram | a_daily
**작성일** 2026-12-24 12:10
작성자 | @a_daily, @b_daily, @c_daily
셋이 같이 올린 글`;
const IG3_COLON=`@: Instagram | a_daily
**작성일** 2026-12-24 12:11
작성자: @a_daily, @b_daily, @c_daily
쉼표로 작성자 적기`;
const IG_PLAIN=`@: Instagram | other
**작성일** 2026-12-24 12:15
공동작업자 없는 평범한 글`;

/* ---------- 1. 파싱 ---------- */
test('일괄 등록 파싱: 공동작업자 줄·협업 별칭·굵은 표기·작성자 쉼표 방식(ig만)',()=>{
 const {run}=fixture();
 // 공동작업자: @계정B (2인)
 const a=P(run,IG2);
 assert.equal(a.bad,undefined);
 assert.equal(a.platform,'ig');assert.equal(a.author,'a_daily');assert.equal(a.authorNick,'에이');
 assert.deepEqual(a.collabs,['b_daily']);
 assert.equal(a.body,'같이 올린 사진');
 assert.deepEqual(a.warns||[],[]);
 // 여러 명(쉼표) + 협업: 별칭 + 굵은 표기
 const b=P(run,`@: Instagram | a_daily\n**작성일** 2026-12-24 12:05\n협업: @b_daily, @c_daily \n본문`);
 assert.deepEqual(b.collabs,['b_daily','c_daily']);
 assert.equal(b.body,'본문');
 const c=P(run,`@: Instagram | a_daily\n**작성일** 2026-12-24 12:06\n**공동작업자** @b_daily\n본문`);
 assert.deepEqual(c.collabs,['b_daily']);
 assert.equal(c.body,'본문');
 // 작성자 | @a, @b, @c → 첫 번째가 작성자, 나머지가 공동작업자
 const d=P(run,IG3);
 assert.equal(d.author,'a_daily');assert.deepEqual(d.collabs,['b_daily','c_daily']);
 assert.equal(d.body,'셋이 같이 올린 글');
 // 작성자: @a, @b (콜론 표기) — ig만
 const e=P(run,IG3_COLON);
 assert.equal(e.author,'a_daily');assert.deepEqual(e.collabs,['b_daily','c_daily']);
 // 공동작업자 없으면 collabs 속성 자체가 없다(기존 게시물과 100% 호환)
 const f=P(run,IG_PLAIN);
 assert.equal('collabs' in f,false);
 // 빈 공동작업자 줄은 본문에 남지 않는다
 const g=P(run,`@: Instagram | a_daily\n**작성일** 2026-12-24 12:07\n공동작업자:\n본문`);
 assert.equal('collabs' in g,false);assert.equal(g.body,'본문');
});

test('공동작업자 정리: @·공백·중복·대소문자·자기참조·괄호 닉네임 제거',()=>{
 const {run}=fixture();
 const p=P(run,`@: Instagram | x_daily\n**작성일** 2026-12-24 12:30\n공동작업자: @X_DAILY, @ @b_daily , @b_daily, @B_DAILY (별명), **@c_daily**, @c_daily\n자기참조`);
 assert.equal(p.author,'x_daily');
 assert.deepEqual(p.collabs,['b_daily','c_daily']);
 // 자기 자신만 적으면 공동작업자 없음
 const solo=P(run,`@: Instagram | solo_daily\n**작성일** 2026-12-24 12:31\n공동작업자: @solo_daily, @SOLO_DAILY\n혼자`);
 assert.equal('collabs' in solo,false);
 // 작성자 줄에서 자기 자신이 섞여도 빠진다
 const self=P(run,`@: Instagram | a_daily\n**작성일** 2026-12-24 12:32\n작성자 | @a_daily, @a_daily, @b_daily\n본문`);
 assert.equal(self.author,'a_daily');assert.deepEqual(self.collabs,['b_daily']);
});

test('다른 플랫폼(X·인스타 스토리·커뮤니티·에타)은 공동작업자 줄·작성자 쉼표의 영향을 받지 않는다',()=>{
 const {run}=fixture();
 const x=P(run,`@: X | x_writer\n**작성일** 2026-12-24 12:20\n공동작업자: @b_daily\n작성자: @zz, @yy\n엑스 글`);
 assert.equal(x.platform,'x');assert.equal(x.author,'x_writer');
 assert.equal('collabs' in x,false);
 assert.ok(x.body.includes('공동작업자: @b_daily'));
 assert.ok(x.body.includes('작성자: @zz, @yy'));
 const s=P(run,`@: Instagram Story | s_daily\n**작성일** 2026-12-24 12:25\n공동작업자: @b_daily\n스토리`);
 assert.equal(s.platform,'igs');assert.equal('collabs' in s,false);
 assert.ok(s.body.includes('공동작업자: @b_daily'));
 const cm=P(run,`@: **커뮤니티**\n\n**제목**\n\n작성자 | **아렌팬**\n\n**작성일** 2026-12-24 12:26\n\n공동작업자: @b_daily\n\n본문`);
 assert.equal(cm.platform,'cm');assert.equal('collabs' in cm,false);
 assert.ok(cm.body.includes('공동작업자: @b_daily'));
 const eta=P(run,`@: 에타 | 자유게시판\n**작성일** 2026-12-24 12:27\n**제목**\n\n작성자 | **익명**\n\n공동작업자: @b_daily\n\n본문`);
 assert.equal(eta.platform,'eta');assert.equal('collabs' in eta,false);
 assert.ok(eta.body.includes('공동작업자: @b_daily'));
 // X의 기존 `작성자 |` 한 명 처리도 그대로
 const x1=P(run,`@: X | first\n**작성일** 2026-12-24 12:28\n작성자 | @second\n본문`);
 assert.equal(x1.author,'second');assert.equal('collabs' in x1,false);
});

/* ---------- 2. 등록 ---------- */
test('일괄 등록: 공동작업자 계정 자동 생성·기존 계정 아이디로 맞춤·collabs 저장',()=>{
 const {run}=fixture();
 // 기존에 대문자 아이디 계정이 있으면 실제 아이디로 맞춘다
 run(`W().accounts.push({id:'CaseId',nick:'케이스',emoji:'🙂',verified:false,club:'',type:'팬',followers:1,following:1})`);
 const blocks=[IG2,IG3,`@: Instagram | a_daily\n**작성일** 2026-12-24 12:40\n공동작업자: @caseid\n대소문자 맞추기`];
 const res=JSON.parse(run(`(()=>{const w=W();const u=reg(w,${js(blocks)},Date.now(),'t');return JSON.stringify({ids:u.ids.length,errors:u.errors||[]})})()`));
 assert.equal(res.ids,3);assert.deepEqual(res.errors,[]);
 const w=JSON.parse(run(`JSON.stringify({posts:W().posts.map(p=>({body:p.body,author:p.author,collabs:p.collabs})),acc:W().accounts.map(a=>a.id)})`));
 const byBody=b=>w.posts.find(p=>p.body===b);
 assert.deepEqual(byBody('같이 올린 사진').collabs,['b_daily']);
 assert.deepEqual(byBody('셋이 같이 올린 글').collabs,['b_daily','c_daily']);
 assert.deepEqual(byBody('대소문자 맞추기').collabs,['CaseId']);
 // 공동작업자 계정이 없으면 글쓴이처럼 자연스럽게 계정이 생긴다 (b_daily는 이미 있고 c_daily만 새로 생김)
 assert.ok(w.acc.includes('c_daily'));
 assert.ok(!w.acc.includes('caseid'),'기존 CaseId 계정으로 맞춰 새 계정을 만들지 않는다');
 assert.equal(w.acc.filter(x=>x.toLowerCase()==='b_daily').length,1);
 // 공동작업자 없는 평범한 글에는 collabs가 없다
 run(`reg(W(),[${js(IG_PLAIN)}],Date.now(),'t2')`);
 const plain=JSON.parse(run(`JSON.stringify((()=>{const p=W().posts.find(x=>x.body==='공동작업자 없는 평범한 글');return {has:'collabs' in p,collabs:p.collabs}})())`));
 assert.equal(plain.has,false);assert.equal(plain.collabs,undefined);
});

/* ---------- 3. 피드·게시물 상세 헤더 ---------- */
function feedFixture(){
 const f=fixture();const {run}=f;
 run(`W().posts=[
  {id:'p2',platform:'ig',author:'a_daily',collabs:['b_daily'],body:'둘 글',time:3000,likes:1,comments:[],imgs:[]},
  {id:'p3',platform:'ig',author:'a_daily',collabs:['b_daily','c_daily'],body:'셋 글',time:2000,likes:1,comments:[],imgs:[]},
  {id:'p0',platform:'ig',author:'other',body:'혼자 글',time:1000,likes:1,comments:[],imgs:[]},
  {id:'x1',platform:'x',author:'a_daily',collabs:['b_daily'],body:'엑스 글',time:500,likes:0,comments:[],imgs:[],rt:0,views:0},
  {id:'igs1',platform:'igs',author:'a_daily',collabs:['b_daily'],body:'스토리',time:600,likes:0,comments:[],imgs:[]}
 ];`);
 const block=id=>{const h=run('igView(W())');const at=h.indexOf(`data-ig-post="${id}"`);assert.ok(at>=0,id);const next=h.indexOf('data-ig-post="',at+10);return h.slice(at,next<0?undefined:next)};
 return {...f,block};
}
test('인스타 피드 헤더(2명): 겹친 프사 2개 + a님과 b님 + 두 계정 파딱 + 클릭 시트 열기',()=>{
 const {run,block}=feedFixture();
 const b2=block('p2');
 const head=b2.slice(0,b2.indexOf('<div class=row style="padding:6px 12px'));
 assert.ok(head.includes('class=igc-avs'));
 const avs=head.match(/class=igc-avs>(.*?)<\/span><span class=igc-nm>/);
 assert.ok(avs,'프사 묶음');
 assert.equal((avs[1].match(/class=av /g)||[]).length,2,'겹친 원형 프사 2개');
 assert.ok(head.includes('<span class=igc-nm><b>a_daily</b>'));
 assert.ok(/님과 <b>b_daily<\/b>/.test(head));assert.ok(/<b>b_daily<\/b><svg[^>]*class="vfb vfb-ig"[^>]*>.*?<\/svg>님/.test(head));
 // 각 계정 아이디 옆 파딱(인스타 #0095f6 별 체크) — a_daily·b_daily 둘 다 인증
 assert.equal((head.match(/class="vfb vfb-ig"/g)||[]).length,2);
 assert.ok(head.includes("igCollabOpen('p2')"));
 assert.ok(!head.includes("ui.view={t:'prof'"));
});
test('인스타 피드 헤더(3명 이상): a님 외 N명(N=작성자 제외 공동작업자 수) + 프사 2개 + 작성자 파딱',()=>{
 const {block}=feedFixture();
 const b3=block('p3');
 const head=b3.slice(0,b3.indexOf('<div class=row style="padding:6px 12px'));
 assert.ok(head.includes('<b>a_daily</b>'));
 assert.ok(head.includes('님 외 2명'),'작성자 제외 공동작업자 2명');
 const avs=head.match(/class=igc-avs>(.*?)<\/span><span class=igc-nm>/);
 assert.ok(avs);assert.equal((avs[1].match(/class=av /g)||[]).length,2);
 assert.equal((head.match(/class="vfb vfb-ig"/g)||[]).length,1,'보이는 이름은 작성자 한 명');
 assert.ok(head.includes("igCollabOpen('p3')"));
});
test('공동작업자가 없으면 피드·게시물 상세 헤더가 예전과 완전히 같다',()=>{
 const {run,block}=feedFixture();
 const b0=block('p0');
 assert.ok(!b0.includes('igc-avs'));
 assert.ok(!b0.includes('igCollabOpen'));
 const old=run(`(()=>{const w=W(),p=FP('p0'),a=acc(w,p.author);return \`<div class=row style="padding:8px 16px" onclick="ui.view={t:'prof',id:'\${eventString(a.id)}',pl:'ig'};render()">\${av(a,32)}<b>\${esc(a.id)}</b>\${vf(a,'ig')}</div>\`})()`);
 assert.ok(b0.includes(old));
 // 게시물 상세(igPostView)에서도 공동작업자 없으면 예전 헤더 그대로
 const detailOld=run(`(()=>{const w=W(),p=FP('p0'),a=acc(w,p.author);return igPostView(w,p)})()`);
 assert.ok(detailOld.includes(old.replace('</div>','<span style="flex:1"></span><span class=mut>프로필</span></div>')));
});
test('게시물 상세(igPostView) 헤더에도 겹친 프사·a님과 b님·프로필 문구가 있고 클릭하면 시트가 열린다',()=>{
 const {run}=feedFixture();
 const h=run(`igPostView(W(),FP('p2'))`);
 assert.ok(h.includes('class=igc-avs'));
 assert.ok(/님과 <b>b_daily<\/b>/.test(h));
 assert.ok(h.includes("igCollabOpen('p2')"));
 assert.ok(h.includes('<span class=mut>프로필</span>'));
 assert.equal((h.match(/class="vfb vfb-ig"/g)||[]).length,2);
});

/* ---------- 4. 선택 시트와 프로필 이동 ---------- */
test('헤더 클릭 → 공동작업자 선택 시트(작성자+공동작업자: 아바타·아이디·닉네임·파딱) → 고른 프로필로 이동',()=>{
 const {run}=feedFixture();
 run(`igCollabOpen('p3')`);
 assert.equal(run('ui.igc'),'p3');
 const sheet=run('igCollabSheet(W())');
 assert.ok(sheet.includes('role=dialog'));
 assert.ok(sheet.includes('aria-modal=true'));
 assert.ok(sheet.includes('공동작업자'));
 assert.ok(sheet.includes("igCollabGo('a_daily')"));
 assert.ok(sheet.includes("igCollabGo('b_daily')"));
 assert.ok(sheet.includes("igCollabGo('c_daily')"));
 // 작성자 + 공동작업자 3명 순서, 각자 아바타·닉네임·파딱
 assert.ok(sheet.indexOf("igCollabGo('a_daily')")<sheet.indexOf("igCollabGo('b_daily')"));
 assert.ok(sheet.indexOf("igCollabGo('b_daily')")<sheet.indexOf("igCollabGo('c_daily')"));
 assert.equal((sheet.match(/class=igc-pick /g)||[]).length,3);
 assert.equal((sheet.match(/class=av /g)||[]).length,3);
 assert.ok(sheet.includes('에이'));assert.ok(sheet.includes('비'));assert.ok(sheet.includes('씨'));
 assert.equal((sheet.match(/class="vfb vfb-ig"/g)||[]).length,2,'a_daily·b_daily만 파딱');
 // 고르면 시트를 닫고 그 프로필(prof)로 이동
 run(`igCollabGo('b_daily')`);
 assert.equal(run('ui.igc'),null);
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'prof',id:'b_daily',pl:'ig'});
 const pv=run('igView(W())');
 assert.ok(pv.includes('>b_daily</span>'));
 assert.ok(pv.includes('게시물'));
 assert.ok(pv.includes("igCollabGo")===false);
 // 공동작업자가 없는 글은 시트가 열리지 않는다
 run(`igCollabOpen('p0')`);assert.equal(run('ui.igc'),null);
});

/* ---------- 5. 공동작업자 프로필 그리드·게시물 수 ---------- */
test('공동작업자 프로필: 그리드와 게시물 수(ps.length)에 공동작업 글 포함, 다른 플랫폼은 그대로',()=>{
 const {run}=feedFixture();
 const profHtml=id=>{run(`ui.view={t:'prof',id:'${id}',pl:'ig'}`);return run('igView(W())')};
 // b_daily: 직접 쓴 글 없음 + 공동작업 ig 글 p2·p3 두 개 → 게시물 2
 const pb=profHtml('b_daily');
 assert.ok(pb.includes('<b>2</b><div class=mut>게시물</div>'),'b_daily 게시물 수 2');
 assert.ok(pb.includes('둘 글'));assert.ok(pb.includes('셋 글'));
 assert.ok(!pb.includes('엑스 글'),'X 글에 collabs가 있어도 인스타 공동작업 필터에는 넣지 않는다');
 assert.ok(!pb.includes('스토리'),'스토리(igs)에 collabs가 있어도 넣지 않는다');
 // c_daily: p3 하나 → 1
 const pc=profHtml('c_daily');
 assert.ok(pc.includes('<b>1</b><div class=mut>게시물</div>'));
 assert.ok(pc.includes('셋 글'));assert.ok(!pc.includes('둘 글'));
 // 작성자 a_daily: 자기 글 p2·p3 + x1 + igs1 → 기존처럼 4
 const pa=profHtml('a_daily');
 assert.ok(pa.includes('<b>4</b><div class=mut>게시물</div>'));
 assert.ok(pa.includes('둘 글'));assert.ok(pa.includes('엑스 글'));
 // 관계없는 other: p0 하나 → 1, 공동작업 글은 보이지 않는다
 const po=profHtml('other');
 assert.ok(po.includes('<b>1</b><div class=mut>게시물</div>'));
 assert.ok(po.includes('혼자 글'));assert.ok(!po.includes('둘 글'));
 // prof 필터 직접 확인: ig 공동작업 글만 포함, 다른 플랫폼 필터는 기존 그대로
 assert.equal(run(`(()=>{ui.view={t:'prof',id:'b_daily',pl:'ig'};return W().posts.filter(p=>p.platform!=='ms'&&(p.author=='b_daily'||(p.platform==='ig'&&Array.isArray(p.collabs)&&p.collabs.includes('b_daily')))).length})()`),2);
 assert.equal(run(`vis(W(),'x').length`),1);
 assert.equal(run(`vis(W(),'ig').length`),3);
 assert.equal(run(`vis(W(),'igs').length`),1);
});

/* ---------- 6. + 새 게시물 & 수정 화면 ---------- */
test('+ 새 게시물: ig일 때만 공동작업자 입력 칸이 보이고 저장하면 collabs로 들어간다',()=>{
 const {run,field,check,elements}=fixture();
 const igForm=run(`ui.np={pl:'ig'};npHtml(W())`);
 assert.match(igForm,/<div id=n_col style="display:block/);
 assert.ok(igForm.includes('id=n_collab'));
 assert.ok(igForm.includes('공동작업자'));
 const xForm=run(`ui.np={pl:'x'};npHtml(W())`);
 assert.match(xForm,/<div id=n_col style="display:none/);
 // 플랫폼을 바꾸면 칸이 따라 켜지고 꺼진다
 for(const id of ['n_sa','n_sc','n_ec','n_mu','n_xq','n_sq','n_col','ms-share-note'])elements[id]={id,style:{}};
 run(`npPl('ig')`);assert.equal(elements.n_col.style.display,'block');
 run(`npPl('x')`);assert.equal(elements.n_col.style.display,'none');
 run(`npPl('igs')`);assert.equal(elements.n_col.style.display,'none');
 // ig 저장: 공동작업자 @b_daily, @c_daily
 for(const [id,v] of Object.entries({n_pl:'ig',n_body:'새 게시물 본문',n_tm:'2026-12-24T12:00',n_new:'a_daily',n_newnick:'에이',n_collab:'@b_daily, @c_daily'}))field(id,v);
 check('n_cf',false);check('n_igvf',false);
 run(`ui.np={pl:'ig'};npSave()`);
 const saved=JSON.parse(run(`JSON.stringify((()=>{const p=W().posts[0];return {pl:p.platform,author:p.author,collabs:p.collabs,body:p.body}})())`));
 assert.equal(saved.pl,'ig');assert.equal(saved.author,'a_daily');assert.equal(saved.body,'새 게시물 본문');
 assert.deepEqual(saved.collabs,['b_daily','c_daily']);
 // 공동작업자를 비우면 collabs 없음
 for(const [id,v] of Object.entries({n_pl:'ig',n_body:'혼자 새 글',n_tm:'2026-12-24T12:30',n_new:'a_daily',n_newnick:'에이',n_collab:''}))field(id,v);
 check('n_cf',false);check('n_igvf',false);
 run(`ui.np={pl:'ig'};npSave()`);
 const plain=JSON.parse(run(`JSON.stringify((()=>{const p=W().posts.find(x=>x.body==='혼자 새 글');return {has:'collabs' in p}})())`));
 assert.equal(plain.has,false);
});

test('게시물 수정: 공동작업자 칸을 추가·수정·삭제할 수 있고 작성자와 겹치면 빠진다',()=>{
 const {run,field,check,elements}=feedFixture();
 run(`ui.ed='p2'`);
 const ed=run('edHtml(W())');
 assert.match(ed,/id=e_collab/);
 assert.ok(ed.includes('value="@b_daily"'));
 assert.ok(ed.includes('공동작업자'));
 // X 게시물 수정 화면에는 공동작업자 칸이 없다
 run(`ui.ed='x1'`);
 assert.ok(!run('edHtml(W())').includes('e_collab'));
 // p2 수정: 공동작업자를 @c_daily, @d_daily로 바꾼다
 run(`ui.ed='p2'`);
 for(const [id,v] of Object.entries({e_b:'둘 글 수정',e_a:'a_daily',e_nick:'에이',e_l:'1',e_v:'0',e_tm:'2026-12-24T12:00',e_collab:'@c_daily, @d_daily'}))field(id,v);
 check('e_vf',true);
 run('saveEd()');
 let col=JSON.parse(run(`JSON.stringify(W().posts.find(p=>p.id==='p2').collabs)`));
 assert.deepEqual(col,['c_daily','d_daily']);
 assert.equal(run(`W().posts.find(p=>p.id==='p2').body`),'둘 글 수정');
 assert.ok(run(`W().accounts.some(a=>a.id==='d_daily')`));
 // 작성자를 b_daily로 바꾸면서 공동작업자에 b_daily가 들어오면 작성자는 공동작업자에서 빠진다
 run(`ui.ed='p2'`);
 for(const [id,v] of Object.entries({e_b:'둘 글 수정',e_a:'b_daily',e_nick:'비',e_l:'1',e_v:'0',e_tm:'2026-12-24T12:00',e_collab:'@b_daily, @c_daily'}))field(id,v);
 check('e_vf',true);
 run('saveEd()');
 col=JSON.parse(run(`JSON.stringify(W().posts.find(p=>p.id==='p2').collabs)`));
 assert.equal(run(`W().posts.find(p=>p.id==='p2').author`),'b_daily');
 assert.deepEqual(col,['c_daily']);
 // 공동작업자 칸을 모두 지우면 collabs가 사라진다
 run(`ui.ed='p2'`);
 for(const [id,v] of Object.entries({e_b:'둘 글 수정',e_a:'b_daily',e_nick:'비',e_l:'1',e_v:'0',e_tm:'2026-12-24T12:00',e_collab:''}))field(id,v);
 check('e_vf',true);
 run('saveEd()');
 assert.equal(run(`'collabs' in W().posts.find(p=>p.id==='p2')`),false);
 // p3의 수정 화면에는 두 명이 미리 채워진다
 run(`ui.ed='p3'`);
 assert.ok(run('edHtml(W())').includes('value="@b_daily, @c_daily"'));
});

/* ---------- 7. 미리보기·일괄 등록 결과 ---------- */
test('미리보기에 공동작업자가 보이고, 두 방식 모두 미인식 0개로 등록된다',()=>{
 const {run}=fixture();
 const blocks=[IG2,IG3];
 run(`ui.pv={blocks:${js(blocks)}}`);
 const pv=run('pvHtml(W())');
 assert.ok(pv.includes('미인식 0'),'미인식 0개');
 assert.ok(pv.includes('공동작업자'));
 assert.ok(pv.includes('@b_daily'));
 assert.ok(pv.includes('@b_daily, @c_daily'));
 run('doReg()');
 const msg=run('ui.msg');
 assert.ok(msg.includes('등록 2개'),msg);
 assert.ok(msg.includes('미인식 0개'),msg);
 assert.equal(run('W().posts.length'),2);
 const cols=JSON.parse(run(`JSON.stringify(W().posts.map(p=>({a:p.author,c:p.collabs})).sort((x,y)=>x.c.length-y.c.length))`));
 assert.deepEqual(cols.map(x=>[x.a,x.c]),[['a_daily',['b_daily']],['a_daily',['b_daily','c_daily']]]);
});

/* ---------- 8. 이야기 카드·연결 ---------- */
test('이야기 카드(epCard)는 공동작업자를 작게 보여 주고, 기존 연결 매칭은 그대로 동작한다',()=>{
 const {run}=feedFixture();
 const c2=run(`epCard(W(),'p2',false,'ig')`);
 assert.ok(c2.includes('인스타 · @a_daily님과 @b_daily님'),c2.slice(0,300));
 const c3=run(`epCard(W(),'p3',false,'ig')`);
 assert.ok(c3.includes('인스타 · @a_daily님 외 2명'),c3.slice(0,300));
 const c0=run(`epCard(W(),'p0',false,'ig')`);
 assert.ok(c0.includes('인스타 · @other'));
 assert.ok(!c0.includes('님과'));
 const cx=run(`epCard(W(),'x1',false,'x')`);
 assert.ok(cx.includes('X · '));assert.ok(cx.includes('@a_daily'));assert.ok(!cx.includes('b_daily'));
 // 기존 연결 매칭(작성자+키워드)은 그대로: 공동작업자가 있어도 작성자 기준으로 찾는다
 const hit=q=>JSON.parse(run(`JSON.stringify((()=>{const h=epLinkPost(W(),'ig',${js(q)},[]);return h?{id:h.id,comment:!!h.comment}:null})())`));
 assert.equal(hit('@a_daily | 둘')?.id,'p2');
 assert.equal(hit('@a_daily | 셋')?.id,'p3');
 assert.equal(hit('둘 글')?.id,'p2');
 assert.equal(run(`resolveEpTags(W(),'[인스타: @a_daily | 둘]')`),'{{ig:p2}}');
 assert.equal(run(`resolveEpTags(W(),'[인스타: @a_daily | 셋]')`),'{{ig:p3}}');
 // 접힌 카드가 아니라 정상 카드로 그려진다(연결 실패 아님)
 assert.ok(!c2.includes('ep-card-gone'));
});

/* ---------- 9. 전체 양식 ---------- */
test('전체 양식(v72)에 공동작업자 안내·예시가 들어 있고 1번 인스타 예시가 공동작업자까지 경고 없이 파싱된다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v83 기준\)\]/);
 assert.ok(form.includes('인스타 공동작업자(Collab)'));
 assert.ok(form.includes('공동작업자: @계정B'));
 assert.ok(form.includes('공동작업자: @계정B, @계정C'));
 const sec1=form.split(/\n\n---\n\n(?=\d+\) )/).map(c=>c.replace(/^\d+\) [^\n]*\n/,'')).find(c=>c.startsWith('@: Instagram | 계정아이디'));
 assert.ok(sec1);
 const p=P(run,sec1);
 assert.equal(p.platform,'ig');assert.equal(p.author,'계정아이디');
 assert.deepEqual(p.collabs,['계정B']);
 assert.deepEqual(p.warns||[],[]);assert.equal(p.dateMissing,false);
 assert.ok(!p.body.includes('공동작업자'));
});
