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
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'cm1',platform:'cm',author:'아렌팬',title:'[루나] 루나 팬서비스가 평소 성격과 다름',body:'팬서비스할 때만 웃는다.',views:42,comments:[{a:'로얄팬',t:'그럴 수 있지',re:-1}],club:'루나 래빗츠',time:1},
  {id:'cm2',platform:'cm',author:'로얄팬',title:'루나 직관 후기',body:'구장이 좋았다.',views:7,comments:[],club:'루나 래빗츠',time:2},
  {id:'eta1',platform:'eta',author:'익명',title:'중간고사 기간 도서관 자리',board:'자유게시판',body:'오늘도 만석이다.',likes:12,scrap:3,comments:[{a:'익명',t:'공감합니다',re:-1}],time:3},
  {id:'ig1',platform:'ig',author:'seoa.daily',body:'인스타 사진 한 장',imgs:[],likes:4,comments:[],time:4}
 ],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],dms:[],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='cm';ui.view=null;ui.cf='all';ui.q='';ui.sort='new';`);
 return {run};
}
const post=(run,body,imgs='[]')=>run(`JSON.stringify({id:'p1',platform:'cm',author:'아렌팬',title:'t',body:${JSON.stringify(body)},imgs:${imgs},views:0,comments:[],time:1})`);
const cmbOf=(run,body,imgs)=>{
 const p=post(run,body,imgs);
 run(`globalThis.__p=${p}`);
 return run('cmb(globalThis.__p)');
};
// `<div class=pw>` 안에 카드가 들어가면 블록이 겹쳐 보인다(닫는 `</div>` 전에 카드가 나오면 잘못).
const cardInsidePw=html=>/<div class=pw>(?:(?!<\/div>)[\s\S])*<div class=ep-card/.test(html);
test('커뮤니티 본문: 중첩 대괄호 태그를 카드로 바꾸고 앞뒤 글은 남긴다',()=>{
 const {run}=fixture();
 const html=cmbOf(run,'오늘 커뮤니티에서 봤는데\n[커뮤니티: [루나] 루나 팬서비스가 평소 성격과 다름]\n궁금해서 물어봤다.');
 assert.equal((html.match(/class=ep-card /g)||[]).length,1,html);
 assert.match(html,/커뮤니티 · 루나 래빗츠/);
 assert.match(html,/루나 팬서비스가 평소 성격과 다름/);
 assert.match(html,/epGoCm\('cm1'\)/);
 assert.doesNotMatch(html,/\[커뮤니티:/);
 assert.doesNotMatch(html,/\{\{cm:/);
 // 앞 글 → 카드 → 뒷 글 순서가 유지된다.
 assert.ok(html.indexOf('오늘 커뮤니티에서 봤는데')<html.indexOf('class=ep-card '));
 assert.ok(html.indexOf('class=ep-card ')<html.indexOf('궁금해서 물어봤다'));
 assert.equal((html.match(/<div class=pw>/g)||[]).length,2,html);
 // 카드는 블록 요소라 <div class=pw> 밖에 따로 놓인다.
 assert.equal(cardInsidePw(html),false,html);
});

test('에타 본문: [에타: 제목]과 [에타: 글 ID] 모두 에타 카드로 연결',()=>{
 const {run}=fixture();
 const byTitle=cmbOf(run,'도서관 자리 글을 보고 왔다.\n[에타: 중간고사 기간 도서관 자리]\n나도 갔다.');
 assert.match(byTitle,/에타 · 자유게시판/);
 assert.match(byTitle,/epGoEta\('eta1'\)/);
 assert.doesNotMatch(byTitle,/\[에타:/);
 const byId=cmbOf(run,'[에타: eta1]');
 assert.match(byId,/epGoEta\('eta1'\)/);
 assert.match(byId,/대괄호|도서관/);
});

test('커뮤니티 본문: 매칭되는 글이 없으면 태그를 원문 그대로 둔다',()=>{
 const {run}=fixture();
 const html=cmbOf(run,'이 글은 없는 글을 가리킨다.\n[커뮤니티: 없는 제목의 글]');
 assert.doesNotMatch(html,/class=ep-card/);
 assert.match(html,/\[커뮤니티: 없는 제목의 글\]/);
 assert.equal((html.match(/<div class=pw>/g)||[]).length,1);
});

test('본문에 저장된 카드 토큰도 카드로 그린다(글 안 카드 → 글 이동)',()=>{
 const {run}=fixture();
 const html=cmbOf(run,'앞말\n{{cm:cm2}}\n뒷말');
 assert.match(html,/epGoCm\('cm2'\)/);
 assert.match(html,/루나 직관 후기/);
 assert.doesNotMatch(html,/\{\{cm:/);
 const gone=cmbOf(run,'{{cm:nosuch}}');
 assert.match(gone,/삭제된 게시글입니다/);
 assert.doesNotMatch(gone,/epGoCm/);
});

test('이미지 슬롯과 카드가 본문 순서대로 함께 그려진다',()=>{
 const {run}=fixture();
 const imgs=[{n:1,desc:'경기장 전경',img:null}];
 const p=run(`JSON.stringify({id:'p2',platform:'cm',author:'아렌팬',title:'t',body:'사진부터\\n[사진 1: 경기장 전경]\\n[커뮤니티: 루나 직관 후기]\\n끝.',imgs:${JSON.stringify(imgs)},views:0,comments:[],time:1})`);
 run(`globalThis.__p=${p}`);
 const html=run('cmb(globalThis.__p)');
 assert.equal((html.match(/class="slot cmi"/g)||[]).length,1,html);
 assert.equal((html.match(/class=ep-card /g)||[]).length,1,html);
 assert.ok(html.indexOf('사진부터')<html.indexOf('경기장 전경'));
 assert.ok(html.indexOf('경기장 전경')<html.indexOf('class=ep-card '));
 assert.ok(html.indexOf('class=ep-card ')<html.indexOf('끝.'));
 assert.doesNotMatch(html,/\[사진 1/);
});

test('그릴 때만 찾으므로 저장된 본문과 이미 올린 글은 그대로 남는다',()=>{
 const {run}=fixture();
 const body='[커뮤니티: 루나 직관 후기]\n본문';
 run(`globalThis.__p=${post(run,body)}`);
 run('globalThis.__h1=cmb(globalThis.__p)');
 run('globalThis.__h2=cmb(globalThis.__p)');
 assert.equal(run('globalThis.__p.body'),body);
 assert.equal(run('globalThis.__h1'),run('globalThis.__h2'));
 // 세계관을 직접 넘기지 않아도 지금 세계관으로 찾는다.
 assert.equal(run('cmb(globalThis.__p)')===run('cmb(globalThis.__p,W())'),true);
});

test('커뮤니티·에타 상세 화면에 카드가 실제로 그려지고 원문 태그는 남지 않는다',()=>{
 const {run}=fixture();
 run(`W().posts.find(p=>p.id=='cm1').body='[인스타: @seoa.daily | 인스타 사진] 를 보고 왔다.';ui.view={id:'cm1'};`);
 const cmHtml=run('cmView(W())');
 assert.match(cmHtml,/이미 컨|인스타 · @seoa.daily/);
 assert.match(cmHtml,/epGoIg\('ig1'\)/);
 assert.doesNotMatch(cmHtml,/\[인스타:/);
 run(`W().posts.find(p=>p.id=='eta1').body='[커뮤니티: 루나 직관 후기] 도 봤다.';ui.view={id:'eta1'};`);
 const etaHtml=run('etaView(W())');
 assert.match(etaHtml,/epGoCm\('cm2'\)/);
 assert.doesNotMatch(etaHtml,/\[커뮤니티:/);
 assert.doesNotMatch(etaHtml,/\{\{cm:/);
});

test('카드 클릭은 그 글로 이동하고, 뒤로 가기는 이전 화면(기록)로 돌아간다',()=>{
 const {run}=fixture();
 // 커뮤니티 글 → 커뮤니티 글
 run("ui.tab='cm';ui.view={id:'cm1'};epGoCm('cm2')");
 assert.equal(run('ui.tab'),'cm');
 assert.equal(run('ui.view.id'),'cm2');
 // 카드에서 온 경우에는 이야기 복귀(epBack)를 만들지 않아 뒤로 가기가 화면 기록으로 돌아간다.
 assert.equal(run('ui.epBack'),null);
 // 커뮤니티 글 → 에타 글, 에타 글 → 커뮤니티 글 모두 탭을 같이 옮긴다.
 run("ui.tab='cm';ui.view={id:'cm1'};epGoEta('eta1')");
 assert.equal(run('ui.tab'),'eta');
 assert.equal(run('ui.view.id'),'eta1');
 assert.equal(run('ui.epBack'),null);
 run("ui.tab='eta';ui.view={id:'eta1'};epGoCm('cm2')");
 assert.equal(run('ui.tab'),'cm');
 assert.equal(run('ui.view.id'),'cm2');
});

// 실제 화면 이동·뒤로 가기를 보려면 view-state.js를 함께 올린 하네스가 필요하다(render()가 history를 쌓는다).
const viewStateCode=fs.readFileSync(path.join(__dirname,'view-state.js'),'utf8');
function routeFixture(){
 const listeners={},frames=new Map();let counter=0;
 const win={scrollY:0,addEventListener:(t,fn)=>(listeners[t]??=[]).push(fn),scrollTo:({top})=>win.scrollY=Math.max(0,top)};
 const root={querySelector:()=>null,children:[],forms:[],images:[],querySelectorAll(sel){if(sel==='[data-scroll-key]')return this.children;if(sel==='[data-composer-key]')return this.forms;if(sel==='img')return this.images;return []}};
 const history={state:null,scrollRestoration:'auto',entries:[],index:-1,
  replaceState(st){this.state=st;if(this.index<0)this.index=0;this.entries[this.index]=st},
  pushState(st){this.state=st;this.entries.splice(++this.index);this.entries[this.index]=st},
  back(){if(this.index>0){this.state=this.entries[--this.index];for(const fn of listeners.popstate||[])fn({state:this.state})}}};
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,localStorage,alert(){},navigator:{},ResizeObserver:class{observe(){}disconnect(){}},
  window:win,history,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:fn=>{frames.set(++counter,fn);return counter},cancelAnimationFrame:id=>frames.delete(id),
  document:{getElementById:id=>id==='app'?root:null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 vm.runInContext(viewStateCode,context);
 const run=s=>vm.runInContext(s,context);
 const posts=[
  {id:'cm1',platform:'cm',author:'아렌팬',title:'[루나] 앞 글',body:'[커뮤니티: [루나] 루나 팬서비스가 평소 성격과 다름]\n앞 글 본문',imgs:[],comments:[],views:1,time:1},
  {id:'cm2',platform:'cm',author:'루나팬',title:'[루나] 루나 팬서비스가 평소 성격과 다름',body:'본문',imgs:[],comments:[],views:2,time:2},
  {id:'e1',platform:'eta',author:'익명',title:'중간고사 기간 도서관 자리',board:'자유게시판',body:'[커뮤니티: [루나] 루나 팬서비스가 평소 성격과 다름]\n에타 본문',imgs:[],comments:[],likes:1,scrap:0,time:3}
 ];
 run(`S={cur:'A',worlds:[{id:'A',name:'A',posts:${JSON.stringify(posts)},accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],episodes:[],dms:[],last:{}}]};
 save=async()=>{};ui.tab='cm';ui.view=null;ui.edit=0;ui.cf='all';ui.q='';ui.sort='new';
 render=()=>{const old=viewState.before();viewState.after(old)};`);
 return {run,history};
}
test('카드로 다른 글로 이동했다가 뒤로 가면 원래 커뮤니티·에타 글로 돌아온다',()=>{
 const {run}=routeFixture();
 // 커뮤니티 글 → 커뮤니티 카드 → 뒤로
 run("openCmPost('cm1')");
 assert.equal(run('ui.view.id'),'cm1');
 run("epGoCm('cm2')");
 assert.equal(run('ui.tab'),'cm');assert.equal(run('ui.view.id'),'cm2');
 run('viewState.back()');
 assert.equal(run('ui.tab'),'cm');assert.equal(run('ui.view.id'),'cm1');
 // 에타 글 → 커뮤니티 카드 → 뒤로(탭도 함께 돌아온다)
 run("ui.tab='eta';ui.view=null;openEtaPost('e1')");
 assert.equal(run('ui.view.id'),'e1');
 run("epGoCm('cm2')");
 assert.equal(run('ui.tab'),'cm');assert.equal(run('ui.view.id'),'cm2');
 run('viewState.back()');
 assert.equal(run('ui.tab'),'eta');assert.equal(run('ui.view.id'),'e1');
});

test('카드 안 제목·본문은 이스케이프되어 XSS가 실행되지 않는다',()=>{
 const {run}=fixture();
 run(`W().posts.find(p=>p.id=='cm1').title='<img src=x onerror=alert(1)>';W().posts.find(p=>p.id=='cm1').body='<script>alert(2)</script>';`);
 const html=cmbOf(run,'앞말 {{cm:cm1}} <b>굵게</b>');
 assert.doesNotMatch(html,/<img|<script/);
 assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(html,/&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
 assert.match(html,/&lt;b&gt;굵게&lt;\/b&gt;/);
});
