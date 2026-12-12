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
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'cm1',platform:'cm',author:'아렌팬',title:'어제 경기 후기',body:'9회 역전승이었다.\\n정말 짜릿했다.',views:42,comments:[{a:'로얄팬',t:'부럽다',re:-1}],club:'아렌 브루인스',time:1},
  {id:'cm2',platform:'cm',author:'오션팬',title:'주말 직관 후기',body:'바다가 보이는 구장.',views:7,comments:[],club:'오션 샤크스',time:2},
  {id:'ig1',platform:'ig',author:'seoa.daily',body:'인스타 게시물',views:3,comments:[]}
 ],accounts:[],clubs:[],liked:{},episodes:[]}]};save=async()=>{};render=()=>{};ui.tab='story';`);
 return {run,localStorage};
}
test('헤더: EP.01 | 제목과 날짜·장소 줄을 읽고 본문에서 제외',()=>{
 const {run}=fixture();
 const raw='EP.01 | 처음 뵙겠습니다\n2027년 11월 20일 · 서울\n\n@: 첫 문장입니다.';
 const head=JSON.parse(run(`JSON.stringify(epSplit(${JSON.stringify(raw)}).head)`));
 assert.equal(head.no,'01');assert.equal(head.title,'처음 뵙겠습니다');assert.equal(head.date,'2027년 11월 20일');assert.equal(head.place,'서울');assert.equal(head.found,true);
 const body=run(`epSplit(${JSON.stringify(raw)}).body`);
 assert.equal(body,'@: 첫 문장입니다.');
 assert.doesNotMatch(run(`epRender(${JSON.stringify(raw)},null)`),/처음 뵙겠습니다/);
 assert.equal(run('epLabel({no:"01"})'),'EP.01');
 assert.equal(run('epLabel({no:"EP.7"})'),'EP.07');
 assert.equal(run('epLabel({no:"외전"})'),'외전');
});
test('헤더가 없는 본문은 그대로 두고 첫 줄을 나레이션으로 렌더',()=>{
 const {run}=fixture();
 const split=JSON.parse(run('JSON.stringify(epSplit("그냥 문장입니다.\\n두 번째 줄."))'));
 assert.equal(split.head.found,false);
 assert.equal(split.body,'그냥 문장입니다.\n두 번째 줄.');
 // 날짜가 아닌 · 문장은 메타로 오인하지 않는다.
 const r=JSON.parse(run('JSON.stringify(epSplit("EP.02 | 제목\\n그가 웃었다 · 그리고 돌아섰다"))'));
 assert.equal(r.head.date,'');assert.equal(r.head.title,'제목');
});
test('본문 서식: 나레이션·대사·기울임·강조·장면 구분·문단 간격',()=>{
 const {run}=fixture();
 const raw='@: **아렌** 구장에 비가 내렸다.\n@차도윤: 오늘 경기는 어떻게 됩니까?\n@서아: *모르겠어요.*\n---\n*그날 밤은 길었다.*\n**마지막 문장**';
 const html=run(`epRender(${JSON.stringify(raw)},null)`);
 assert.match(html,/class="ep-p ep-narr"><b>아렌<\/b> 구장에 비가 내렸다\./);
 assert.match(html,/class="ep-p ep-dial"><b class=ep-who>차도윤<\/b><span class=ep-say>오늘 경기는 어떻게 됩니까\?<\/span>/);
 assert.match(html,/class="ep-p ep-dial"><b class=ep-who>서아<\/b><span class=ep-say><i>모르겠어요\.<\/i><\/span>/);
 assert.match(html,/ep-hr/);
 assert.match(html,/class="ep-p ep-italic">그날 밤은 길었다\.<\/p>/);
 assert.match(html,/class="ep-p"><b>마지막 문장<\/b><\/p>/);
 assert.doesNotMatch(html,/<script|onerror=/);
});
test('모든 입력은 이스케이프되어 XSS가 실행되지 않음',()=>{
 const {run}=fixture();
 const raw='@: <img src=x onerror=alert(1)>\n@<b>해커</b>: <script>alert(2)<\/script>\n**<svg onload=alert(3)>**';
 const html=run(`epRender(${JSON.stringify(raw)},null)`);
 assert.doesNotMatch(html,/<img|<script|<svg|<b>해커/);
 assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(html,/&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
});
test('커뮤니티 게시글 카드: 최신 원본 내용·삭제 안내',()=>{
 const {run}=fixture();
 const html=run('epCard(W(),"cm1",false)');
 assert.match(html,/아렌 브루인스/);
 assert.match(html,/어제 경기 후기/);
 assert.match(html,/아렌팬/);
 assert.match(html,/조회 42/);
 assert.match(html,/댓글 1/);
 assert.match(html,/9회 역전승/);
 assert.match(html,/게시글 보러 가기/);
 assert.match(html,/epGoCm\('cm1'\)/);
 const gone=run('epCard(W(),"nope",false)');
 assert.match(gone,/삭제된 게시글입니다/);
 assert.doesNotMatch(gone,/epGoCm/);
 assert.equal(run('epCard(W(),"ig1",false).includes("삭제된 게시글입니다")'),true);
});
test('카드 토큰: 커서 위치 삽입·다중 삽입·이동·제거해도 원본 게시글은 그대로',()=>{
 const {run}=fixture();
 const body='@: 첫 문장\n\n@: 마지막 문장';
 const out1=JSON.parse(run(`JSON.stringify(epInsertToken(${JSON.stringify(body)},${'@: 첫 문장'.length},'cm1'))`));
 assert.equal(out1.body,'@: 첫 문장\n\n{{cm:cm1}}\n\n\n\n@: 마지막 문장'.replace(/\n{4}/,'\n\n'));
 assert.equal(out1.body.slice(out1.caret-14,out1.caret).includes('{{cm:cm1}}'),true);
 const out2=JSON.parse(run(`JSON.stringify(epInsertToken(${JSON.stringify(out1.body)},${out1.body.length},'cm2'))`));
 assert.equal(run(`epTokens(${JSON.stringify(out2.body)}).length`),2);
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(out2.body)}).map(t=>t.id))`),'["cm1","cm2"]');
 const moved=run(`epMoveToken(${JSON.stringify(out2.body)},1,-1)`);
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(moved)}).map(t=>t.id))`),'["cm1","cm2"]');
 const moved2=run(`epMoveToken(${JSON.stringify(moved)},1,-1)`);
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(moved2)}).map(t=>t.id))`),'["cm2","cm1"]');
 assert.equal(run(`epMoveToken(${JSON.stringify(moved2)},0,1)`).includes('@: 마지막 문장'),true);
 const removed=run(`epRemoveToken(${JSON.stringify(out2.body)},0)`);
 assert.equal(run(`epTokens(${JSON.stringify(removed)}).length`),1);
 assert.equal(removed.includes('@: 첫 문장')&&removed.includes('@: 마지막 문장'),true);
 const posts=run('W().posts.length');assert.equal(posts,3);
 assert.equal(run('epTokens("@: {{cm:cm1}} 는 카드가 아님").length'),0);
});
test('본문에 넣은 순서대로 렌더되고 카드 사이의 글은 그대로',()=>{
 const {run}=fixture();
 const raw='@: 앞\n{{cm:cm1}}\n@: 가운데\n{{cm:cm2}}\n@: 뒤';
 const html=run(`epRender(${JSON.stringify(raw)},id=>epCard(W(),id,false))`);
 const first=html.indexOf('어제 경기 후기'),mid=html.indexOf('가운데'),second=html.indexOf('주말 직관 후기'),last=html.indexOf('뒤');
 assert.ok(first>0&&mid>first&&second>mid&&last>second,html);
});
test('세계관별 저장: 다른 세계관의 이야기는 섞이지 않음',()=>{
 const {run}=fixture();
 run('S.worlds.push({id:"v",name:"세계관 B",posts:[],accounts:[],clubs:[],liked:{},episodes:[{id:"e9",no:"01",title:"B의 이야기",body:"@: B",updatedAt:1}]})');
 run('S.cur="w";ui.epDraft={world:"w",id:null,no:"01",title:"A의 이야기",date:"",place:"",body:"@: A"};epCommit()');
 assert.equal(run('epList(S.worlds[0]).length'),1);
 assert.equal(run('epList(S.worlds[1]).length'),1);
 run('S.cur="v"');
 assert.equal(run('storyView(W()).includes("B의 이야기")'),true);
 assert.equal(run('storyView(W()).includes("A의 이야기")'),false);
});
test('작성·수정·삭제: 번호 자동, 원문 보존, 삭제는 두 번 눌러야 실행',()=>{
 const {run}=fixture();
 run('ui.epDraft={world:"w",id:null,no:"",title:"",date:"",place:"",body:"EP.03 | 세 번째 이야기\\n2027년 11월 20일 · 서울\\n\\n@: 본문"}');
 run('epCommit()');
 const ep=JSON.parse(run('JSON.stringify(epList(W())[0])'));
 assert.equal(ep.no,'03');assert.equal(ep.title,'세 번째 이야기');assert.equal(ep.date,'2027년 11월 20일');assert.equal(ep.place,'서울');
 assert.equal(ep.body,'EP.03 | 세 번째 이야기\n2027년 11월 20일 · 서울\n\n@: 본문');
 assert.equal(run('ui.view.t'),'ep');assert.equal(run('ui.view.id'),ep.id);
 run(`epEdit('${ep.id}');ui.epDraft.body='@: 고친 본문';epCommit()`);
 assert.equal(run('epList(W())[0].body'),'@: 고친 본문');
 assert.equal(run('epList(W())[0].title'),'세 번째 이야기');
 run(`epDelete('${ep.id}')`);
 assert.equal(run('epList(W()).length'),1);
 assert.equal(run('ui.arm'),'epd'+ep.id);
 run(`epDelete('${ep.id}')`);
 assert.equal(run('epList(W()).length'),0);
});
test('임시 저장: 새로고침 후 복구되고, 저장하면 임시 저장이 지워짐',()=>{
 const {run,localStorage}=fixture();
 run('ui.epDraft={world:"w",id:null,no:"04",title:"작성 중",date:"",place:"",body:"@: 아직 저장 전"};epStoreDraft(ui.epDraft)');
 assert.ok(localStorage.getItem('myverse:epdraft:w:new'));
 const saved=JSON.parse(localStorage.getItem('myverse:epdraft:w:new'));
 assert.equal(saved.body,'@: 아직 저장 전');
 run('ui.epDraft=null;epNew()');
 assert.equal(run('ui.epDraft.body'),'@: 아직 저장 전');
 assert.equal(run('ui.epDraft.restored'),true);
 run('epCommit()');
 assert.equal(localStorage.getItem('myverse:epdraft:w:new'),null);
 assert.equal(run('epList(W())[0].title'),'작성 중');
});
test('정렬: 번호순·최신순, 이전·다음 화 이동',()=>{
 const {run}=fixture();
 run('W().episodes=[{id:"a",no:"02",title:"둘",body:"@: b",updatedAt:20},{id:"b",no:"01",title:"하나",body:"@: a",updatedAt:10},{id:"c",no:"10",title:"열",body:"@: c",updatedAt:30}]');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["b","a","c"]');
 run('ui.epSort="new"');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["c","a","b"]');
 run('ui.epSort="no";ui.view={t:"ep",id:"a"}');
 const html=run('storyView(W())');
 assert.match(html,/epGo\('b'\)/);
 assert.match(html,/epGo\('c'\)/);
});
test('커뮤니티 게시글에서 관련 이야기로 이동',()=>{
 const {run}=fixture();
 run('W().episodes=[{id:"a",no:"01",title:"첫 이야기",body:"@: 앞\\n{{cm:cm1}}\\n@: 뒤",updatedAt:1},{id:"b",no:"02",title:"다른 이야기",body:"@: 무관",updatedAt:2}]');
 const back=run('epBacklinks(W(),W().posts[0])');
 assert.match(back,/관련 이야기/);
 assert.match(back,/EP\.01/);
 assert.doesNotMatch(back,/다른 이야기/);
 assert.equal(run('epBacklinks(W(),W().posts[1])'),'');
});
