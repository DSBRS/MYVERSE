const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,Date,setTimeout:()=>0,clearTimeout:()=>{},ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};save=async()=>{};render=()=>{};ui.tab='story';ui.epStyle='chat';`);
 return {run,localStorage};
}
test('이야기 본문 슬롯 파싱: 이미지·사진·영상·동영상·비디오, 번호·설명·영상 표시',()=>{
 const {run}=fixture();
 const body='EP.01 | 제목\n2027년 12월 13일 · 서울\n\n@: 아침이었다.\n[이미지 1: 부엌 창가]\n@윤하연: 안녕.\n[사진 2: 식탁]\n[영상 3: 문 열리는 장면]\n[동영상 4: 비 내리는 거리]\n[비디오 5: 마지막 장면]\n[공지: 오늘 경기]\n[영상: 번호 없는 마커]';
 const slots=JSON.parse(run(`JSON.stringify(epSlots(${JSON.stringify(body)}))`));
 assert.deepEqual(slots.map(s=>[s.n,s.cap,s.video]),[
  [1,'부엌 창가',false],[2,'식탁',false],[3,'문 열리는 장면',true],[4,'비 내리는 거리',true],[5,'마지막 장면',true]
 ]);
 assert.equal(slots[0].line,4,JSON.stringify(slots[0]));
 // 같은 번호는 한 슬롯으로 친다(설명은 처음 채운 것).
 const uniq=JSON.parse(run(`JSON.stringify(epUniqueSlots(${JSON.stringify('[이미지 1: 하나]\n[사진 1: 둘]\n[사진 3: 셋]')}))`));
 assert.deepEqual(uniq.map(s=>[s.n,s.cap]),[[1,'하나'],[3,'셋']]);
 assert.deepEqual(JSON.parse(run(`JSON.stringify(epMediaFromBody(${JSON.stringify(body)}))`)),{
  1:{cap:'부엌 창가',video:false,img:null},2:{cap:'식탁',video:false,img:null},3:{cap:'문 열리는 장면',video:true,img:null},
  4:{cap:'비 내리는 거리',video:true,img:null},5:{cap:'마지막 장면',video:true,img:null}
 });
});
test('관리 탭 일괄 등록: 이야기 슬롯이 ep.media로 저장되고 본문 원문은 그대로',()=>{
 const {run}=fixture();
 const text='EP.01 | 처음 뵙겠습니다\n2027년 12월 13일 · 서울\n\n@: 비가 내렸다.\n[이미지 1: 창밖 풍경]\n[영상 2: 우산 쓰는 장면]\n@윤하연: 안녕.';
 run(`reg(W(),[${JSON.stringify(text)}],postNow(W()),'테스트')`);
 const ep=JSON.parse(run('JSON.stringify(W().episodes[0])'));
 assert.deepEqual(ep.media,{1:{cap:'창밖 풍경',video:false,img:null},2:{cap:'우산 쓰는 장면',video:true,img:null}});
 assert.match(ep.body,/\[이미지 1: 창밖 풍경\]/);
 assert.match(ep.body,/\[영상 2: 우산 쓰는 장면\]/);
 // 예전처럼 media 없는 화도 그대로 읽힌다.
 run(`W().episodes.push({id:'old',no:'02',title:'옛 화',body:'@: 슬롯 없는 본문',updatedAt:1})`);
 assert.equal(run(`epById(W(),'old').media`),undefined);
 assert.match(run(`epView(W(),epById(W(),'old'))`),/슬롯 없는 본문/);
 assert.doesNotMatch(run(`epView(W(),epById(W(),'old'))`),/ep-media/);
});
test('말풍선·줄글: 빈 슬롯은 탭해서 올리는 박스, 사진이 있으면 카드·캡션·교체 버튼',()=>{
 const {run}=fixture();
 run("IMG['i1']='data:image/jpeg;base64,AA'");
 const body='@: 아침이었다.\n[이미지 1: 부엌 창가]\n@윤하연: 안녕.';
 const empty=run(`epRender(${JSON.stringify(body)},null,{style:'chat',right:'윤하연',media:{},mediaHost:'e1'})`);
 assert.match(empty,/class="ep-media ep-media-empty"/);
 assert.match(empty,/ep-media-empty-t>부엌 창가/);
 assert.match(empty,/탭하여 사진 올리기/);
 assert.match(empty,/epMediaPick\('e1',1\)/);
 assert.doesNotMatch(empty,/\[이미지 1/);
 assert.ok(empty.indexOf('아침이었다')<empty.indexOf('ep-media-empty'),empty);
 assert.ok(empty.indexOf('ep-media-empty')<empty.indexOf('안녕'),empty);
 const media="{'1':{cap:'부엌 창가',video:false,img:'i1'}}";
 const filled=run(`epRender(${JSON.stringify(body)},null,{style:'chat',right:'윤하연',media:${media},mediaHost:'e1'})`);
 assert.match(filled,/class="ep-media ep-media-fig"/);
 assert.match(filled,/<img src="data:image\/jpeg;base64,AA"/);
 assert.match(filled,/ep-media-cap>부엌 창가/);
 assert.match(filled,/epMediaPick\('e1',1\)/);
 assert.match(filled,/epMediaClear\('e1',1\)/);
 assert.doesNotMatch(filled,/ep-media-empty/);
 // 줄글 보기에서도 같은 자리에 같은 카드가 온다.
 const prose=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:{},mediaHost:'e1'})`);
 assert.match(prose,/class="ep-media ep-media-empty"/);
 assert.match(prose,/epMediaPick\('e1',1\)/);
 assert.ok(prose.indexOf('아침이었다')<prose.indexOf('ep-media-empty'),prose);
 const proseFilled=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:${media},mediaHost:'e1'})`);
 assert.match(proseFilled,/<figure class="ep-media ep-media-fig"/);
 assert.match(proseFilled,/ep-media-cap>부엌 창가/);
 // 슬롯이 없는 본문은 예전과 똑같이 그린다.
 assert.equal(run(`epRender(${JSON.stringify('@: 시작\n@윤하연: 안녕')},null,{style:'prose'})`),run(`epRender(${JSON.stringify('@: 시작\n@윤하연: 안녕')},null)`));
});
test('영상 슬롯: 재생 아이콘 안내와 영상 배지, 올린 사진은 카드로',()=>{
 const {run}=fixture();
 run("IMG['v1']='data:image/jpeg;base64,BB'");
 const body='[영상 1: 문 열리는 장면]';
 const empty=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:{},mediaHost:'e1'})`);
 assert.match(empty,/탭하여 장면 사진 올리기/);
 assert.match(empty,/ep-media-empty-t>문 열리는 장면/);
 const filled=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:{'1':{cap:'문 열리는 장면',video:true,img:'v1'}},mediaHost:'e1'})`);
 assert.match(filled,/ep-media-tag>영상/);
 assert.match(filled,/ep-media-cap>문 열리는 장면/);
 // 동영상 데이터가 들어 있으면 재생 카드로 그린다(가져온 영상 대비).
 run("IMG['vid']='data:video/mp4;base64,AAAA'");
 const video=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:{'1':{cap:'문 열리는 장면',video:true,img:'vid'}},mediaHost:'e1'})`);
 assert.match(video,/<video class=ep-media-video src="data:video\/mp4;base64,AAAA" controls playsinline/);
 assert.doesNotMatch(video,/<img src="data:video/);
});
test('한 줄에 글과 슬롯이 섞여도 슬롯은 카드로, 글은 말풍선·나레이션 그대로',()=>{
 const {run}=fixture();
 const body='@윤하연: 여기 봐 [사진 1: 경기장]';
 const html=run(`epRender(${JSON.stringify(body)},null,{style:'chat',right:'강현우',media:{},mediaHost:'e1'})`);
 assert.match(html,/ep-chat-bubble dir=auto>여기 봐/);
 assert.match(html,/epMediaPick\('e1',1\)/);
 assert.doesNotMatch(html,/\[사진 1/);
 const prose=run(`epRender(${JSON.stringify(body)},null,{style:'prose',media:{},mediaHost:'e1'})`);
 assert.match(prose,/ep-who>윤하연/);
 assert.match(prose,/ep-say>여기 봐/);
 assert.match(prose,/epMediaPick\('e1',1\)/);
});
test('목록 발췌: 슬롯 마커는 📷·🎬 설명으로 바뀌고 대괄호가 남지 않는다',()=>{
 const {run}=fixture();
 const body='EP.01 | 제목\n2027년 12월 13일 · 서울\n\n@: 아침이었다.\n[이미지 1: 부엌 창가]\n[영상 2: 문 열리는 장면]\n[사진 3: ]\n@윤하연: 안녕.';
 const ex=run(`epExcerpt(${JSON.stringify(body)})`);
 assert.match(ex,/📷 부엌 창가/);
 assert.match(ex,/🎬 문 열리는 장면/);
 assert.doesNotMatch(ex,/\[이미지|\[영상|\[사진/);
 assert.match(ex,/아침이었다/);
 // 설명이 없는 슬롯은 발췌에서 조용히 빠진다.
 assert.equal(run(`epExcerpt(${JSON.stringify('[사진 1: ]\n@: 본문만')})`),'본문만');
});
test('본문을 고쳐도 올린 사진은 남고, 번호·설명 변경과 새 슬롯이 반영된다',()=>{
 const {run}=fixture();
 run("IMG['i1']='data:image/jpeg;base64,AA'");
 run(`W().episodes=[{id:'e1',no:'01',title:'처음',body:${JSON.stringify('@: 시작\n[이미지 1: 창가]\n@윤하연: 안녕')},media:{'1':{cap:'창가',video:false,img:'i1'}},updatedAt:1}]`);
 run(`epEdit('e1')`);
 assert.equal(run('ui.epDraft.media["1"].img'),'i1','수정 화면이 올린 사진을 들고 시작해야 한다');
 run(`ui.epDraft.body=${JSON.stringify('@: 시작\n[사진 1: 창가 사진]\n[이미지 2: 식탁]\n@윤하연: 안녕')};epCommit()`);
 let ep=JSON.parse(run('JSON.stringify(epById(W(),"e1"))'));
 assert.equal(ep.media['1'].img,'i1');
 assert.equal(ep.media['1'].cap,'창가 사진');
 assert.equal(ep.media['1'].video,false);
 assert.equal(ep.media['2'].img,null);
 assert.equal(ep.media['2'].cap,'식탁');
 // 마커를 지워도 사진 id는 ep.media에 남아 다시 적으면 돌아온다.
 run(`epEdit('e1');ui.epDraft.body=${JSON.stringify('@: 시작')};epCommit()`);
 assert.equal(run('epById(W(),"e1").media["1"].img'),'i1');
 run(`epEdit('e1');ui.epDraft.body=${JSON.stringify('@: 시작\n[이미지 1: 창가]')};epCommit()`);
 assert.match(run(`epView(W(),epById(W(),'e1'))`),/<img src="data:image\/jpeg;base64,AA"/);
});
test('읽기 화면에서 빈 슬롯에 사진을 올리면 그 화에 저장되고 바로 보인다',async()=>{
 const {run}=fixture();
 run(`W().episodes=[{id:'e1',no:'01',title:'처음',body:${JSON.stringify('@: 시작\n[이미지 1: 창가]')},updatedAt:1}];ui.view={t:'ep',id:'e1'}`);
 assert.match(run('epView(W(),epById(W(),"e1"))'),/epMediaPick\('e1',1\)/);
 const id=await run(`epMediaAssign('e1',1,'data:image/jpeg;base64,CC')`);
 assert.ok(id);
 assert.equal(run('epById(W(),"e1").media["1"].img'),id);
 assert.match(run('epView(W(),epById(W(),"e1"))'),/data:image\/jpeg;base64,CC/);
 assert.match(run('epView(W(),epById(W(),"e1"))'),/epMediaClear\('e1',1\)/);
 run(`epMediaClear('e1',1)`);
 assert.equal(run('epById(W(),"e1").media["1"].img'),null);
 assert.match(run('epView(W(),epById(W(),"e1"))'),/ep-media-empty/);
});
test('수정 화면: 미디어 슬롯 영역·미리보기에 나오고, 올린 사진은 저장하면 그 화에 남는다',async()=>{
 const {run,localStorage}=fixture();
 run('epNew()');
 run(`ui.epDraft.body=${JSON.stringify('@: 시작\n[이미지 1: 창가]\n[영상 2: 문 열리는 장면]')}`);
 assert.match(run('epEditor(W())'),/id=ep-media/);
 assert.match(run('epEditor(W())'),/미디어 슬롯 <span class=mut>2개/);
 assert.match(run('epEditor(W())'),/epMediaPick\('draft',1\)/);
 assert.match(run('epEditor(W())'),/epMediaPick\('draft',2\)/);
 run('epTogglePreview()');
 assert.match(run('epEditor(W())'),/class="ep-media ep-media-empty"/);
 const id=await run(`epMediaAssign('draft',1,'data:image/jpeg;base64,DD')`);
 assert.equal(run('ui.epDraft.media["1"].img'),id);
 // 임시 저장에도 사진이 남는다.
 assert.match(String(localStorage.getItem('myverse:epdraft:w:new')),new RegExp(id));
 run('epCommit()');
 assert.equal(run('epById(W(),epList(W())[0].id).media["1"].img'),id);
 assert.equal(run('epById(W(),epList(W())[0].id).media["2"].img'),null);
 // 다시 열어도 사진이 그대로다.
 run(`epEdit(epList(W())[0].id)`);
 assert.equal(run('ui.epDraft.media["1"].img'),id);
});
test('도움말: 이야기 본문 미디어 슬롯 안내',()=>{
 const {run}=fixture();
 const help=run('epHelp()');
 assert.match(help,/\[이미지 1: 설명\]/);
 assert.match(help,/\[영상 1: 설명\]/);
 assert.match(help,/미디어 슬롯/);
});
test('슬롯마다 스크롤 키가 겹치지 않아 새로 그려도 위치가 흔들리지 않는다',()=>{
 const {run}=fixture();
 const body='@: 앞\n[이미지 1: 하나]\n@윤하연: 가운데\n[사진 1: 둘]\n@: 뒤';
 const html=run(`epRender(${JSON.stringify(body)},null,{style:'chat',media:{},mediaHost:'e1'})`);
 const keys=[...html.matchAll(/data-scroll-key="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(keys.length,2,html);
 assert.equal(new Set(keys).size,2,keys.join(','));
 // 같은 본문을 다시 그려도 키가 같다.
 const again=run(`epRender(${JSON.stringify(body)},null,{style:'chat',media:{},mediaHost:'e1'})`);
 assert.deepEqual([...again.matchAll(/data-scroll-key="([^"]+)"/g)].map(m=>m[1]),keys);
});
