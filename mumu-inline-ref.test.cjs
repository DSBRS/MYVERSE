const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X 익명 질문함·인스타 스토리 무물(p.mumu) 글도 연결 카드가 질문·답변·질문함 이름으로 찾고 Q./A. 로 보여 준다 — v62
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 const posts=[
  {id:'x_qna',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'',time:20,comments:[],imgs:[],likes:320,rt:12,
   mumu:{kind:'answer',box:'익명 질문함',question:'결혼 상대는 어떤 사람이면 좋겠어요?',asker:'익명',answer:'같이 야구 보러 가는 사람이요'}},
  {id:'x_qna2',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'오늘 질문함 답변 올려요.',time:21,comments:[],imgs:[],likes:88,rt:3,
   mumu:{kind:'answer',box:'스핀스핀',question:'가장 좋아하는 응원가는?',asker:'seoa.daily',answer:'푸른 하늘 끝까지'}},
  {id:'x_prompt',platform:'x',author:'seoa.daily',authorNick:'서아',body:'',time:22,comments:[],imgs:[],likes:4,rt:0,
   mumu:{kind:'prompt',box:'에스크',question:'',asker:'익명',answer:''}},
  {id:'igs_mumu',platform:'igs',author:'moonlight_luna',body:'',time:23,comments:[],imgs:[],likes:56,
   mumu:{kind:'answer',title:'무엇이든 물어보세요',question:'오늘 경기 어땠어요?',asker:'익명',answer:'9회말 끝내기 역전승!'}},
  {id:'igs_prompt',platform:'igs',author:'seoa.daily',body:'',time:24,comments:[],imgs:[],likes:9,
   mumu:{kind:'prompt',title:'밤에 뭐 해요?',question:'',asker:'',answer:''}},
  {id:'cm1',platform:'cm',author:'외야잔디',title:'[루나] 질문함 답변 봤어?',body:'질문함 답변 웃기다ㅋㅋ\n[트위터: @moonlight_luna | 결혼 상대]',imgs:[],comments:[],time:5,club:'루나 래빗츠',views:40},
  {id:'eta1',platform:'eta',author:'익명',title:'질문함·무물 모음',board:'자유게시판',body:'무물도 봐\n[인스스: @moonlight_luna | 오늘 경기 어땠어요]\n[X: @moonlight_luna | 가장 좋아하는 응원가는?]',likes:2,scrap:0,imgs:[],comments:[],time:4},
  {id:'x_ref',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:'질문함에 답했어요.\n[트위터: @moonlight_luna | 결혼 상대]\n[인스스: @moonlight_luna | 오늘 경기 어땠어요]',time:6,comments:[],imgs:[],likes:10,rt:1}
 ];
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(posts)},accounts:[
  {id:'moonlight_luna',nick:'달빛 루나'},{id:'seoa.daily',nick:'서아'},{id:'luna_archive',nick:'루나 아카이브'},{id:'외야잔디',nick:'외야잔디'}
 ],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],
  episodes:[{id:'ep1',no:'01',title:'질문함의 답',date:'2029-01-07',place:'서울',createdAt:1,updatedAt:1,media:{},
   body:[
    '질문함이랑 무물도 카드로 붙는다.',
    '[트위터: @moonlight_luna | 결혼 상대]',
    '[인스스: @moonlight_luna | 오늘 경기 어땠어요]'
   ].join('\\n')}],
  dms:[],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='x';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';`);
 return {run};
}
const js=value=>JSON.stringify(value);

test('X 익명 질문함 글을 질문 키워드·답변 키워드·질문함 이름으로 찾는다',()=>{
 const {run}=fixture();
 // 질문 키워드
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 결혼 상대',[])?.id`),'x_qna');
 // 답변 키워드
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 야구 보러 가는 사람',[])?.id`),'x_qna');
 // 질문함 이름(스핀스핀·기본 익명 질문함)
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 스핀스핀',[])?.id`),'x_qna2');
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 익명 질문함',[])?.id`),'x_qna');
 // @ 없이도 찾고, 띄어쓰기 차이도 본다
 assert.equal(run(`epLinkPost(W(),'x','moonlight_luna | 결혼상대',[])?.id`),'x_qna');
 // 인스타 스토리 무물: 제목·질문·답변 키워드
 for(const q of ['무엇이든 물어보세요','오늘 경기 어땠어요','9회말 끝내기 역전승']){
  assert.equal(run(`epLinkPost(W(),'igs',${js('@moonlight_luna | '+q)},[])?.id`),'igs_mumu',q);
 }
 // 없는 키워드는 여전히 null
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 존재하지않는키워드',[])`),null);
});

test('커뮤니티 글의 [트위터: @moonlight_luna | 결혼 상대]가 Q./A. 가 보이는 클릭 가능한 X 질문함 카드가 되고 누르면 X 글로 간다',()=>{
 const {run}=fixture();
 // 이야기 탭에서 쓸 때도 같은 규칙으로 토큰이 된다
 assert.equal(run(`resolveEpTags(W(),${js('[트위터: @moonlight_luna | 결혼 상대]')})`),'{{x:x_qna}}');
 assert.equal(run(`resolveEpTags(W(),${js('[인스스: @moonlight_luna | 오늘 경기 어땠어요]')})`),'{{igs:igs_mumu}}');
 run(`ui.tab='cm';ui.view={id:'cm1'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[트위터:/);
 assert.ok(cm.includes('질문함 답변 웃기다ㅋㅋ'));
 assert.match(cm,/class=ep-card /);
 assert.ok(cm.includes('X · 달빛 루나'),cm.slice(0,1600));
 assert.ok(cm.includes('[익명 질문함] Q. 결혼 상대는 어떤 사람이면 좋겠어요?'),cm.slice(0,1600));
 assert.ok(cm.includes('A. 같이 야구 보러 가는 사람이요'),cm.slice(0,1600));
 assert.ok(!cm.includes('내용 없음'));
 assert.ok(cm.includes('트윗 보러 가기'));
 assert.match(cm,/epGoX\('x_qna'\)/);
 // 카드를 누르면 그 X 질문함 글로 바로 간다
 run(`epGoX('x_qna')`);
 assert.equal(run('ui.tab'),'x');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'post',id:'x_qna'});
 // X 상세 화면에는 질문함 Q&A 카드(xq-card)가 그려진다
 run(`globalThis.__xp=xView(W())`);
 const xp=run('globalThis.__xp');
 assert.match(xp,/xq-card/);
 assert.ok(xp.includes('결혼 상대는 어떤 사람이면 좋겠어요?'));
 assert.ok(xp.includes('같이 야구 보러 가는 사람이요'));
});

test('에타·X 글에서도 X 질문함과 인스타 스토리 무물이 Q./A. 카드로 연결된다',()=>{
 const {run}=fixture();
 run(`ui.tab='eta';ui.view={id:'eta1'};globalThis.__eta=etaView(W())`);
 const eta=run('globalThis.__eta');
 assert.doesNotMatch(eta,/\[(?:인스스|X)\s*:/);
 assert.match(eta,/epGoIgs\('igs_mumu'\)/);
 assert.match(eta,/epGoX\('x_qna2'\)/);
 assert.ok(eta.includes('인스타 스토리 · @moonlight_luna'));
 assert.ok(eta.includes('Q. 오늘 경기 어땠어요?'));
 assert.ok(eta.includes('A. 9회말 끝내기 역전승!'));
 assert.ok(eta.includes('오늘 질문함 답변 올려요.'),'본문이 있는 질문함 글은 본문을 제목으로, Q./A.를 아래 줄로 보여 줘요');
 assert.ok(eta.includes('Q. 가장 좋아하는 응원가는?'));
 assert.ok(eta.includes('A. 푸른 하늘 끝까지'));
 assert.ok(!eta.includes('내용 없음'));
 // X 타임라인에서도 같은 카드(바깥 트윗 열기로 번지지 않게 stopPropagation)
 run(`ui.tab='x';ui.view=null;globalThis.__tl=xView(W())`);
 const tl=run('globalThis.__tl');
 assert.doesNotMatch(tl,/\[(?:트위터|인스스)\s*:/);
 assert.ok(tl.includes(`onclick="event.stopPropagation();epGoX('x_qna')"`));
 assert.ok(tl.includes(`onclick="event.stopPropagation();epGoIgs('igs_mumu')"`));
 assert.ok(tl.includes('[익명 질문함] Q. 결혼 상대는 어떤 사람이면 좋겠어요?'));
 assert.ok(tl.includes('A. 같이 야구 보러 가는 사람이요'));
});

test('이야기(EP)에서도 질문함·무물 태그가 Q./A. 카드로 펼쳐진다',()=>{
 const {run}=fixture();
 run(`ui.tab='story';ui.view={t:'ep',id:'ep1'};globalThis.__ep=storyView(W())`);
 const ep=run('globalThis.__ep');
 assert.doesNotMatch(ep,/\[(?:트위터|인스스)\s*:/);
 assert.match(ep,/epGoX\('x_qna'\)/);
 assert.match(ep,/epGoIgs\('igs_mumu'\)/);
 assert.ok(ep.includes('[익명 질문함] Q. 결혼 상대는 어떤 사람이면 좋겠어요?'));
 assert.ok(ep.includes('A. 같이 야구 보러 가는 사람이요'));
 assert.ok(ep.includes('Q. 오늘 경기 어땠어요?'));
 assert.ok(ep.includes('A. 9회말 끝내기 역전승!'));
});

test('질문·답변이 비어 있는 질문함·무물은 빈칸 없이 상태 문구를 보여 준다',()=>{
 const {run}=fixture();
 const promptX=run(`epCard(W(),'x_prompt',false,'x')`);
 assert.ok(!promptX.includes('내용 없음'));
 assert.ok(promptX.includes('[에스크] 질문을 기다리는 중'));
 const promptIgs=run(`epCard(W(),'igs_prompt',false,'igs')`);
 assert.ok(!promptIgs.includes('내용 없음'));
 assert.ok(promptIgs.includes('[무물] 밤에 뭐 해요?'));
 // 답변이 비어 있는 질문함은 '답변 대기'로 보인다
 run(`W().posts.find(p=>p.id==='x_prompt').mumu={kind:'prompt',box:'페잉',question:'아직 답 못 단 질문',asker:'익명',answer:''}`);
 const waiting=run(`epCard(W(),'x_prompt',false,'x')`);
 assert.ok(waiting.includes('[페잉] Q. 아직 답 못 단 질문'));
 assert.ok(waiting.includes('답변 대기'));
 // 기존 일반 X·인스타 카드 문구는 그대로다
 run(`W().posts.push({id:'x_plain',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:'평범한 트윗',time:30,comments:[],imgs:[],likes:5,rt:1})`);
 const plain=run(`epCard(W(),'x_plain',false,'x')`);
 assert.ok(plain.includes('평범한 트윗'));
 assert.ok(!plain.includes('Q.'));
});
