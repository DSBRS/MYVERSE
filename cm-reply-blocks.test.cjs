const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const indexHtml=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const app=indexHtml.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{clearComposer(){},focusReply(){}},alert(){},document:{getElementById:id=>elements[id]||null}});
 vm.runInContext(app,ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=code=>vm.runInContext(code,ctx);
 run(`const w=mkWorld('대댓글 블럭');w.id='world-a';S={cur:w.id,worlds:[w]};save=()=>{};render=()=>{};`);
 return {run};
}
// `<div` 열림과 `</div>` 닫힘만 세어 요소의 끝을 찾는다(onclick의 `=>`에 흔들리지 않음).
function divEnd(html,start){
 const re=/<div\b|<\/div>/g;re.lastIndex=start;let depth=0,m;
 while((m=re.exec(html))){depth+=m[0]==='</div>'?-1:1;if(depth===0)return re.lastIndex}
 return html.length;
}
function blocks(html,openLiteral){
 const out=[];
 let from=0;
 while(true){
  const start=html.indexOf(openLiteral,from);if(start<0)break;
  const end=divEnd(html,start);
  out.push({start,end,html:html.slice(start,end)});
  from=start+openLiteral.length;
 }
 return out;
}
const cmRe=html=>blocks(html,'<div class="cm-re ');
const cm1=html=>blocks(html,'<div class=cm1 ');
const rb=html=>blocks(html,'<div class=rb>');
const thread=html=>blocks(html,'<div class=cm-thread>');
const etaThread=html=>blocks(html,'<div class=eta-th>');
const etaRep=html=>blocks(html,'<div class="eta-c eta-rep');
const T=s=>new Date(s).getTime();
function seedThread(run){
 run(`W().posts=[{id:'p1',platform:'cm',author:'글쓴이',title:'[루나] 루나 경기 후기',body:'본문',time:${T('2029-09-30T11:00:00')},club:'루나 래빗츠',views:12,comments:[
  {a:'글쓴이',t:'원댓글입니다',re:-1,time:${T('2029-09-30T12:10:00')}},
  {a:'피피의당근',t:'응',re:0,time:${T('2029-09-30T12:20:00')}},
  {a:'여우비',t:'그래서 왜 갑자기 고객님한테 잘하라고 하는 건데',re:1,time:${T('2029-09-30T12:30:00')}},
  {a:'피피의당근',t:'너무 좋은 분 만나셨잖아',re:2,time:${T('2029-09-30T12:40:00')}}
 ]}];
 cmIdentity.commit(W(),cmIdentity.plan(W(),[
  {record:W().posts[0].comments[0],nick:'글쓴이',club:''},
  {record:W().posts[0].comments[1],nick:'피피의당근',club:'루나 래빗츠'},
  {record:W().posts[0].comments[2],nick:'여우비',club:'루멘 폭시스'},
  {record:W().posts[0].comments[3],nick:'피피의당근',club:'루나 래빗츠'}
 ]));`);
}
function seedDeep(run,levels){
 const cs=[`{a:'원댓글',t:'시작',re:-1,time:${T('2029-09-30T12:00:00')}}`];
 for(let d=1;d<=levels;d++)cs.push(`{a:'깊이${d}',t:'${d}단계 아주 긴 내용 ${'가'.repeat(4)}',re:${d-1},time:${T('2029-09-30T12:00:00')+d*60000}}`);
 run(`W().posts=[{id:'deep',platform:'cm',author:'글쓴이',title:'[루나] 깊은 스레드',body:'본문',time:${T('2029-09-30T11:00:00')},club:'루나 래빗츠',comments:[${cs.join(',')}]}];`);
}
function seedEtaThread(run){
 run(`W().posts=[{id:'e1',platform:'eta',author:'익명',title:'에타 스레드',board:'자유게시판',body:'본문',likes:3,scrap:1,time:${T('2029-09-30T11:00:00')},comments:[
  {a:'익명',t:'원댓글',re:-1,time:${T('2029-09-30T12:10:00')}},
  {a:'익명',t:'첫 답글',re:0,time:${T('2029-09-30T12:20:00')}},
  {a:'익명',t:'두 번째 답글',re:1,time:${T('2029-09-30T12:30:00')}},
  {a:'익명',t:'세 번째 답글',re:2,time:${T('2029-09-30T12:40:00')}},
  {a:'익명',t:'네 번째 답글',re:3,time:${T('2029-09-30T12:50:00')}}
 ]}];`);
}
test('커뮤니티 3단계 대댓글(피피의당근→여우비→피피의당근)은 한 상자에 겹치지 않고 각자 개별 회색 블럭으로 나란히 렌더링',()=>{
 const {run}=fixture();seedThread(run);
 const html=run('cmc(W().posts[0],W())');
 assert.equal(thread(html).length,1,html);
 assert.equal(cm1(html).length,1,html);
 const reps=cmRe(html);
 assert.equal(reps.length,3,html);
 assert.equal(rb(html).length,3,html);
 assert.doesNotMatch(html,/class=rp\b/);
 // 각 블럭은 바로 위·아래 블럭을 자기 안에 품지 않는 형제다.
 assert.equal(reps[0].end<=reps[1].start,true,html);
 assert.equal(reps[1].end<=reps[2].start,true,html);
 for(const rep of reps)assert.equal(rb(rep.html).length,1,rep.html);
 assert.equal(cmRe(reps[0].html).length,1);
 // 스레드 컨테이너의 직계 자식 순서: 원댓글 → 답글1 → 답글2 → 답글3.
 const th=thread(html)[0];
 const first=cm1(html)[0];
 assert.equal(first.end<=reps[0].start,true);
 assert.equal(th.end>=reps[2].end,true);
 const between=(a,b)=>html.slice(a.end,b.start);
 assert.equal(between(first,reps[0]).trim(),'');
 assert.equal(between(reps[0],reps[1]).trim(),'');
 assert.equal(between(reps[1],reps[2]).trim(),'');
 // 각 블럭의 내용·작성자가 순서대로 들어 있다.
 assert.match(reps[0].html,/>피피의당근<\/b>/);assert.match(reps[0].html,/>응<\/div>/);
 assert.match(reps[1].html,/>여우비<\/b>/);assert.match(reps[1].html,/그래서 왜 갑자기 고객님한테 잘하라고 하는 건데/);
 assert.match(reps[2].html,/>피피의당근<\/b>/);assert.match(reps[2].html,/너무 좋은 분 만나셨잖아/);
 // 깊이별 계단식 클래스와 한정 들여쓰기.
 assert.match(reps[0].html,/^<div class="cm-re cm-d1" [^>]*style="padding-left:16px"/);
 assert.match(reps[1].html,/^<div class="cm-re cm-d2" [^>]*style="padding-left:30px"/);
 assert.match(reps[2].html,/^<div class="cm-re cm-d3" [^>]*style="padding-left:44px"/);
});
test('개별 회색 블럭마다 ↳ 화살표·작성자 색·내용·날짜·답글 버튼을 따로 갖고, 원댓글에는 화살표가 없다',()=>{
 const {run}=fixture();seedThread(run);
 const html=run('cmc(W().posts[0],W())');
 const arrow=run("I('reply',18)");
 const reps=cmRe(html);
 const pink=JSON.parse(run("JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),'루나 래빗츠').color))"));
 const orange=JSON.parse(run("JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),'루멘 폭시스').color))"));
 const dates=[1,2,3].map(i=>run(`ago(ct(W().posts[0],${i},W()),W())`));
 assert.doesNotMatch(cm1(html)[0].html,/class=arr/);
 assert.equal(cm1(html)[0].html.includes(`onclick="rt('p1',0)"`),true);
 const expect=[
  {idx:1,name:'피피의당근',text:'응',color:pink},
  {idx:2,name:'여우비',text:'그래서 왜 갑자기 고객님한테 잘하라고 하는 건데',color:orange},
  {idx:3,name:'피피의당근',text:'너무 좋은 분 만나셨잖아',color:pink,rbHtml:false}
 ];
 reps.forEach((rep,k)=>{
  const {idx,name,text,color}=expect[k];
  assert.match(rep.html,new RegExp('^<div class="cm-re cm-d'+Math.min(idx,3)+'"'));
  assert.match(rep.html,/^<div class="cm-re [^>]*><span class=arr><svg /);
  assert.equal(rep.html.includes(arrow),true);
  assert.match(rep.html,/class=cm-name/);
  assert.equal(rep.html.includes(color.light),true,rep.html);
  assert.equal(rep.html.includes(color.dark),true,rep.html);
  assert.match(rep.html,new RegExp('>'+name+'<\\/b>'));
  assert.equal(rep.html.includes(text),true);
  assert.equal(rep.html.includes(dates[k]),true,rep.html);
  assert.match(rep.html,new RegExp(`<button type=button class="l reply-action" onclick="rt\\('p1',${idx}\\)">답글</button>`));
  // 회색 카드(.rb)는 각 답글마다 정확히 하나, 그 안에 이름·내용·메타·답글 버튼이 함께 있다.
  const card=rb(rep.html);
  assert.equal(card.length,1);
  assert.match(card[0].html,/^<div class=rb><div class=nk>/);
  assert.equal(card[0].html.includes(`onclick="rt('p1',${idx})"`),true);
  assert.match(rep.html,new RegExp(`onclick="go\\(\\(\\)=>W\\(\\)\\.liked\\['cp1${idx}'\\]`));
 });
});
test('답글 버튼 인라인 작성창·수정/삭제가 같은 답글 번호를 가리키고 다른 블럭을 건드리지 않는다',()=>{
 const {run}=fixture();seedThread(run);
 // 여우비(인덱스 2)에게 답글을 달면 그 블럭 안에만 작성창이 붙는다.
 run("ui.rt={pid:'p1',i:2}");
 const html=run('cmc(W().posts[0],W())');
 const reps=cmRe(html);
 assert.equal(reps.length,3);
 assert.equal(reps[1].html.includes('data-composer-key="p1:2"'),true);
 assert.match(reps[1].html,/↳ <b>여우비<\/b> 님에게 답글/);
 assert.equal(reps[0].html.includes('data-composer-key'),false);
 assert.equal(reps[2].html.includes('data-composer-key'),false);
 assert.equal(cm1(html)[0].html.includes('data-composer-key'),false);
 // 작성창은 여우비의 회색 블럭(.rb) 안에 들어간다.
 assert.equal(rb(reps[1].html)[0].html.includes('data-composer-key="p1:2"'),true);
 // 중간 답글(인덱스 2) 삭제는 그 자손(3)만 함께 지우고 원댓글·첫 답글은 남긴다.
 run('replyTools.remove(W().posts[0],2,W())');
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().posts[0].comments.map(c=>c.a))')),['글쓴이','피피의당근']);
 const after=run("ui.rt=null;cmc(W().posts[0],W())");
 assert.equal(cmRe(after).length,1);
 assert.equal(rb(after).length,1);
 assert.match(cmRe(after)[0].html,/>피피의당근<\/b>/);
 assert.doesNotMatch(after,/여우비|너무 좋은 분 만나셨잖아/);
});
test('4단계 이상 깊은 대댓글도 들여쓰기가 3단계에서 멈춰 390px에서 카드가 넓게 유지된다',()=>{
 const {run}=fixture();seedDeep(run,6);
 const html=run('cmc(W().posts[0],W())');
 const reps=cmRe(html);
 assert.equal(reps.length,6);
 const indents=reps.map(r=>+r.html.match(/style="padding-left:(\d+)px"/)[1]);
 const widths=reps.map(r=>+r.html.match(/cm-d(\d)/)[1]);
 assert.deepEqual(indents,[16,30,44,44,44,44]);
 assert.deepEqual(widths,[1,2,3,3,3,3]);
 // 390px 화면: 들여쓰기 + 좌우 패딩(16) + 화살표(18) + 간격(8)을 빼도 카드 폭이 300px 이상.
 const maxIndent=Math.max(...indents);
 const cardWidth=390-maxIndent-16-18-8;
 assert.equal(cardWidth>=300,true,String(cardWidth));
 // 줄바꿈·축소 규칙: 카드와 행은 min-width:0, 본문은 단어 중간 줄바꿈 허용.
 const cmCss=indexHtml.match(/\.cm-re\{[^}]*\}/)[0];
 const rbCss=indexHtml.match(/\.rb\{[^}]*\}/)[0];
 assert.match(cmCss,/min-width:0/);
 assert.match(rbCss,/min-width:0/);
 assert.match(rbCss,/flex:1/);
 assert.match(indexHtml,/\.pw\{[^}]*overflow-wrap:anywhere/);
 // 깊은 답글 내용도 잘리지 않고 그대로 렌더링된다.
 for(let d=4;d<=6;d++)assert.equal(html.includes(`${d}단계 아주 긴 내용`),true);
});
test('에타도 같은 중첩 상자 대신 답글마다 개별 회색 블럭으로 나란히 렌더링하고 깊이 들여쓰기는 3단계에서 멈춘다',()=>{
 const {run}=fixture();seedEtaThread(run);
 const html=run('etaComments(W().posts[0],W())');
 assert.equal(etaThread(html).length,1,html);
 assert.equal(etaRep(html).length,4,html);
 assert.doesNotMatch(html,/class=eta-re\b/);
 const reps=etaRep(html);
 for(let k=0;k<reps.length-1;k++)assert.equal(reps[k].end<=reps[k+1].start,true,html);
 reps.forEach((rep,k)=>{
  assert.match(rep.html,new RegExp('^<div class="eta-c eta-rep eta-d'+(k+1<=3?k+1:3)+'"'));
  assert.equal(rep.html.includes(`onclick="rt('e1',${k+1})"`),true);
  assert.equal(rep.html.includes('답글'),true);
 });
 assert.match(reps[3].html,/네 번째 답글/);
 // 깊이 3 이상은 같은 들여쓰기 — 390px에서 블럭 폭이 320px 이상 남는다.
 const etaCss=indexHtml.match(/\.eta-rep\.eta-d3\{[^}]*\}/)[0];
 const margin=+etaCss.match(/margin-left:(\d+)px/)[1];
 assert.equal(margin,30);
 assert.equal(390-margin-16-16>=320,true);
 assert.equal(html.includes('원댓글'),true);
 assert.equal(etaRep(html).some(r=>r.html.includes('원댓글')),false);
});
