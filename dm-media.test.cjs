const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,Date,setTimeout:()=>0,clearTimeout:()=>{},ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){},classList:{toggle(){}}}}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};save=async()=>{};render=()=>{};ui.tab='ig';
 W().accounts=[{id:'alice',nick:'앨리스',emoji:'🌷',bio:'',type:'팬',verified:false,club:'',followers:0,following:0},{id:'bob',nick:'밥',emoji:'⚾',bio:'',type:'팬',verified:false,club:'',followers:0,following:0}];`);
 return {run,elements,localStorage};
}
const RAW='@: Instagram DM | @alice, @bob\n**작성일** 2026-12-12 21:30\n\n@alice: 안녕!\n@bob: [사진 1: 경기장]\n사진 봐.\n@alice: [영상 1: 마지막 아웃카운트]';
test('DM 붙여넣기: 메시지별 [이미지 n] 슬롯이 m.media로 저장되고 원문은 남는다',()=>{
 const {run}=fixture();
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(RAW)}))`));
 assert.equal(p.platform,'dm');
 assert.equal(p.msgs.length,3);
 assert.deepEqual(p.msgs[0].media,undefined);
 assert.deepEqual(p.msgs[1].media,{1:{cap:'경기장',video:false,img:null}});
 assert.equal(p.msgs[1].text,'[사진 1: 경기장]\n사진 봐.');
 assert.deepEqual(p.msgs[2].media,{1:{cap:'마지막 아웃카운트',video:true,img:null}});
 // 슬롯이 없는 메시지는 예전 그대로다.
 assert.equal(p.msgs[0].text,'안녕!');
});
test('DM 일괄 등록과 직접 보내기: 둘 다 메시지에 슬롯을 붙인다',()=>{
 const {run,elements}=fixture();
 run(`reg(W(),[${JSON.stringify(RAW)}],postNow(W()),'테스트')`);
 let msgs=JSON.parse(run('JSON.stringify(W().dms[0].msgs)'));
 assert.equal(msgs.length,3);
 assert.deepEqual(msgs[1].media,{1:{cap:'경기장',video:false,img:null}});
 assert.deepEqual(msgs[2].media,{1:{cap:'마지막 아웃카운트',video:true,img:null}});
 // 채팅방에서 직접 보낸 메시지
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[]}];ui.view={t:'dm',id:'t1'}`);
 elements.dm_t={value:'[이미지 1: 경기장]'};
 run(`dmSend('t1')`);
 const sent=JSON.parse(run('JSON.stringify(W().dms[0].msgs[0])'));
 assert.equal(sent.text,'[이미지 1: 경기장]');
 assert.deepEqual(sent.media,{1:{cap:'경기장',video:false,img:null}});
 // 슬롯 없는 메시지에는 media를 만들지 않는다.
 elements.dm_t={value:'그냥 인사'};
 run(`dmSend('t1')`);
 assert.equal(run('W().dms[0].msgs[1].media'),undefined);
});
test('DM 말풍선: 빈 슬롯은 탭해서 올리고, 슬롯만 있는 메시지는 빈 글줄 없이 카드만',()=>{
 const {run}=fixture();
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[
  {id:'m1',from:'bob',text:${JSON.stringify('[이미지 1: 경기장]')},time:1000,media:{'1':{cap:'경기장',video:false,img:null}}},
  {id:'m2',from:'alice',text:${JSON.stringify('사진 봐 [사진 1: 관중석]')},time:2000},
  {id:'m3',from:'bob',text:${JSON.stringify('[영상 1: 마지막 아웃카운트]')},time:3000}
 ]}];ui.view={t:'dm',id:'t1'};`);
 const html=run('dmThreadView(W())');
 assert.match(html,/class="ep-media ep-media-empty"/);
 assert.match(html,/epMediaPick\('dm:t1:m1',1\)/);
 assert.match(html,/ep-media-empty-t>경기장/);
 assert.match(html,/dm-b dm-b-media/);
 assert.doesNotMatch(html,/\[이미지 1|\[사진 1|\[영상 1/);
 // 슬롯만 있는 메시지에는 글 상자를 만들지 않고, 말풍선에 사진을 꽉 채운다.
 const bubble1=html.slice(html.indexOf('data-msg="m1"'),html.indexOf('data-msg="m2"'));
 assert.doesNotMatch(bubble1,/dm-b-text/);
 assert.match(bubble1,/dm-b dm-b-media dm-b-only/);
 // 글과 슬롯이 함께 있으면 여백 있는 말풍선.
 assert.doesNotMatch(html.slice(html.indexOf('data-msg="m2"'),html.indexOf('data-msg="m3"')),/dm-b-only/);
 // 영상 슬롯 안내
 assert.match(html,/탭하여 장면 사진 올리기/);
 // 글과 슬롯이 함께 있으면 글도 그대로 보인다.
 assert.match(html,/dm-b-text>사진 봐/);
});
test('DM 말풍선: 사진을 올리면 그 메시지에 저장되고 카드·캡션·교체/삭제가 보인다',async()=>{
 const {run}=fixture();
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[{id:'m1',from:'bob',text:${JSON.stringify('[이미지 1: 경기장]')},time:1000,media:{'1':{cap:'경기장',video:false,img:null}}}]}];ui.view={t:'dm',id:'t1'}`);
 const id=await run(`epMediaAssign('dm:t1:m1',1,'data:image/jpeg;base64,DD')`);
 assert.ok(id);
 assert.equal(run('W().dms[0].msgs[0].media["1"].img'),id);
 const html=run('dmThreadView(W())');
 assert.match(html,/class="ep-media ep-media-fig"/);
 assert.match(html,/data:image\/jpeg;base64,DD/);
 assert.match(html,/ep-media-cap>경기장/);
 assert.match(html,/epMediaClear\('dm:t1:m1',1\)/);
 assert.doesNotMatch(html,/ep-media-empty/);
 run(`epMediaClear('dm:t1:m1',1)`);
 assert.equal(run('W().dms[0].msgs[0].media["1"].img'),null);
 assert.match(run('dmThreadView(W())'),/ep-media-empty/);
});
test('DM 목록 미리보기: 슬롯 마커 대신 📷·🎬로 요약',()=>{
 const {run}=fixture();
 run(`W().dms=[
  {id:'t1',members:['alice','bob'],msgs:[{id:'m1',from:'bob',text:${JSON.stringify('[이미지 1: 경기장]')},time:5000}]},
  {id:'t2',members:['alice','carol'],msgs:[{id:'m2',from:'alice',text:${JSON.stringify('[영상 1: ]')},time:6000}]},
  {id:'t3',members:['bob','carol'],msgs:[{id:'m3',from:'carol',text:${JSON.stringify('사진 봐 [사진 1: 관중석]')},time:7000}]}
 ];ui.view={t:'dm'};`);
 const html=run('dmListView(W())');
 assert.match(html,/📷 경기장/);
 assert.match(html,/🎬 영상/);
 assert.match(html,/사진 봐 📷 관중석/);
 assert.doesNotMatch(html,/: \[이미지|: \[사진|: \[영상/);
 // DM 목록에 슬롯 사용 안내가 있다.
 assert.match(html,/\[이미지 1: 설명\]/);
});
test('DM 관리 탭 미리보기도 슬롯을 📷로 요약하고, 슬롯 없는 DM은 예전 그대로',()=>{
 const {run}=fixture();
 run(`ui.pv={blocks:splitBlocks(${JSON.stringify(RAW)})}`);
 assert.match(run('pvHtml(W())'),/📷 경기장/);
 assert.doesNotMatch(run('pvHtml(W())'),/\[사진 1: 경기장\]/);
 assert.match(run('pvHtml(W())'),/alice: 안녕!/);
 // 예전 메시지(media 없음)는 그대로 렌더된다.
 run(`W().dms=[{id:'t1',members:['alice','bob'],msgs:[{id:'m1',from:'bob',text:'옛 메시지',time:1000}]}];ui.view={t:'dm',id:'t1'}`);
 assert.match(run('dmThreadView(W())'),/<span class=dm-b>옛 메시지<\/span>/);
});
