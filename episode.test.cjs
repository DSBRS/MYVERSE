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
  {id:'ig1',platform:'ig',author:'seoa.daily',body:'인스타 게시물',views:3,imgs:[],likes:0,comments:[],time:3}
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
test('이야기 탭 직접 작성·수정(epCommit): 5종 태그를 카드 토큰으로 저장',()=>{
 const {run}=fixture();
 run(`W().posts.push(
  {id:'yt1',platform:'yt',author:'bruins',title:'홈 개막전 하이라이트',body:'개막전 장면',ch:'ch1',comments:[],likes:0,views:5,time:5,seq:5},
  {id:'yc1',platform:'ytc',author:'bruins',title:'다음 경기 투표',body:'다음 경기 어떻게 될까요?',ch:'ch1',comments:[],likes:2,time:6,seq:6},
  {id:'st1',platform:'igs',author:'seoa.daily',body:'꽃을 두었어요',imgs:[],comments:[],time:7,seq:7}
 )`);
 const raw='EP.20 | 직접 작성\n2027년 12월 13일 · 서울\n\n@: 본문\n[커뮤니티: 어제 경기 후기]\n[인스타: 인스타 게시물]\n[인스스: 꽃]\n[유튜브: 홈 개막전 하이라이트]\n[유튜브 커뮤니티: 다음 경기]\n[커뮤니티: 없는 글]';
 run(`ui.epDraft={world:'w',id:null,no:'20',title:'직접 작성',date:'',place:'',body:${JSON.stringify(raw)}}`);
 run('epCommit()');
 const ep=JSON.parse(run('JSON.stringify(epList(W())[0])'));
 assert.ok(ep.body.includes('{{cm:cm1}}'),ep.body);
 assert.ok(ep.body.includes('{{ig:ig1}}'),ep.body);
 assert.ok(ep.body.includes('{{igs:st1}}'),ep.body);
 assert.ok(ep.body.includes('{{yt:yt1}}'),ep.body);
 assert.ok(ep.body.includes('{{ytc:yc1}}'),ep.body);
 assert.doesNotMatch(ep.body,/\[커뮤니티: 어제 경기 후기\]/);
 assert.doesNotMatch(ep.body,/\[유튜브: 홈 개막전 하이라이트\]/);
 assert.match(ep.body,/\[커뮤니티: 없는 글\]/);
 // 제목 앞 말머리가 붙은 글도 말머리 없이 적으면 연결된다.
 run(`W().posts.push({id:'cm9',platform:'cm',author:'아렌팬',title:'[두산] 오늘 경기 요약',body:'역전승',comments:[],club:'',time:8,seq:8})`);
 run(`epEdit('${ep.id}');ui.epDraft.body+='\\n[커뮤니티: 오늘 경기 요약]';epCommit()`);
 assert.match(run(`epById(W(),'${ep.id}').body`),/\{\{cm:cm9\}\}/);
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
test('정렬: 최신화순(기본)·1화부터, 이전·다음 화 이동',()=>{
 const {run}=fixture();
 run('W().episodes=[{id:"a",no:"02",title:"둘",body:"@: b",createdAt:2,updatedAt:20},{id:"b",no:"01",title:"하나",body:"@: a",createdAt:1,updatedAt:10},{id:"c",no:"10",title:"열",body:"@: c",createdAt:3,updatedAt:30}]');
 // 기본 정렬은 최신화순: 화수 큰 화가 위, 1화가 맨 아래
 assert.equal(run('ui.epSort'),'desc');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["c","a","b"]');
 // 옛 화를 나중에 고쳐도 화수 순서를 지켜 1화가 위로 튀지 않는다
 run('W().episodes[1].updatedAt=99');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["c","a","b"]');
 // 번호 없는 화는 화수 비교에서 빼고 맨 아래에 둠
 run('W().episodes.push({id:"d",no:"외전",title:"외전",body:"@: d",createdAt:9})');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["c","a","b","d"]');
 const latest=run('storyView(W())');
 assert.match(latest,/최신화순/);assert.match(latest,/1화부터/);
 assert.match(latest,/aria-pressed="true"[^>]*>최신화순/);
 // 1화부터는 화수 오름차순
 run('ui.epSort="no"');
 assert.equal(run('JSON.stringify(epSorted(W()).map(e=>e.id))'),'["b","a","c","d"]');
 assert.match(run('storyView(W())'),/aria-pressed="true"[^>]*>1화부터/);
 // 읽기 화면의 이전·다음 화는 정렬과 무관하게 1화→2화→10화 순서
 run('ui.epSort="desc";ui.view={t:"ep",id:"a"}');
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
// --- 인스타(ig)·인스타 스토리(igs) 카드 ---
function snsFixture(){
 const {run}=fixture();
 run(`W().accounts.push({id:'seoa.daily',nick:'서아',emoji:'🌷',bio:'',type:'팬',verified:false,club:'',followers:0,following:0});
 W().posts.push({id:'ig9',platform:'ig',author:'seoa.daily',body:'아무 날도 아닌데 오빠가 사다 준 꽃...\\n오늘 세상에서 제일 행복한 사람은 저예요!! 🌷',imgs:[{n:1,desc:'꽃'},{n:2,desc:'바다'}],likes:12846,comments:[{a:'petal_cloud',t:'예뻐요'}],time:5,seq:4,views:3});
 W().posts.push({id:'st9',platform:'igs',author:'seoa.daily',body:'제일 잘 보이는 곳에 두었어요!!\\n시들지 않았으면 좋겠다아...',imgs:[{n:1,desc:'꽃'}],likes:3,comments:[],time:6,seq:5,views:1});`);
 return {run};
}
test('토큰: cm/ig/igs 세 플랫폼을 모두 읽고 기존 cm 표기는 그대로',()=>{
 const {run}=fixture();
 assert.equal(run('epTokenOf("cm1")'),'{{cm:cm1}}');
 assert.equal(run('epTokenOf("ig1","ig")'),'{{ig:ig1}}');
 assert.equal(run('epTokenOf("s1","igs")'),'{{igs:s1}}');
 const body='@: 앞\n{{cm:cm1}}\n{{ig:ig1}}\n{{igs:s1}}\n@: 뒤';
 const toks=JSON.parse(run(`JSON.stringify(epTokens(${JSON.stringify(body)}))`));
 assert.deepEqual(toks.map(t=>[t.platform,t.id]),[['cm','cm1'],['ig','ig1'],['igs','s1']]);
 assert.equal(run(`epTokens(${JSON.stringify(body)}).length`),3);
 assert.equal(run('epTokens("@: {{ig:ig1}} 는 카드가 아님").length'),0);
 assert.equal(run('epTokens("{{xx:ig1}}").length'),0);
 const out=JSON.parse(run(`JSON.stringify(epInsertToken("@: 하나","@: 하나".length,"ig1","ig"))`));
 assert.match(out.body,/\{\{ig:ig1\}\}/);
 const out2=JSON.parse(run(`JSON.stringify(epInsertToken(${JSON.stringify(out.body)},${out.body.length},"s1","igs"))`));
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(out2.body)}).map(t=>t.platform+":"+t.id))`),'["ig:ig1","igs:s1"]');
 const spaced='@: 하나\n\n{{ig:ig1}}\n\n{{igs:s1}}\n@: 뒤';
 const moved=run(`epMoveToken(${JSON.stringify(spaced)},1,-1)`);
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(moved)}).map(t=>t.id))`),'["s1","ig1"]');
 const removed=run(`epRemoveToken(${JSON.stringify(spaced)},0)`);
 assert.equal(run(`JSON.stringify(epTokens(${JSON.stringify(removed)}).map(t=>t.id))`),'["s1"]');
 assert.match(removed,/@: 하나/);
});
test('인스타 카드: @작성자·본문 발췌·사진 수·좋아요·댓글·이동, 스토리 카드와 삭제 안내',()=>{
 const {run}=snsFixture();
 const ig=run('epCard(W(),"ig9",false,"ig")');
 assert.match(ig,/인스타 · @seoa\.daily/);
 assert.match(ig,/아무 날도 아닌데 오빠가 사다 준 꽃/);
 assert.match(ig,/사진 2장/);
 assert.match(ig,/좋아요 12,846/);
 assert.match(ig,/댓글 1/);
 assert.match(ig,/인스타 보러 가기/);
 assert.match(ig,/data-scroll-key="epcard:ig9"/);
 assert.match(ig,/epGoIg\('ig9'\)/);
 assert.doesNotMatch(ig,/epGoIgs|epGoCm/);
 assert.equal(run('epCard(W(),"ig9",true,"ig").includes("epGoIg")'),false);
 const igs=run('epCard(W(),"st9",false,"igs")');
 assert.match(igs,/인스타 스토리 · @seoa\.daily/);
 assert.match(igs,/제일 잘 보이는 곳에 두었어요/);
 assert.match(igs,/사진 1장/);
 assert.match(igs,/스토리 보러 가기/);
 assert.match(igs,/epGoIgs\('st9'\)/);
 const goneIg=run('epCard(W(),"nope",false,"ig")');
 assert.match(goneIg,/삭제된 인스타 게시물입니다/);
 assert.doesNotMatch(goneIg,/epGoIg/);
 const goneSt=run('epCard(W(),"nope",false,"igs")');
 assert.match(goneSt,/삭제된 스토리입니다/);
 assert.match(run('epCard(W(),"nope",false,"cm")'),/삭제된 게시글입니다/);
 // 본문 안에서 순서대로 렌더되고 플랫폼이 콜백으로 전달된다.
 const raw='@: 앞\n{{ig:ig9}}\n@: 가운데\n{{igs:st9}}\n@: 뒤';
 const html=run(`epRender(${JSON.stringify(raw)},(id,pl)=>epCard(W(),id,false,pl))`);
 const a=html.indexOf('인스타 · @seoa.daily'),b=html.indexOf('가운데'),c=html.indexOf('인스타 스토리'),d=html.indexOf('뒤');
 assert.ok(a>0&&b>a&&c>b&&d>c,html);
});
test('삽입된 게시글 목록: 플랫폼 태그와 제목·발췌, 순서 이동·제거',()=>{
 const {run}=snsFixture();
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:'@: 본문\\n\\n{{cm:cm1}}\\n\\n{{ig:ig9}}\\n\\n{{igs:st9}}\\n\\n{{ig:gone}}'}`);
 const html=run('epCardsHtml(W())');
 assert.match(html,/삽입된 게시글/);
 assert.match(html,/4개/);
 assert.match(html,/<span class=tag>커뮤니티<\/span>어제 경기 후기/);
 assert.match(html,/<span class=tag>인스타<\/span>@seoa\.daily · 아무 날도 아닌데/);
 assert.match(html,/<span class=tag>스토리<\/span>@seoa\.daily · 제일 잘 보이는/);
 assert.match(html,/<span class=tag>인스타<\/span>삭제된 인스타 게시물입니다/);
 assert.match(html,/epMoveCard\(1,-1\)/);
 assert.match(html,/epRemoveCard\(2\)/);
 run('epMoveCard(1,-1)');
 assert.equal(run('JSON.stringify(epTokens(ui.epDraft.body).map(t=>t.id))'),'["ig9","cm1","st9","gone"]');
 run('epRemoveCard(0)');
 assert.equal(run('JSON.stringify(epTokens(ui.epDraft.body).map(t=>t.id))'),'["cm1","st9","gone"]');
 assert.equal(run('W().posts.length'),5);
});
test('피커: 전체/커뮤니티/인스타/인스스 탭과 검색',()=>{
 const {run}=snsFixture();
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:'@: 본문'};ui.epCaret=null;epOpenPicker()`);
 assert.equal(run('ui.epPicker'),true);assert.equal(run('ui.epPl'),'all');
 assert.equal(run('epPickPool(W(),"ig").filter(p=>p.platform!=="ig").length'),0);
 assert.equal(run('epPickPool(W(),"ig").map(p=>p.id).includes("ig9")'),true);
 assert.equal(run('JSON.stringify(epPickPool(W(),"igs").map(p=>p.id))'),'["st9"]');
 assert.equal(run('JSON.stringify(epPickPool(W(),"cm").map(p=>p.id))'),'["cm2","cm1"]');
 assert.equal(run('epPickPool(W(),"all").length'),5);
 const picker=run('epPickerHtml(W())');
 assert.match(picker,/게시글·SNS 삽입/);
 for(const t of ['전체','커뮤니티','인스타','인스스'])assert.match(picker,new RegExp('>'+t+'<'));
 assert.match(picker,/epPickTab\('igs'\)/);
 run(`ui.epPl='ig';ui.epQ='꽃'`);
 const list=run('epPickList(W(),epPickPool(W(),ui.epPl).filter(epMatch(ui.epQ)))');
 assert.match(list,/@seoa\.daily/);
 assert.match(list,/epInsertCard\('ig9','ig'\)/);
 assert.doesNotMatch(list,/커뮤니티<\/span>/);
 assert.match(run('epPickList(W(),[])'),/조건에 맞는 게시글이 없습니다/);
 // 삽입은 플랫폼별 토큰으로 들어간다.
 run(`ui.epPl='igs';ui.epCaret=4;epInsertCard('st9','igs')`);
 assert.match(run('ui.epDraft.body'),/\{\{igs:st9\}\}/);
 assert.equal(run('ui.epPicker'),false);
});
test('카드 클릭 이동: 인스타는 상세 화면, 스토리는 읽던 이야기 위 오버레이',()=>{
 const {run}=snsFixture();
 run(`viewState={reveal:k=>{globalThis.rv=k}};render=()=>{globalThis.rc=(globalThis.rc||0)+1}`);
 run(`epGoIg('ig9')`);
 assert.equal(run('ui.tab'),'ig');
 assert.equal(run('ui.view.t'),'igpost');
 assert.equal(run('ui.view.id'),'ig9');
 assert.equal(run('ui.epBack'),null);
 assert.equal(run('globalThis.rc'),1);
 run(`W().posts.push({id:'st0',platform:'igs',author:'seoa.daily',body:'이전 스토리',imgs:[],likes:0,comments:[],time:4,seq:6});
 W().posts.push({id:'stx',platform:'igs',author:'wings_daily',body:'다른 사람 스토리',imgs:[],likes:0,comments:[],time:7,seq:7});
 W().episodes=[{id:'ep1',no:'01',title:'첫 이야기',body:'@: 카드 앞\\n{{ig:ig9}}\\n{{igs:st9}}'}];`);
 // 이야기에서 열면 읽던 에피소드로 돌아갈 정보를 남긴다.
 run(`ui.tab='story';ui.view={t:'ep',id:'ep1'};epGoIg('ig9')`);
 assert.equal(run('ui.epBack.ep'),'ep1');
 assert.equal(run('ui.epBack.card'),'ig9');
 // 인스스는 탭을 바꾸지 않고 지금 이야기 화면 위에만 띄운다.
 run(`ui.tab='story';ui.view={t:'ep',id:'ep1'};epGoIgs('st9')`);
 assert.equal(run('ui.tab'),'story');
 assert.equal(run('ui.view.id'),'ep1');
 assert.equal(run(`ui.story.a`),'seoa.daily');
 const want=run(`vis(W(),'igs').filter(s=>s.author==='seoa.daily').reverse().findIndex(s=>s.id==='st9')`);
 assert.equal(run('ui.story.i'),want);
 assert.match(run('storyOv(W())'),/제일 잘 보이는 곳에 두었어요/);
 assert.match(run('storyOv(W())'),/event\.stopPropagation\(\);ui\.story=null;render\(\)/);
 // 닫거나 마지막 스토리를 넘겨도 읽던 이야기가 그대로 남는다.
 run(`ui.story=null;render()`);
 assert.equal(run('ui.tab'),'story');assert.equal(run('ui.view.id'),'ep1');
 run(`ui.story={a:'seoa.daily',i:99}`);
 assert.equal(run('storyOv(W())'),'');
 assert.equal(run('ui.story'),null);
 assert.equal(run('ui.tab'),'story');assert.equal(run('ui.view.id'),'ep1');
 // 없는 게시물·스토리로는 이동하지 않는다.
 run(`ui.tab='story';ui.story=null;epGoIg('nope')`);
 assert.equal(run('ui.tab'),'story');
 run(`epGoIgs('ig9')`);
 assert.equal(run('ui.tab'),'story');
 assert.equal(run('ui.epBack.card'),'ig9');
});
test('인스타 카드 상세 화면: 뒤로 가기·좋아요·댓글·프로필·사진, 편집 모드에서만 수정·삭제',()=>{
 const {run}=snsFixture();
 run(`ui.tab='ig';ui.view={t:'igpost',id:'ig9'}`);
 const html=run('igView(W())');
 assert.match(html,/aria-label=뒤로 onclick="viewState\.back\(\)"/);
 assert.match(html,/좋아요 12,846/);
 assert.match(html,/tgl\('ig9'\)/);
 assert.match(html,/아무 날도 아닌데 오빠가 사다 준 꽃/);
 assert.match(html,/예뻐요/);
 assert.match(html,/id=cx_t/);
 assert.match(html,/data-composer-key=\"ig9:-1\"/);
 assert.match(html,/ui\.view=\{t:'prof',id:'seoa\.daily'(?:,pl:'ig')?\}/);
 assert.match(html,/data-carousel/);
 assert.doesNotMatch(html,/dpost\('ig9'\)/);
 run('ui.edit=true');
 assert.match(run('igView(W())'),/dpost\('ig9'\)/);
 // 사라진 게시물이면 인스타 피드로 돌아간다.
 run(`ui.edit=false;ui.view={t:'igpost',id:'nope'}`);
 const feed=run('igView(W())');
 assert.equal(run('ui.view'),null);
 assert.match(feed,/Instagram/);
});
test('하단 탭을 직접 누르면 이야기 복귀 정보를 지움',()=>{
 const {run}=fixture();
 run(`ui.epBack={ep:'ep1',card:'cm1'};ui.tab='ig'`);
 const nav=run('navHtml()');
 assert.match(nav,/ui\.epBack=null/);
 assert.match(nav,/msGo\('story',null\)/);
 assert.match(nav,/msGo\('cm',null\)/);
});
// --- 유튜브(yt)·유튜브 커뮤니티(ytc) 카드 ---
function ytFixture(){
 const {run}=fixture();
 run(`W().channels=[{id:'ch1',name:'브루인스 TV',handle:'@bruins',subs:1200}];
 W().accounts.push({id:'brand',nick:'브루인스',emoji:'⚾',bio:'',type:'채널',verified:true,club:'',followers:0,following:0});
 W().posts.push({id:'vid1',platform:'yt',ch:'ch1',chn:'브루인스 TV',title:'홈 개막전 하이라이트',len:'12:34',views:5231,imgs:[{n:1,desc:'개막전 썸네일',img:null}],comments:[{a:'brand',t:'좋아요'}],body:'개막전 주요 장면을 모았습니다.',time:10,seq:10});
 W().posts.push({id:'yc1',platform:'ytc',ch:'ch1',chn:'브루인스 TV',body:'다음 경기 어떻게 될까요?\\n투표 많이 해 주세요.',imgs:[{n:1,desc:'경기 사진'},{n:2,desc:'관중석'}],poll:[{o:'승',v:3},{o:'패',v:1}],likes:7,comments:[],time:11,seq:11});`);
 return {run};
}
test('유튜브 카드: 채널명·제목·길이·조회·댓글, 유튜브 커뮤니티 카드와 삭제 안내',()=>{
 const {run}=ytFixture();
 const yt=run('epCard(W(),"vid1",false,"yt")');
 assert.match(yt,/유튜브 · 브루인스 TV/);
 assert.match(yt,/홈 개막전 하이라이트/);
 assert.match(yt,/12:34/);
 assert.match(yt,/조회 5,231회/);
 assert.match(yt,/댓글 1/);
 assert.match(yt,/영상 보러 가기/);
 assert.match(yt,/data-scroll-key="epcard:vid1"/);
 assert.match(yt,/epGoYt\('vid1'\)/);
 assert.doesNotMatch(yt,/epGoYtc|epGoCm/);
 assert.equal(run('epCard(W(),"vid1",true,"yt").includes("epGoYt")'),false);
 const ytc=run('epCard(W(),"yc1",false,"ytc")');
 assert.match(ytc,/유튜브 커뮤니티 · 브루인스 TV/);
 assert.match(ytc,/다음 경기 어떻게 될까요/);
 assert.match(ytc,/투표/);
 assert.match(ytc,/사진 2장/);
 assert.match(ytc,/좋아요 7/);
 assert.match(ytc,/유튜브 커뮤니티 보러 가기/);
 assert.match(ytc,/epGoYtc\('yc1'\)/);
 assert.match(run('epCard(W(),"nope",false,"yt")'),/삭제된 유튜브 영상입니다/);
 assert.match(run('epCard(W(),"nope",false,"ytc")'),/삭제된 유튜브 커뮤니티 글입니다/);
 // 토큰·삽입·렌더
 assert.equal(run('epTokenOf("vid1","yt")'),'{{yt:vid1}}');
 assert.equal(run('epTokenOf("yc1","ytc")'),'{{ytc:yc1}}');
 const toks=JSON.parse(run('JSON.stringify(epTokens("@: a\\n{{yt:vid1}}\\n{{ytc:yc1}}"))'));
 assert.deepEqual(toks.map(t=>[t.platform,t.id]),[['yt','vid1'],['ytc','yc1']]);
 const out=JSON.parse(run(`JSON.stringify(epInsertToken("@: 하나","@: 하나".length,"vid1","yt"))`));
 assert.match(out.body,/\{\{yt:vid1\}\}/);
 const raw='@: 앞\n{{yt:vid1}}\n@: 가운데\n{{ytc:yc1}}\n@: 뒤';
 const html=run(`epRender(${JSON.stringify(raw)},(id,pl)=>epCard(W(),id,false,pl))`);
 const a=html.indexOf('유튜브 · 브루인스 TV'),b=html.indexOf('가운데'),c=html.indexOf('유튜브 커뮤니티 · 브루인스 TV'),d=html.indexOf('뒤');
 assert.ok(a>0&&b>a&&c>b&&d>c,html);
});
test('삽입 목록·피커: 유튜브·유튜브 커뮤 태그, 채널명 검색, 삽입',()=>{
 const {run}=ytFixture();
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:'@: 본문\\n\\n{{yt:vid1}}\\n\\n{{ytc:yc1}}\\n\\n{{yt:gone}}'}`);
 const list=run('epCardsHtml(W())');
 assert.match(list,/<span class=tag>유튜브<\/span>홈 개막전 하이라이트/);
 assert.match(list,/<span class=tag>유튜브 커뮤<\/span>브루인스 TV · 다음 경기/);
 assert.match(list,/<span class=tag>유튜브<\/span>삭제된 유튜브 영상입니다/);
 assert.equal(run('JSON.stringify(epPickPool(W(),"yt").map(p=>p.id))'),'["vid1"]');
 assert.equal(run('JSON.stringify(epPickPool(W(),"ytc").map(p=>p.id))'),'["yc1"]');
 assert.equal(run('epPickPool(W(),"all").filter(p=>p.platform==="yt"||p.platform==="ytc").length'),2);
 run(`ui.epPl='all';epOpenPicker()`);
 const picker=run('epPickerHtml(W())');
 assert.match(picker,/epPickTab\('yt'\)/);assert.match(picker,/epPickTab\('ytc'\)/);
 assert.match(picker,/>유튜브</);assert.match(picker,/>유튜브 커뮤</);
 run(`ui.epPl='yt';ui.epQ='브루인스'`);
 const ytList=run('epPickList(W(),epPickPool(W(),ui.epPl).filter(epMatch(ui.epQ)))');
 assert.match(ytList,/홈 개막전 하이라이트/);
 assert.match(ytList,/epInsertCard\('vid1','yt'\)/);
 run(`ui.epPl='ytc';ui.epQ='경기'`);
 assert.match(run('epPickList(W(),epPickPool(W(),ui.epPl).filter(epMatch(ui.epQ)))'),/유튜브 커뮤/);
 run(`ui.epCaret=4;epInsertCard('yc1','ytc')`);
 assert.match(run('ui.epDraft.body'),/\{\{ytc:yc1\}\}/);
});
test('카드 클릭 이동: 유튜브 영상과 유튜브 커뮤니티 화면으로',()=>{
 const {run}=ytFixture();
 run(`viewState={reveal:k=>{globalThis.rv=k}};render=()=>{globalThis.rc=(globalThis.rc||0)+1;globalThis.lastView=JSON.stringify({tab:ui.tab,view:ui.view})}`);
 run(`epGoYt('vid1')`);
 assert.equal(run('ui.tab'),'yt');assert.equal(run('ui.view.t'),'vid');assert.equal(run('ui.view.id'),'vid1');
 assert.equal(run('ui.tl'),0);assert.equal(run('globalThis.rc'),1);
 assert.match(run('globalThis.lastView'),/"t":"vid"/);
 run(`epGoYtc('yc1')`);
 assert.equal(run('ui.tab'),'yt');assert.equal(run('ui.view.t'),'ytc');assert.equal(run('ui.view.id'),'yc1');
 run(`ui.tab='story';ui.view=null;epGoYt('yc1')`);
 assert.equal(run('ui.tab'),'story');
 run(`epGoYtc('vid1')`);
 assert.equal(run('ui.tab'),'story');
});
// --- 태그 안의 대괄호·예전 버그 잔여 토큰 ---
test('태그 스캔: 같은 줄 안 대괄호 깊이를 세어 짝이 맞는 마지막 ]까지 읽음',()=>{
 const {run}=fixture();
 const scan=JSON.parse(run(`JSON.stringify([
  epTagScan('[인스타: [봄] 꽃]','ig',(all,inner)=>'<'+inner+'>'),
  epTagScan('[인스스: [봄] 스토리]','igs',(all,inner)=>'<'+inner+'>'),
  epTagScan('[유튜브: [하이라이트] 제목 [2부]]','yt',(all,inner)=>'<'+inner+'>'),
  epTagScan('[유튜브: [하이라이트] 제목','yt',(all,inner)=>'<'+inner+'>'),
  epTagScan('@: [커뮤니티: [잡담] 글] 그리고 [커뮤니티: 둘]','cm',(all,inner)=>'<'+inner+'>'),
  epTagScan('[유튜브: 제목] 다음 줄 [커뮤니티: 글]','yt',(all,inner)=>'<'+inner+'>')
 ])`));
 assert.deepEqual(scan,[
  '<[봄] 꽃>',
  '<[봄] 스토리>',
  '<[하이라이트] 제목 [2부]>',
  '[유튜브: [하이라이트] 제목',
  '@: <[잡담] 글> 그리고 <둘>',
  '<제목> 다음 줄 [커뮤니티: 글]'
 ]);
});
test('예전 버그로 저장된 {{yt:id}} 잔여제목] 줄도 카드로 렌더',()=>{
 const {run}=ytFixture();
 const raw='@: 경기 후 선수단 인사\n{{yt:vid1}} 백시윤의 마지막 홈보살! 경기 종료 후 선수단 인사까지]\n@: 다음 문장';
 const html=run(`epRender(${JSON.stringify(raw)},(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(html,/유튜브 · 브루인스 TV/);
 assert.match(html,/홈 개막전 하이라이트/);
 assert.doesNotMatch(html,/백시윤의 마지막 홈보살/);
 assert.doesNotMatch(html,/\{\{yt:vid1\}\}/);
 assert.match(html,/다음 문장/);
 // 삭제된 게시글은 기존과 같은 안내 카드가 된다.
 assert.match(run(`epRender('{{yt:gone}} 잔여 제목]',(id,pl)=>epCard(W(),id,false,pl))`),/삭제된 유튜브 영상입니다/);
 // 편집 화면 목록·이동·제거·미리보기 발췌도 이 줄을 카드 한 장으로 센다.
 const body='@: 하나\n{{yt:vid1}} 잔여 제목]\n\n@: 둘';
 const toks=JSON.parse(run(`JSON.stringify(epTokens(${JSON.stringify(body)}))`));
 assert.deepEqual(toks.map(t=>[t.platform,t.id,t.line]),[['yt','vid1',1]]);
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:${JSON.stringify(body)}}`);
 const list=run('epCardsHtml(W())');
 assert.match(list,/삽입된 게시글 <span class=mut>1개<\/span>/);
 assert.match(list,/<span class=tag>유튜브<\/span>홈 개막전 하이라이트/);
 assert.equal(run(`epRemoveToken(${JSON.stringify(body)},0)`),'@: 하나\n\n@: 둘');
 assert.match(run(`epMoveToken(${JSON.stringify(body)},0,1)`),/^\@: 둘\n\n\@: 하나\n\{\{yt:vid1\}\} 잔여 제목\]$/);
 assert.doesNotMatch(run(`epExcerpt(${JSON.stringify(body)})`),/잔여 제목/);
});
/* ---------- 말풍선(채팅) 보기 · 에피소드별 오른쪽 인물 ---------- */
test('화자 추출: @인물: 대사를 등장 순서대로, 같은 이름은 한 번만',()=>{
 const {run}=fixture();
 const raw='@: 나레이션입니다.\n@윤하연: 하나\n@강현우: 둘\n@윤하연: 셋\n@: 끝';
 assert.deepEqual(JSON.parse(run(`JSON.stringify(epSpeakers(${JSON.stringify(raw)}))`)),['윤하연','강현우']);
 // 오른쪽 지시·날짜·제목 줄은 화자로 세지 않는다.
 const raw2='EP.01 | 제목\n2027년 11월 20일 · 서울\n오른쪽: 서아\n@서아: 안녕';
 assert.deepEqual(JSON.parse(run(`JSON.stringify(epSpeakers(${JSON.stringify(raw2)}))`)),['서아']);
 // 대사가 없으면 빈 목록.
 assert.deepEqual(JSON.parse(run('JSON.stringify(epSpeakers("@: 나레이션뿐"))')),[]);
});
test('오른쪽 지시 줄: 읽어서 저장하고 본문에서는 숨긴다',()=>{
 const {run}=fixture();
 const pick=raw=>JSON.parse(run(`JSON.stringify(epSplit(${JSON.stringify(raw)}))`));
 const a=pick('EP.01 | 제목\n2027년 11월 20일 · 서울\n오른쪽: 윤하연\n\n@: 비가 내렸다.');
 assert.equal(a.head.right,'윤하연');assert.equal(a.head.date,'2027년 11월 20일');
 assert.equal(a.body,'@: 비가 내렸다.');assert.doesNotMatch(a.body,/오른쪽/);
 assert.equal(pick('EP.01 | 제목\n**오른쪽** 서아\n@: 비').head.right,'서아');
 assert.equal(pick('EP.01 | 제목\n시점: 서아\n@: 비').head.right,'서아');
 assert.equal(pick('EP.01 | 제목\n**주인공** 서아\n@: 비').head.right,'서아');
 assert.equal(pick('EP.01 | 제목\n오른쪽 | 서아\n@: 비').head.right,'서아');
 // 없음·모두 왼쪽은 빈 값(모두 왼쪽)으로 저장한다.
 assert.equal(pick('EP.01 | 제목\n오른쪽: 없음\n@: 비').head.right,'');
 assert.equal(pick('EP.01 | 제목\n오른쪽: 모두 왼쪽\n@: 비').head.right,'');
 // 지시가 없으면 저장값도 없다.
 assert.equal(pick('EP.01 | 제목\n@: 비').head.right,undefined);
 // 본문 중간의 대사·나레이션은 건드리지 않는다.
 const deep=pick('EP.01 | 제목\n@: 시작\n@윤하연: 안녕\n오른쪽: 서아');
 assert.equal(deep.head.right,undefined);assert.match(deep.body,/오른쪽: 서아/);
});
test('에피소드별 오른쪽 인물: 읽기 화면엔 칩을 두지 않고 수정 화면 셀렉트로 바꾼다',()=>{
 const {run}=fixture();
 run(`W().episodes=[{id:'e1',no:'01',title:'처음 뵙겠습니다',body:'@: 비가 내렸다.\\n@윤하연: 안녕하세요.\\n@강현우: 네.'}];ui.view={t:'ep',id:'e1'};ui.epStyle='chat';`);
 const right=()=>run('epById(W(),"e1").rightSpeaker');
 assert.equal(right(),undefined);
 // 읽기 화면: 기본은 첫 화자가 오른쪽이고, 화자 선택 바·버튼은 두지 않는다.
 let html=run('epView(W(),epById(W(),"e1"))');
 assert.match(html,/ep-chat-right/);
 assert.doesNotMatch(html,/ep-speakers|ep-chip|epSetRight/);
 // 수정 화면: 오른쪽 말풍선 셀렉트에서 인물을 고른다.
 run(`epEdit('e1')`);
 let ed=run('epEditor(W())');
 assert.match(ed,/id=ep_right onchange="epSetRight\(this\.value\)"/);
 assert.match(ed,/<option value="윤하연" selected>윤하연<\/option>/);
 assert.match(ed,/<option value="강현우">강현우<\/option>/);
 assert.match(ed,/<option value="">모두 왼쪽<\/option>/);
 run(`epSetRight('강현우')`);
 assert.equal(run('ui.epDraft.right'),'강현우');
 assert.match(run('epEditor(W())'),/<option value="강현우" selected>/);
 run('epCommit()');
 assert.equal(right(),'강현우');
 html=run('epView(W(),epById(W(),"e1"))');
 assert.match(html,/ep-chat-right/);
 assert.doesNotMatch(html,/ep-speakers|ep-chip|epSetRight/);
 // 모두 왼쪽은 빈 값으로 저장한다.
 run(`epEdit('e1')`);
 run(`epSetRight('')`);
 assert.match(run('epEditor(W())'),/<option value="" selected>모두 왼쪽<\/option>/);
 run('epCommit()');
 assert.equal(right(),'');
 assert.doesNotMatch(run('epView(W(),epById(W(),"e1"))'),/ep-chat-right/);
});
test('말풍선 보기: 오른쪽 파란 말풍선·왼쪽 회색·연속 대사는 아바타 이름 반복 없음',()=>{
 const {run}=fixture();
 const raw='@: 비가 내렸다.\n@윤하연: 안녕하세요.\n@윤하연: 반가워요.\n@강현우: 네.\n---\n*그날 밤은 길었다.*';
 const html=run(`epRender(${JSON.stringify(raw)},null,{style:'chat',right:'윤하연'})`);
 assert.match(html,/class="ep-chat-row ep-chat-right ep-chat-lead"/);
 assert.match(html,/class="ep-chat-row ep-chat-right ep-chat-cont"/);
 assert.match(html,/class="ep-chat-row ep-chat-left ep-chat-lead"/);
 assert.match(html,/ep-chat-bubble dir=auto>안녕하세요\./);
 assert.match(html,/ep-chat-hr role=separator/);
 assert.equal((html.match(/ep-chat-name/g)||[]).length,2);
 assert.equal((html.match(/ep-chat-av-off/g)||[]).length,1);
 assert.equal((html.match(/ep-chat-narr/g)||[]).length,2);
 // 나레이션은 회색 기울임체 글만 남기고 ≡ 아이콘은 붙이지 않는다.
 assert.doesNotMatch(html,/<div class=ep-chat-narr><svg|ep-chat-narr>\s*<svg/);
 assert.match(html,/<div class=ep-chat-narr>그날 밤은 길었다\.<\/div>/);
 assert.doesNotMatch(html,/ep-dial|ep-who/);
 // 오른쪽을 비우면 모두 왼쪽으로 나온다.
 assert.doesNotMatch(run(`epRender(${JSON.stringify(raw)},null,{style:'chat',right:''})`),/ep-chat-right/);
});
test('말풍선 아바타: 등록 계정은 프로필 사진·이모지, 없는 인물은 첫 글자 배지',()=>{
 const {run}=fixture();
 run(`W().accounts=[{id:'yoon',nick:'윤하연',emoji:'🌷'},{id:'kang',nick:'강현우'}];IMG['p1']='data:image/png;base64,AA';W().accounts[1].pic='p1'`);
 assert.match(run(`epChatAvatar(W(),'윤하연')`),/ep-chat-av-emoji">🌷/);
 assert.match(run(`epChatAvatar(W(),'kang')`),/<span class=ep-chat-av><span class=av/);
 assert.match(run(`epChatAvatar(W(),'yoon')`),/ep-chat-av-emoji/);
 const stranger=run(`epChatAvatar(W(),'박서준')`);
 assert.match(stranger,/class=ep-chat-av style="background:#[0-9a-f]{6}">박</);
 assert.match(stranger,/<\/span>$/);
});
test('줄글로 전환: 기본은 말풍선, opts가 없으면 기존 줄글 그대로',()=>{
 const {run}=fixture();
 const raw='@: 비가 내렸다.\n@윤하연: 안녕하세요.';
 assert.equal(run('ui.epStyle'),'chat');
 run(`epSetStyle('prose')`);assert.equal(run('ui.epStyle'),'prose');
 const prose=run(`epRender(${JSON.stringify(raw)},null,{style:'prose'})`);
 assert.match(prose,/class="ep-p ep-dial"/);
 assert.equal(prose,run(`epRender(${JSON.stringify(raw)},null)`));
 run(`epSetStyle('chat')`);assert.equal(run('ui.epStyle'),'chat');
 assert.match(run(`epRender(${JSON.stringify(raw)},null,{style:'chat'})`),/ep-chat/);
 // 읽기 화면 상단에 전환 버튼이 있다.
 run(`W().episodes=[{id:'e1',no:'01',title:'처음',body:${JSON.stringify(raw)}}];ui.view={t:'ep',id:'e1'}`);
 const view=run('epView(W(),epById(W(),"e1"))');
 assert.match(view,/class=ep-style role=group/);
 assert.match(view,/onclick="epSetStyle\('prose'\)">줄글/);
 assert.match(view,/onclick="epSetStyle\('chat'\)">말풍선/);
 run(`ui.epStyle='prose'`);
 const proseView=run('epView(W(),epById(W(),"e1"))');
 assert.match(proseView,/class="ep-body"/);assert.doesNotMatch(proseView,/ep-chat-row/);
 assert.doesNotMatch(proseView,/ep-speakers/);
});
test('저장: 본문의 오른쪽 지시가 에피소드에 저장되고 편집 화면에도 이어진다',()=>{
 const {run}=fixture();
 run(`ui.epDraft={world:'w',id:null,no:'02',title:'',date:'',place:'',body:'EP.02 | 새 화\\n2027년 11월 21일 · 부산\\n**오른쪽** 윤하연\\n\\n@: 비가 내렸다.\\n@윤하연: 안녕하세요.'};ui.view=null;`);
 run('epCommit()');
 const ep=JSON.parse(run('JSON.stringify(W().episodes[0])'));
 assert.equal(ep.no,'02');assert.equal(ep.title,'새 화');assert.equal(ep.rightSpeaker,'윤하연');
 // 원문(복사용 본문)은 그대로 두고 읽는 화면에서만 숨긴다.
 assert.doesNotMatch(run('epRender(epById(W(),W().episodes[0].id).body,null,{style:"chat",right:"윤하연"})'),/오른쪽/);
 assert.match(run('epView(W(),W().episodes[0])'),/ep-chat-right/);
 run(`epEdit('${ep.id}')`);
 assert.equal(run('ui.epDraft.right'),'윤하연');
 // 본문에서 지시를 지우고 저장하면 전에 고른 값이 그대로 남는다.
 run(`ui.epDraft.body='EP.02 | 새 화\\n@: 비가 내렸다.';epCommit()`);
 assert.equal(run('epById(W(),"'+ep.id+'").rightSpeaker'),'윤하연');
});
test('장면마다 오른쪽 지시로 시점이 바뀐다: 구간별 좌우 전환·지시 줄은 어느 보기에서도 숨김',()=>{
 const {run}=fixture();
 const raw=[
  'EP.03 | 우리의 집',
  '2028년 1월 20일 · 서울',
  '오른쪽: 정채원',
  '---',
  '@: 정채원의 방. 창밖으로 눈이 내렸다.',
  '@정채원: 나 먼저 갈게.',
  '@백시윤: 응, 조심해.',
  '---',
  '2028년 1월 24일 · 김도하의 집',
  '오른쪽: 백시윤',
  '---',
  '@: 거실은 조용했다.',
  '@정채원: 왔어?',
  '@백시윤: 왔어.',
  '---',
  '오른쪽: 없음',
  '@: 그리고 아무도 말하지 않았다.',
  '@백시윤: 잘 가.'
 ].join('\n');
 const html=run(`epRender(${JSON.stringify(raw)},null,{style:'chat',right:'정채원'})`);
 // 지시 줄은 화면에 남지 않는다.
 assert.doesNotMatch(html,/오른쪽:|시점:|주인공:/);
 const sideOf=label=>{
  const i=html.indexOf('>'+label+'<');
  const start=html.lastIndexOf('<div class="ep-chat-row',i);
  return /ep-chat-right/.test(html.slice(start,html.indexOf('>',start)))?'right':'left';
 };
 // 1장면: 머리의 오른쪽 지시(정채원)를 따른다.
 assert.equal(sideOf('나 먼저 갈게.'),'right');
 assert.equal(sideOf('응, 조심해.'),'left');
 // 2장면: 중간의 `오른쪽: 백시윤`이 나온 지점부터 시점이 바뀐다.
 assert.equal(sideOf('왔어?'),'left');
 assert.equal(sideOf('왔어.'),'right');
 // 3장면: `오른쪽: 없음` 아래는 모두 왼쪽.
 assert.equal(sideOf('잘 가.'),'left');
 assert.equal((html.match(/ep-chat-right/g)||[]).length,2);
 // 줄글 보기에서도 지시 줄은 본문에 보이지 않는다.
 const prose=run(`epRender(${JSON.stringify(raw)},null,{style:'prose'})`);
 assert.doesNotMatch(prose,/오른쪽:|시점:|주인공:/);
 assert.match(prose,/나 먼저 갈게\./);
 // 목록·미리보기 발췌에도 지시 줄을 넣지 않는다.
 const ex=run(`epExcerpt(${JSON.stringify(raw)})`);
 assert.doesNotMatch(ex,/오른쪽:|시점:|주인공:/);
 assert.match(ex,/나 먼저 갈게\./);
});
test('장면별 지시 인물도 수정 화면 선택지에 들어간다',()=>{
 const {run}=fixture();
 const body=['EP.07 | 셋','오른쪽: 정채원','@: 시작','---','오른쪽: 백시윤','@정채원: 왔어?','@백시윤: 왔어.'].join('\n');
 run(`ui.epDraft={world:'w',id:null,no:'07',title:'셋',date:'',place:'',body:${JSON.stringify(body)},right:'정채원'};`);
 const ed=run('epEditor(W())');
 assert.match(ed,/<option value="정채원" selected>정채원<\/option>/);
 assert.match(ed,/<option value="백시윤">백시윤<\/option>/);
 assert.deepEqual(JSON.parse(run(`JSON.stringify(epRightNames(${JSON.stringify(body)}))`)),['정채원','백시윤']);
});
test('저장값이 없어도 본문의 오른쪽 지시를 따라 말풍선과 수정 화면 셀렉트가 정해진다',()=>{
 const {run}=fixture();
 run(`W().episodes=[{id:'e2',no:'05',title:'없음',body:'EP.05 | 제목\\n오른쪽: 없음\\n@윤하연: 안녕\\n@강현우: 네.'},{id:'e3',no:'06',title:'지시',body:'EP.06 | 제목\\n오른쪽: 강현우\\n@윤하연: 안녕\\n@강현우: 네.'}];ui.view={t:'ep',id:'e2'}`);
 const none=run('epView(W(),epById(W(),"e2"))');
 assert.doesNotMatch(none,/ep-chat-right/);
 assert.doesNotMatch(none,/ep-speakers|ep-chip/);
 run(`epEdit('e2')`);
 assert.match(run('epEditor(W())'),/<option value="" selected>모두 왼쪽<\/option>/);
 run('epClose()');
 run(`ui.view={t:'ep',id:'e3'}`);
 assert.match(run('epView(W(),epById(W(),"e3"))'),/ep-chat-right/);
 assert.doesNotMatch(run('epView(W(),epById(W(),"e3"))'),/ep-speakers|ep-chip/);
 run(`epEdit('e3')`);
 assert.match(run('epEditor(W())'),/<option value="강현우" selected>/);
 // 수정 화면에서 고른 값이 있으면 본문 지시보다 그 값이 우선한다.
 run(`epSetRight('')`);
 assert.match(run('epEditor(W())'),/<option value="" selected>모두 왼쪽<\/option>/);
 run('epCommit()');
 assert.equal(run('epById(W(),"e3").rightSpeaker'),'');
 assert.doesNotMatch(run('epView(W(),epById(W(),"e3"))'),/ep-chat-right/);
});
test('말풍선 보기 나레이션은 기울임 없이 본문색 15px로 읽힌다',()=>{
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
 const rule=html.match(/\.ep-chat-narr\{[^}]*\}/)[0];
 assert.match(rule,/color:var\(--fg\)/);
 assert.match(rule,/font-style:normal/);
 assert.doesNotMatch(rule,/italic/);
 assert.match(rule,/font-size:15px/);
 assert.match(rule,/line-height:1\.75/);
});
/* ---------- 대괄호 없는 한 줄 태그 · 영문 플랫폼명 · 중간 날짜·시간 ---------- */
function tagFixture(){
 const {run,context}=fixture();
 run(`
 W().accounts=[{id:'ha_yxxn',nick:'하연',emoji:'🌙',bio:'',type:'일반 팬',verified:false,club:'',followers:0,following:0}];
 W().hashes=[];W().uploads=[];W().channels=[{id:'ch0',name:'브루인스 TV',handle:'@bruins',subs:1}];
 W().posts.push(
  {id:'st1',platform:'igs',author:'ha_yxxn',body:'요즘 아침 루틴: 창문 열고 커피 내리기',imgs:[],comments:[],time:postNow(W())-3*36e5,seq:701},
  {id:'st2',platform:'igs',author:'ha_yxxn',body:'아빠보다 잘함',imgs:[],comments:[],time:postNow(W())-2*36e5,seq:702},
  {id:'st3',platform:'igs',author:'seoa.daily',body:'요즘 아침',imgs:[],comments:[],time:postNow(W())-36e5,seq:703},
  {id:'g1',platform:'ig',author:'ha_yxxn',body:'2029-01-23 아침 산책',imgs:[],comments:[],likes:0,views:0,time:postNow(W())-4*36e5,seq:704},
  {id:'apology',platform:'cm',author:'아렌팬',title:'강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ',body:'진짜 웃기다',views:3,comments:[],club:'아렌 브루인스',time:postNow(W())-5*36e5,seq:705},
  {id:'eta1',platform:'eta',author:'익명',board:'자유게시판',title:'도서관 자리',body:'오늘 사람 많음',likes:0,scrap:0,comments:[],time:postNow(W())-6*36e5,seq:706},
  {id:'vid1',platform:'yt',ch:'ch0',chn:'브루인스 TV',title:'홈 개막전 하이라이트',len:'9:58',views:1,imgs:[],comments:[],body:'',time:postNow(W())-7*36e5,seq:707}
 );`);
 return {run,context};
}
test('한 줄 태그: 플랫폼 | 내용에서 내용 전체를 검색어로, 나레이션·대사 줄은 건드리지 않음',()=>{
 const {run}=tagFixture();
 const scan=JSON.parse(run(`JSON.stringify([
  epTagScan('Instagram Story | ha_yxxn | 2029-01-23 09:18 | 요즘 아침','igs',(all,inner)=>'<'+inner+'>'),
  epTagScan('커뮤니티 | [아렌] 강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ','cm',(all,inner)=>'<'+inner+'>'),
  epTagScan('  에타 | 3f9a2c  ','eta',(all,inner)=>'<'+inner+'>'),
  epTagScan('유튜브: 홈 개막전','yt',(all,inner)=>'<'+inner+'>'),
  epTagScan('youtube | 홈 개막전','yt',(all,inner)=>'<'+inner+'>'),
  epTagScan('@: 오늘 커뮤니티 | 아렌 이야기','cm',(all,inner)=>'<'+inner+'>'),
  epTagScan('@차도윤: 오늘 경기는','cm',(all,inner)=>'<'+inner+'>'),
  epTagScan('커뮤니티 | ','cm',(all,inner)=>'<'+inner+'>')
 ])`));
 assert.deepEqual(scan,[
  '<ha_yxxn | 2029-01-23 09:18 | 요즘 아침>',
  '<[아렌] 강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ>',
  '<3f9a2c>',
  '<홈 개막전>',
  '<홈 개막전>',
  '@: 오늘 커뮤니티 | 아렌 이야기',
  '@차도윤: 오늘 경기는',
  '커뮤니티 | '
 ]);
});
test('EP.07 본문의 대괄호 없는 태그 줄이 카드 토큰으로 바뀐다',()=>{
 const {run}=tagFixture();
 const body=['@: 하연이의 하루',
  'Instagram Story | ha_yxxn | 2029-01-23 09:18 | 요즘 아침',
  '커뮤니티 | [아렌] 강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ',
  'Instagram Story | ha_yxxn | 2029-01-23 13:14 | 아빠보다 잘함',
  '에타 | eta1',
  '유튜브 | 홈 개막전 하이라이트',
  'Instagram Story | ha_yxxn | 2029-01-23 19:02 | 없는 이야기'].join('\n');
 const out=run(`resolveEpTags(W(),${JSON.stringify(body)})`);
 assert.deepEqual(out.split('\n'),[
  '@: 하연이의 하루','{{igs:st1}}','{{cm:apology}}','{{igs:st2}}','{{eta:eta1}}','{{yt:vid1}}',
  'Instagram Story | ha_yxxn | 2029-01-23 19:02 | 없는 이야기'
 ]);
 // 같은 본문을 다시 돌려도 토큰은 그대로다(중복 치환 없음).
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify(out)})`),out);
});
test('중간 날짜·시간 파트는 빼고 본문으로 찾고, 안 되면 작성자 글의 단어로 폴백',()=>{
 const {run}=tagFixture();
 const hit=q=>run(`epLinkPost(W(),'igs',${JSON.stringify(q)},[])?.id`);
 assert.equal(hit('ha_yxxn | 2029-01-23 09:18 | 요즘 아침'),'st1');
 assert.equal(hit('ha_yxxn | 2029.01.23 | 커피 내리기'),'st1');
 assert.equal(hit('ha_yxxn | 13:14 | 아빠보다'),'st2');
 // 다른 사람의 같은 문구(st3)는 작성자 조건 때문에 고르지 않는다.
 assert.equal(hit('ha_yxxn | 2029-01-23 09:18 | 요즘 아침'),'st1');
 assert.equal(hit('ha_yxxn | 2029-01-23 19:02 | 없는 이야기'),undefined);
 assert.equal(run(`epLinkPost(W(),'ig','ha_yxxn | 2029-01-23 09:18 | 아침 산책',[])?.id`),'g1');
 assert.equal(run(`JSON.stringify(epWhenPart('09:18'))`),'true');
 assert.equal(run(`JSON.stringify(epWhenPart('2029년 1월 23일 09:18'))`),'true');
 assert.equal(run(`JSON.stringify([epWhenPart('요즘 아침'),epWhenPart('2029-01-23 아침'),epWhenPart('')])`),'[false,false,false]');
});
test('이야기 직접 저장(epCommit)에서도 한 줄 태그가 연결된다',()=>{
 const {run}=tagFixture();
 const body=['@: 아침','Instagram Story | ha_yxxn | 2029-01-23 09:18 | 요즘 아침','커뮤니티 | [아렌] 강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ','[에타: 도서관 자리]'].join('\n');
 run(`ui.epDraft={world:'w',id:null,no:'07',title:'별거 아닌 하루',date:'',place:'',body:${JSON.stringify('EP.07 | 별거 아닌 하루\n'+body)},media:{}}`);
 run('epCommit()');
 const saved=run(`epList(W()).find(e=>e.no==='07').body`);
 assert.match(saved,/\{\{igs:st1\}\}/);
 assert.match(saved,/\{\{cm:apology\}\}/);
 assert.match(saved,/\{\{eta:eta1\}\}/);   // 대괄호 태그도 같은 저장 경로에서 연결된다.
 assert.doesNotMatch(saved,/Instagram Story \|/);
});
test('관리 탭 일괄 등록(reg)에서도 한 줄 태그가 연결된다',()=>{
 const {run}=tagFixture();
 const text=['EP.08 | 한 줄 태그','2029-01-24 · 서울','','@: 하루가 시작됐다.',
  'Instagram Story | ha_yxxn | 2029-01-23 13:14 | 아빠보다 잘함',
  '에타 | eta1','유튜브 | 홈 개막전 하이라이트'].join('\n');
 const res=JSON.parse(run(`JSON.stringify(reg(W(),[${JSON.stringify(text)}],postNow(W()),'테스트'))`));
 assert.equal(res.ids.length,1);
 const body=run(`epList(W()).find(e=>e.no==='08').body`);
 assert.match(body,/\{\{igs:st2\}\}/);
 assert.match(body,/\{\{eta:eta1\}\}/);
 assert.match(body,/\{\{yt:vid1\}\}/);
 assert.match(body,/@: 하루가 시작됐다\./);
});
test('이미 저장된 화의 한 줄 태그도 읽기 화면에서는 카드로 보이고 저장 본문은 그대로',()=>{
 const {run}=tagFixture();
 const body=['EP.07 | 별거 아닌 하루','2029-01-23 · 서울','','@: 하연이의 하루',
  'Instagram Story | ha_yxxn | 2029-01-23 09:18 | 요즘 아침',
  '커뮤니티 | [아렌] 강현우 사과 깎은 거 봐ㅋㅋㅋㅋㅋㅋ'].join('\n');
 run(`W().episodes=[{id:'e7',no:'07',title:'별거 아닌 하루',body:${JSON.stringify(body)},createdAt:1,updatedAt:1}];ui.view={t:'ep',id:'e7'};ui.epStyle='prose';`);
 const html=run(`epView(W(),epById(W(),'e7'))`);
 assert.match(html,/ep-card/);
 assert.match(html,/인스타 스토리 · @ha_yxxn/);
 assert.match(html,/강현우 사과 깎은 거/);
 assert.doesNotMatch(html,/Instagram Story \|/);
 assert.doesNotMatch(html,/커뮤니티 \| /);
 assert.equal(run(`epById(W(),'e7').body`),body);
});
