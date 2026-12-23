const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const js=value=>JSON.stringify(value);

// v63: 연결 카드 단어 폴백 정밀 매칭 — 같은 작성자의 다른 글에 '제가'처럼 흔한 말 하나가 들어 있다는 이유로
// 엉뚱한 글이 붙지 않는다. 뜻 있는 단어가 2개 이상·절반 이상 겹칠 때만 고른다.
const TAG='제가 루나 팬인 건 별개로 생각했으면 좋겠다고 했어요';
const DRAFT='오늘은 제가 상 받는 것도 아닌데 너무 떨리네요... 드래프트 날 생각나요 ㅋㅋㅋㅋㅋ';
const REAL='제가 루나 팬인 건 별개로 생각했으면 좋겠다고 했어요';

function fixture(ids){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 const all=[
  // 같은 작성자 @moonlight_luna의 글들. x_draft는 '제가'만 겹치는 엉뚱한 최신 트윗.
  {id:'x_draft',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:DRAFT,time:30,comments:[],imgs:[],likes:120,rt:4},
  {id:'x_one',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'루나 루나 루나! 오늘도 응원해요',time:29,comments:[],imgs:[],likes:80,rt:1},
  {id:'x_related',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'루나 팬인 건 별개로 얘기하면 이래요',time:28,comments:[],imgs:[],likes:50,rt:2},
  {id:'x_real',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:REAL,time:27,comments:[],imgs:[],likes:90,rt:5},
  {id:'x_wed',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'저 결혼했어요ㅎㅎ',time:20,comments:[],imgs:[],likes:500,rt:20},
  {id:'x_qna',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'',time:19,comments:[],imgs:[],likes:320,rt:12,
   mumu:{kind:'answer',box:'익명 질문함',question:'결혼 상대는 어떤 사람이면 좋겠어요?',asker:'익명',answer:'같이 야구 보러 가는 사람이요'}},
  // 다른 작성자의 글: 본문이 똑같아도 @moonlight_luna의 글을 찾을 때는 고르면 안 된다.
  {id:'x_other',platform:'x',author:'seoa.daily',authorNick:'서아',body:REAL,time:31,comments:[],imgs:[],likes:10,rt:0},
  {id:'ms1',platform:'ms',msKey:'luna-interview',outlet:'베이스볼데일리',author:'한서진',title:'좋아하는 마음을 기록하다...루나 아카이브 운영자가 말하는 팬과 야구',body:'인터뷰 본문이다.',views:210,comments:[],time:7}
 ];
 const posts=ids?all.filter(p=>ids.includes(p.id)):all;
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(posts)},accounts:[{id:'luna_archive',nick:'루나 아카이브'},{id:'moonlight_luna',nick:'달빛 루나'},{id:'seoa.daily',nick:'서아'}],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],episodes:[],dms:[],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='x';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';`);
 return {run,elements};
}
const hit=(run,tag)=>run(`epLinkPost(W(),'x',${js('@moonlight_luna | '+tag)},[])?.id ?? null`);

test('사용자 버그: 같은 작성자의 엉뚱한 드래프트 트윗("제가"만 겹침)은 붙지 않고 null',()=>{
 const {run}=fixture(['x_draft']);
 assert.equal(hit(run,TAG),null);
 // 뜻 단어가 하나뿐인 글(x_one)도 붙지 않는다.
 const {run:run2}=fixture(['x_draft','x_one']);
 assert.equal(hit(run2,TAG),null);
 // 태그는 그대로 남고 카드 토큰이 생기지 않는다.
 assert.equal(run(`resolveEpTags(W(),${js('[트위터: @moonlight_luna | '+TAG+']')})`),'[트위터: @moonlight_luna | '+TAG+']');
 // X 게시물 상세에서도 엉뚱한 드래프트 카드가 아니라 찾지 못했다는 안내 카드가 된다.
 run(`globalThis.__p={id:'x_src',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:${js('이거 봐\n[트위터: @moonlight_luna | '+TAG+']')},time:40,comments:[],imgs:[],likes:1,rt:0};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const h=run('globalThis.__h');
 assert.match(h,/연결된 게시물을 찾을 수 없어요/);
 assert.doesNotMatch(h,/epGoX\('x_draft'\)/);
 assert.ok(!h.includes('드래프트 날 생각나요'),h.slice(0,2000));
});

test('실제 Q&A 트윗이 있으면 엉뚱한 드래프트 대신 그 트윗을 고른다',()=>{
 const {run}=fixture(['x_draft','x_real']);
 const tag=s=>run(`epLinkPost(W(),'x',${js('@moonlight_luna | '+s)},[])?.id ?? null`);
 // 전문이 그대로 있는 글
 assert.equal(tag(TAG),'x_real');
 // 앞의 '제가'를 빼고 부분 문구로 적어도 실제 트윗
 assert.equal(tag('루나 팬인 건 별개로 생각했으면'),'x_real');
 // 띄어쓰기가 달라도(조각 매칭) 실제 트윗
 assert.equal(tag('루나팬인 건 별개로 생각했으면 좋겠다고 했어요'),'x_real');
 // 글에는 '제가'가 빠져 있고 태그가 전문이어도 뜻 단어 5개가 모두 겹쳐 실제 트윗
 run(`W().posts.find(p=>p.id==='x_real').body='루나 팬인 건 별개로 생각했으면 좋겠다고 했어요'`);
 assert.equal(tag(TAG),'x_real');
 // 실제 트윗을 찾으면 카드 토큰도 그 글로 연결된다
 run(`W().posts.find(p=>p.id==='x_real').body=${js(REAL)}`);
 assert.equal(run(`resolveEpTags(W(),${js('[트위터: @moonlight_luna | '+TAG+']')})`),'{{x:x_real}}');
});

test('띄어쓰기·말줄임표 차이만 있는 키워드와 Q&A 키워드는 계속 찾는다',()=>{
 const {run}=fixture(['x_wed','x_qna','x_real']);
 const tag=s=>run(`epLinkPost(W(),'x',${js('@moonlight_luna | '+s)},[])?.id ?? null`);
 // 띄어쓰기 차이
 assert.equal(tag('저 결혼했어요 ㅎㅎ'),'x_wed');
 // 말줄임표 차이
 assert.equal(tag('저 결혼했어요… ㅎㅎ'),'x_wed');
 // 앞부분만
 assert.equal(tag('저 결혼했어요'),'x_wed');
 // 질문함 Q&A는 질문 키워드로
 assert.equal(tag('결혼 상대'),'x_qna');
 // 여러 단어 문구의 띄어쓰기 차이도 조각(tight) 매칭으로 찾는다
 assert.equal(tag('루나 팬인건 별개로'),'x_real');
});

test('여러 후보 중 "제가"만 겹치는 글·한 단어만 겹치는 글보다 뜻 있는 단어가 많이 겹치는 글을 고른다',()=>{
 const {run}=fixture(['x_draft','x_one','x_related','x_real']);
 assert.equal(hit(run,TAG),'x_real');
 // 전문이 없을 때: x_related(루나·팬인·별개로 3/5) > x_draft(제가 0) · x_one(루나 1).
 // x_one을 가장 최신, x_draft를 그다음, x_related를 가장 오래된 글로 두어도 겹침이 많은 글이 이긴다.
 run(`W().posts=W().posts.filter(p=>p.id!=='x_real')`);
 run(`W().posts.find(p=>p.id==='x_related').time=10;W().posts.find(p=>p.id==='x_draft').time=30;W().posts.find(p=>p.id==='x_one').time=40;`);
 assert.equal(hit(run,TAG),'x_related');
 // 겹침이 하나뿐인 글과 '제가'만 겹치는 글만 남으면 아무것도 붙이지 않는다.
 run(`W().posts=W().posts.filter(p=>p.id==='x_one'||p.id==='x_draft')`);
 assert.equal(hit(run,TAG),null);
});

test('절반에 못 미치는 겹침·흔한 말만 있는 태그는 붙이지 않는다',()=>{
 const {run}=fixture(['x_draft','x_one']);
 // 뜻 단어 5개 중 2개만 겹치는 글 → 40%라서 탈락
 run(`W().posts.push({id:'x_two',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'루나 팬인 사람',time:35,comments:[],imgs:[],likes:1,rt:0});`);
 assert.equal(hit(run,TAG),null);
 // 흔한 말(제가·오늘·너무·진짜·그냥)만 있는 태그 → 뜻 단어 0개
 assert.equal(hit(run,'오늘 너무 진짜 그냥 제가'),null);
 // 뜻 단어가 1개뿐인 태그
 assert.equal(hit(run,'제가 너무너무'),null);
});

test('작성자가 다른 글은 본문이 같아도 고르지 않는다',()=>{
 const {run}=fixture(['x_draft','x_other']);
 assert.equal(hit(run,TAG),null);
});

test('msArticleHit와 | 없는 태그는 지금처럼 제목·본문 문자열 전체로만 찾는다',()=>{
 const {run}=fixture();
 assert.equal(run(`msArticleHit(W(),'좋아하는 마음을 기록하다...루나 아카이브 운영자가 말하는 팬과 야구',[])?.id ?? null`),'ms1');
 assert.equal(run(`msArticleHit(W(),'없는 기사 제목',[])`),null);
 assert.equal(run(`epLinkPost(W(),'x',${js('저 결혼했어요ㅎㅎ')},[])?.id ?? null`),'x_wed');
 assert.equal(run(`epLinkPost(W(),'x',${js('없는 문장 전체')},[])`),null);
});
