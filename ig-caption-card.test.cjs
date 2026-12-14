const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 인스타 게시물은 전체 본문(`p.body`) 없이 사진별 캡션(`p.imgs[i].cap`)만 있는 경우가 흔하다.
// 그때 이야기의 첨부 카드·삽입 피커·검색·태그 매칭에서 `내용 없음` 대신 사진 캡션이 보여야 한다.
const POSTS=[
 // 본문이 있으면 본문이 이기고, 캡션은 검색에만 쓰인다.
 {id:'body',platform:'ig',author:'seoa.daily',body:'꽃을 사다 줬다',time:900,likes:5,comments:[],imgs:[{n:1,desc:'꽃다발',cap:'캡션은 검색용',img:'i1'}]},
 // 본문 없이 사진 캡션 두 개(세 번째 슬롯은 빈 캡션).
 {id:'caps',platform:'ig',author:'seoa.daily',body:'',time:800,likes:7,comments:[{a:'petal_cloud',t:'예뻐요'}],imgs:[
  {n:1,desc:'바다를 보는 사진',cap:'첫 장 캡션',img:'i1'},
  {n:2,desc:'노을 지는 하늘',cap:'둘째 장 캡션',img:'i2'},
  {n:3,desc:'아직 사진 없음',cap:'   ',img:null}
 ]},
 // 본문도 캡션도 없이 사진만.
 {id:'photos',platform:'ig',author:'seoa.daily',body:'',time:700,likes:1,comments:[],imgs:[{n:1,desc:'훈련장',img:'i1'},{n:2,desc:'불펜',img:'i2'}]},
 // 아무것도 없는 글.
 {id:'empty',platform:'ig',author:'seoa.daily',body:'',time:600,likes:0,comments:[],imgs:[]},
 // 인스타 스토리도 같은 규칙.
 {id:'story',platform:'igs',author:'seoa.daily',body:'',time:500,likes:2,comments:[],imgs:[{n:1,desc:'꽃',cap:'스토리 캡션',img:'i1'}]},
 // 인스타가 아닌 글(캡션 칸이 없음).
 {id:'xpost',platform:'x',author:'seoa.daily',body:'',time:400,likes:0,comments:[],imgs:[{n:1,desc:'엑스 사진 묘사',img:'i1'}]}
];
function fixture(){
 const elements={};
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{clearComposer(){},focusReply(){},back(){},top(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,ctx);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const run=s=>vm.runInContext(s,ctx);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[{id:'seoa.daily',nick:'서아',emoji:'🌷',verified:false,club:'',followers:10}],clubs:[],liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};
 IMG.i1='data:image/png;base64,AAA';IMG.i2='data:image/png;base64,BBB';
 mv={writeState:async()=>{},writeImage:async()=>{}};
 save=()=>{};render=()=>{};ui.tab='story';ui.epQ='';ui.epPl='all';ui.epCaret=null;`);
 return {run};
}
const post=(run,id)=>`W().posts.find(p=>p.id==='${id}')`;
test('요약 헬퍼: 본문이 먼저, 본문이 없으면 캡션을 ·로 잇고, 둘 다 없으면 사진 수·내용 없음',()=>{
 const {run}=fixture();
 const summary=id=>run(`igSummary(${post(run,id)})`);
 assert.equal(summary('body'),'꽃을 사다 줬다');
 assert.equal(summary('caps'),'첫 장 캡션 · 둘째 장 캡션');
 assert.equal(summary('photos'),'');
 assert.equal(summary('empty'),'');
 assert.equal(summary('story'),'스토리 캡션');
 assert.equal(run(`JSON.stringify(igCaps(${post(run,'caps')}))`),JSON.stringify(['첫 장 캡션','둘째 장 캡션']));
 const text=id=>run(`igPostText(${post(run,id)})`);
 assert.equal(text('body'),'꽃을 사다 줬다');
 assert.equal(text('caps'),'첫 장 캡션 · 둘째 장 캡션');
 assert.equal(text('photos'),'사진 2장');
 assert.equal(text('empty'),'내용 없음');
 // imgs가 없는 글이나 빈 값에도 터지지 않는다.
 assert.equal(run('igPostText(undefined)'),'내용 없음');
 assert.equal(run('igPostText({body:"",imgs:null})'),'내용 없음');
});
test('이야기 카드: 본문이 없으면 제목이 사진 캡션, 캡션도 없으면 사진 수·내용 없음',()=>{
 const {run}=fixture();
 const card=(id,pl)=>run(`epCard(W(),'${id}',false,'${pl}')`);
 const caps=card('caps','ig');
 assert.match(caps,/<b class=ep-card-title>첫 장 캡션 · 둘째 장 캡션<\/b>/);
 assert.doesNotMatch(caps,/내용 없음/);
 assert.match(caps,/인스타 · @seoa\.daily/);
 assert.match(caps,/epGoIg\('caps'\)/);
 const body=card('body','ig');
 assert.match(body,/<b class=ep-card-title>꽃을 사다 줬다<\/b>/);
 assert.doesNotMatch(body,/<b class=ep-card-title>캡션은 검색용/);
 const photos=card('photos','ig');
 assert.match(photos,/<b class=ep-card-title>사진 2장<\/b>/);
 const empty=card('empty','ig');
 assert.match(empty,/<b class=ep-card-title>내용 없음<\/b>/);
 const story=card('story','igs');
 assert.match(story,/<b class=ep-card-title>스토리 캡션<\/b>/);
 // 이야기 본문에 넣은 카드도 같은 제목으로 렌더된다.
 const raw='@: 앞\n{{ig:caps}}\n@: 뒤';
 const rendered=run(`epRender(${JSON.stringify(raw)},(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(rendered,/ep-card-title>첫 장 캡션 · 둘째 장 캡션/);
 assert.doesNotMatch(rendered,/내용 없음/);
});
test('삽입된 게시글 목록: 카드 이름에 사진 캡션',()=>{
 const {run}=fixture();
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:'@: 본문\\n\\n{{ig:caps}}\\n\\n{{ig:body}}\\n\\n{{ig:photos}}\\n\\n{{igs:story}}'}`);
 const html=run('epCardsHtml(W())');
 assert.match(html,/<span class=tag>인스타<\/span>@seoa\.daily · 첫 장 캡션 · 둘째 장 캡션/);
 assert.match(html,/<span class=tag>인스타<\/span>@seoa\.daily · 꽃을 사다 줬다/);
 assert.match(html,/<span class=tag>인스타<\/span>@seoa\.daily · 사진 2장/);
 assert.match(html,/<span class=tag>스토리<\/span>@seoa\.daily · 스토리 캡션/);
 assert.match(html,/4개/);
});
test('삽입 피커: 미리보기 줄이 사진 캡션을 보여 주고 내용 없음을 피한다',()=>{
 const {run}=fixture();
 const item=id=>run(`epPickItem(${post(run,id)})`);
 const caps=item('caps');
 assert.match(caps,/epInsertCard\('caps','ig'\)/);
 assert.match(caps,/<span>첫 장 캡션 · 둘째 장 캡션<\/span>/);
 assert.doesNotMatch(caps,/내용 없음/);
 assert.match(item('body'),/<span>꽃을 사다 줬다<\/span>/);
 assert.match(item('photos'),/<span>사진 2장<\/span>/);
 assert.match(item('empty'),/<span>내용 없음<\/span>/);
 assert.match(item('story'),/<span>스토리 캡션<\/span>/);
 // 피커 목록에서도 캡션 글이 보인다.
 run(`ui.epPl='ig'`);
 const list=run('epPickList(W(),epPickPool(W(),ui.epPl).filter(epMatch(ui.epQ)))');
 assert.match(list,/epInsertCard\('caps','ig'\)/);
 assert.match(list,/첫 장 캡션/);
});
test('피커 검색: 사진 캡션·묘사로도 걸린다',()=>{
 const {run}=fixture();
 const found=q=>JSON.parse(run(`JSON.stringify(W().posts.filter(epMatch(${JSON.stringify(q)})).map(p=>p.id))`));
 assert.deepEqual(found('첫 장'),['caps']);
 assert.deepEqual(found('둘째  장'),['caps']);
 assert.deepEqual(found('노을'),['caps']); // 묘사(desc)도 검색된다.
 assert.deepEqual(found('불펜'),['photos']);
 assert.deepEqual(found('훈련장'),['photos']);
 assert.deepEqual(found('캡션은 검색용'),['body']);
 assert.deepEqual(found('없는말'),[]);
 assert.equal(found('').length,POSTS.length);
});
test('태그 매칭: [인스타: @아이디 | 캡션 단어]와 한 단어 캡션이 사진 캡션으로 연결된다',()=>{
 const {run}=fixture();
 const hit=(pl,q)=>run(`epLinkPost(W(),'${pl}',${JSON.stringify(q)},[])?.id`);
 assert.equal(hit('ig','seoa.daily | 첫 장 캡션'),'caps');
 assert.equal(hit('ig','@seoa.daily | 둘째 장'),'caps');
 assert.equal(hit('ig','둘째 장'),'caps');
 assert.equal(hit('ig','캡션은 검색용'),'body');
 assert.equal(hit('igs','스토리 캡션'),'story');
 assert.equal(hit('ig','바다를 보는 사진'),undefined); // 묘사는 태그 매칭에 쓰지 않는다.
 // 본문에 적은 태그가 카드 토큰으로 바뀌고, 읽기 화면에서 그 카드가 캡션 제목으로 보인다.
 const tagLine='@: 앞\n[인스타: @seoa.daily | 첫 장 캡션]\n@: 뒤';
 const out=run(`resolveEpTags(W(),${JSON.stringify(tagLine)},[])`);
 assert.match(out,/\{\{ig:caps\}\}/);
 const rendered=run(`epRender(${JSON.stringify(out)},(id,pl)=>epCard(W(),id,false,pl))`);
 assert.match(rendered,/ep-card-title>첫 장 캡션 · 둘째 장 캡션/);
});
