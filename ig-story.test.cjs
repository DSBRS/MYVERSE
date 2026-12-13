const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 스토리 여섯 개: a1 두 개(가장 오래된 것부터 s1,s2), a2 두 개(s3,s4), a3 한 개(s5), 인스타 게시물 하나.
const POSTS=[
 {id:'s1',platform:'igs',author:'a1',body:'가 첫 스토리',time:100,imgs:[],comments:[]},
 {id:'s2',platform:'igs',author:'a1',body:'가 두 번째',time:200,imgs:[],comments:[]},
 {id:'s3',platform:'igs',author:'a2',body:'나 첫 스토리',time:300,imgs:[],comments:[]},
 {id:'s4',platform:'igs',author:'a2',body:'나 두 번째',time:400,imgs:[],comments:[]},
 {id:'s5',platform:'igs',author:'a3',body:'다 스토리',time:500,imgs:[],comments:[]},
 {id:'s6',platform:'ig',author:'a1',body:'피드 게시물',time:600,imgs:[],comments:[]}
];
function fixture({seen='{}',accounts=true}={}){
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`saved=[];rendered=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:${accounts?"[{id:'a1',nick:'가',emoji:'⚾',followers:10},{id:'a2',nick:'나',emoji:'🌷',followers:20},{id:'a3',nick:'다',emoji:'🎬',followers:30}]":'[]'},clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:${seen}}]};
mv={writeState:async s=>{saved.push(s)}};
render=()=>{rendered.push(1)};ui.tab='ig';ui.view=null;ui.story=null;`);
 return {run};
}
const order=run=>run(`JSON.stringify(igStoryAuthors(W(),vis(W(),'igs')))`);
// 스토리 오버레이의 탭: 좌표가 있는 포인터 클릭만 위치로 나뉜다.
function tap(run,{clientX,detail,left=0,width=300}={}){
 const ev={};if(clientX!==undefined)ev.clientX=clientX;if(detail!==undefined)ev.detail=detail;
 return run(`igStoryTap(${JSON.stringify(ev)},{getBoundingClientRect:()=>({left:${left},width:${width}})})`);
}
test('안 읽은 스토리가 있는 계정이 앞, 다 읽은 계정은 뒤(묶음 안 순서는 유지)',()=>{
 const {run}=fixture({seen:`{s5:1}`});
 // 스토리 바 원래 순서는 최신 계정부터(a3,a2,a1). a3만 다 읽었으니 뒤로 간다.
 assert.equal(order(run),'["a2","a1","a3"]');
 const {run:allRead}=fixture({seen:`{s1:1,s2:1,s3:1,s4:1,s5:1}`});
 assert.equal(order(allRead),'["a3","a2","a1"]');
 const {run:noneRead}=fixture();
 assert.equal(order(noneRead),'["a3","a2","a1"]');
});
test('다 읽은 계정은 회색 링, 안 읽은 계정은 무지개 링',()=>{
 const {run}=fixture({seen:`{s5:1}`});
 const box=run('igView(W())');
 assert.match(box,/igOpenStory\('a3'\)"><span class="ring seen">/);
 assert.match(box,/igOpenStory\('a2'\)"><span class="ring">/);
 assert.match(box,/igOpenStory\('a1'\)"><span class="ring">/);
});
test('한 계정의 스토리 중 하나라도 안 읽었으면 안 읽음으로 남는다',()=>{
 const {run}=fixture({seen:`{s1:1}`});
 assert.equal(run('igAccSeen(W(),"a1")'),false);
 assert.match(run('igView(W())'),/igOpenStory\('a1'\)"><span class="ring">/);
 assert.equal(order(run),'["a3","a2","a1"]'); // 셋 다 안 읽음이므로 원래 순서 그대로
});
test('안 읽은 게 있는 계정을 누르면 첫 번째 안 읽은 스토리부터 열린다',()=>{
 const {run}=fixture({seen:`{s1:1}`});
 run(`igOpenStory('a1')`);
 assert.equal(run('ui.story.a'),'a1');
 assert.equal(run('ui.story.i'),1); // s1은 이미 읽었으니 s2
 assert.equal(run('W().seen.s2'),1);
 assert.equal(run('rendered.length'),1);
});
test('다 읽은 계정을 다시 누르면 처음(0)부터 열린다',()=>{
 const {run}=fixture({seen:`{s3:1,s4:1}`});
 run(`igOpenStory('a2')`);
 assert.equal(run('ui.story.i'),0);
 assert.equal(run('JSON.stringify(W().seen)'),'{"s3":1,"s4":1}');
 assert.equal(run('saved.length'),0); // 새로 읽은 게 없으니 저장하지 않는다
 assert.equal(run('rendered.length'),1);
});
test('스토리를 열면 읽음이 세계관에 저장된다(저장되는 상태에 그대로 들어감)',()=>{
 const {run}=fixture();
 run(`igOpenStory('a3')`);
 assert.equal(run('W().seen.s5'),1);
 assert.equal(run('saved.length'),1);
 assert.equal(run('saved[0].worlds[0].seen.s5'),1);
 // 같은 스토리를 다시 열어도 새 읽음이 아니므로 다시 저장하지 않는다
 run(`igOpenStory('a3')`);
 assert.equal(run('saved.length'),1);
});
test('다음 스토리로 넘어가면 그 스토리도 읽음이 되고, 끝나면 닫힌다',()=>{
 const {run}=fixture();
 run(`igOpenStory('a1')`);
 assert.equal(run('ui.story.i'),0);
 run('igNextStory()');
 assert.equal(run('ui.story.i'),1);
 assert.equal(run('W().seen.s2'),1);
 assert.equal(run('saved.length'),2);
 assert.equal(run('igAccSeen(W(),"a1")'),true);
 run('igNextStory()');
 assert.equal(run('ui.story'),null);
 assert.equal(run('saved.length'),2);
});
test('스토리 왼쪽을 탭하면 이전 스토리로, 오른쪽을 탭하면 다음 스토리로 간다',()=>{
 const {run}=fixture();
 run(`igOpenStory('a1')`);
 assert.equal(run('ui.story.i'),0);
 tap(run,{clientX:290,detail:1}); // 오른쪽
 assert.equal(run('ui.story.i'),1);
 assert.match(run('storyOv(W())'),/가 두 번째/);
 tap(run,{clientX:30,detail:1}); // 왼쪽 35% 안
 assert.equal(run('ui.story.i'),0);
 assert.match(run('storyOv(W())'),/가 첫 스토리/);
});
test('첫 번째 스토리에서 왼쪽을 탭해도 닫히지 않고 그 스토리에 머문다',()=>{
 const {run}=fixture();
 run(`igOpenStory('a1')`);
 tap(run,{clientX:20,detail:1});
 assert.equal(run('ui.story.a'),'a1');
 assert.equal(run('ui.story.i'),0);
 assert.equal(run('igAccSeen(W(),"a1")'),false); // s2는 아직 안 읽음
 tap(run,{clientX:20,detail:1});
 assert.equal(run('ui.story.i'),0);
});
test('왼쪽 경계 35%는 다음 스토리 쪽이고, 그보다 왼쪽만 이전이다',()=>{
 const {run}=fixture();
 run('ui.story={a:"a1",i:1}');
 tap(run,{clientX:104,detail:1}); // 300*0.35=105보다 왼쪽
 assert.equal(run('ui.story.i'),0);
 run('ui.story={a:"a1",i:0}');
 tap(run,{clientX:105,detail:1}); // 경계는 다음
 assert.equal(run('ui.story.i'),1);
});
test('이전 스토리로 돌아가도 읽음은 그대로이고, 끝에서 왼쪽을 탭하면 그 자리에 머문다',()=>{
 const {run}=fixture();
 run(`igOpenStory('a3')`);
 assert.equal(run('saved.length'),1); // s5 읽음
 tap(run,{clientX:10,detail:1});
 assert.equal(run('ui.story.a'),'a3'); // 한 개뿐인 계정도 닫히지 않는다
 assert.equal(run('ui.story.i'),0);
 assert.equal(run('saved.length'),1);
});
test('좌표가 없는 키보드 조작·단순 클릭(detail 0)은 다음 스토리로 간다',()=>{
 const {run}=fixture();
 run(`igOpenStory('a1')`);
 tap(run,{clientX:0,detail:0}); // .click()이나 Enter: clientX 0, detail 0
 assert.equal(run('ui.story.i'),1);
 tap(run,{}); // 좌표 자체가 없는 호출
 assert.equal(run('ui.story'),null); // 마지막 스토리였으니 닫힌다
});
test('스토리 화면은 오버레이 탭으로 이전/다음을 가르고, 닫기·하단 버튼은 이동을 막는다',()=>{
 const {run}=fixture();
 run('ui.story={a:"a1",i:0}');
 const box=run('storyOv(W())');
 assert.match(box,/<div class=ov onclick="igStoryTap\(event,this\)">/);
 assert.match(box,/onclick="event\.stopPropagation\(\);ui\.story=null;render\(\)"/); // 닫기
 assert.match(box,/<div style="padding:10px 16px 18px;text-align:center" onclick="event\.stopPropagation\(\)">/); // 좋아요·사진·수정 영역
});
test('화면을 다시 그리는 것만으로는 저장하지 않는다(무한 저장 루프 방지)',()=>{
 const {run}=fixture();
 run('ui.story={a:"a1",i:0}');
 run('igView(W());igView(W())');
 run('storyOv(W());storyOv(W())');
 assert.equal(run('saved.length'),0);
 assert.equal(run('JSON.stringify(W().seen)'),'{}');
});
test('스토리 화면은 예전 스토리부터 보여 주고, 넘기기는 같은 순서를 따른다',()=>{
 const {run}=fixture();
 run('ui.story={a:"a1",i:0}');
 assert.match(run('storyOv(W())'),/가 첫 스토리/);
 run('igNextStory()');
 assert.match(run('storyOv(W())'),/가 두 번째/);
});
test('이야기 카드(epGoIgs)로 열면 그 스토리만 읽음이 되고, 다 읽으면 뒤로 정렬된다',()=>{
 const {run}=fixture({seen:`{s5:1}`});
 run(`epGoIgs('s2')`);
 assert.equal(run('ui.story.a'),'a1');
 assert.equal(run('ui.story.i'),1);
 assert.equal(run('W().seen.s2'),1);
 assert.equal(run('saved.length'),1);
 assert.equal(run('saved[0].worlds[0].seen.s2'),1);
 assert.equal(run('igAccSeen(W(),"a1")'),false); // s1이 아직 안 읽음
 run(`epGoIgs('s1')`);
 assert.equal(run('igAccSeen(W(),"a1")'),true);
 assert.match(run('igView(W())'),/igOpenStory\('a1'\)"><span class="ring seen">/);
 // a2는 아직 안 읽음이라 맨 앞, 다 읽은 a3·a1은 원래 순서대로 뒤에
 assert.equal(order(run),'["a2","a3","a1"]');
});
test('seen이 없는 예전 세계관도 그대로 열리고, 읽을 때만 seen이 생긴다',()=>{
 const {run}=fixture({seen:'undefined'});
 run('igView(W())');
 assert.equal(run('W().seen'),undefined);
 assert.equal(run('igAccSeen(W(),"a1")'),false);
 run(`igOpenStory('a1')`);
 assert.equal(run('W().seen.s1'),1);
 assert.equal(run('igFirstUnread(W(),"a1")'),1);
});
test('읽음 기록은 동기화 문서에 들어갔다가 그대로 복원된다',async()=>{
 const {encode,decode,fragments,join}=await import('file://'+path.join(__dirname,'codec.mjs'));
 const state={cur:'w',worlds:[{id:'w',name:'세계관',clubs:[],accounts:[],posts:[],uploads:[],hashes:[],liked:{},channels:[],subs:[],episodes:[],seen:{s1:1,s2:1}}]};
 const decoded=decode(join(fragments(encode(state,new Map()))));
 assert.deepEqual(decoded.state.worlds[0].seen,{s1:1,s2:1});
});
test('회색 링은 라이트·다크 모드 모두에서 정의된다',()=>{
 assert.match(html,/\.ring\.seen\{background:linear-gradient\(45deg,#d6d6d6,#bfbfbf\)\}/);
 assert.match(html,/prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\) \.ring\.seen\{background:linear-gradient\(45deg,#4a4a4a,#353535\)\}\}/);
 assert.match(html,/:root\[data-theme=dark\] \.ring\.seen\{background:linear-gradient\(45deg,#4a4a4a,#353535\)\}/);
});
test('스토리 화면 아래에는 하트 버튼만 있고 좋아요 숫자는 보이지 않는다',()=>{
 const {run}=fixture();
 run('ui.story={a:"a1",i:0}');
 const box=run('storyOv(W())');
 assert.match(box,/tgl\('s1'\)/); // 좋아요 토글은 그대로
 assert.doesNotMatch(box,/ui\.lkl/); // 숫자를 여는 클릭 영역은 없다
});
