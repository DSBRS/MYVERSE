const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X·커뮤니티·에타 본문의 모든 연결 태그([인스타:]·[인스스:]·[X:]·[커뮤니티:]·[에타:]·[유튜브:]·[인스타 DM:]·[기사:]) — v60
const TWEET_BODY=[
 '정시우 선수 결혼 소식',
 '',
 '정시우 선수가 개인 인스타그램을 통해 결혼 소식을 전했습니다.',
 '',
 '정시우 선수의 결혼을 진심으로 축하합니다!',
 '',
 '[인스타: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]'
].join('\n');
const CM_WED_BODY='[트위터: @moonlight_luna | 저 결혼했어요 ㅎㅎ]';
const MS_TITLE='좋아하는 마음을 기록하다...루나 아카이브 운영자가 말하는 팬과 야구';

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
  {id:'ig_siwoo',platform:'ig',author:'siwoo.7',body:'오랜 시간 제 곁을 지켜준 사람\n\n앞으로도 잘 부탁해요.',imgs:[],likes:1200,comments:[],time:10},
  {id:'igs_moon',platform:'igs',author:'moonlight_luna',body:'오늘 경기 끝!',imgs:[],likes:30,comments:[],time:11},
  {id:'x_luna',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:TWEET_BODY,time:12,comments:[],imgs:[],likes:12846,rt:4826,views:684621},
  {id:'x_moon',platform:'x',author:'moonlight_luna',authorNick:'달빛 루나',body:'저 결혼했어요ㅎㅎ',time:13,comments:[],imgs:[],likes:500,rt:20},
  {id:'x_chain',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:'오늘의 연결 카드\n[X: @moonlight_luna | 저 결혼했어요 ㅎㅎ]',time:1,comments:[],imgs:[]},
  {id:'cm1',platform:'cm',author:'아렌팬',title:'개막전 후기',body:'9회 역전승이었다.',imgs:[],comments:[],time:4,club:''},
  {id:'cm_wed',platform:'cm',author:'외야잔디',title:'[루나] 야 아카이브 결혼했대',body:CM_WED_BODY,imgs:[],comments:[],time:5,club:'루나 래빗츠'},
  {id:'eta1',platform:'eta',author:'익명',title:'중간고사 기간 도서관 자리',board:'자유게시판',body:'오늘도 만석이다.',likes:12,scrap:3,imgs:[],comments:[],time:3},
  {id:'yt1',platform:'yt',ch:'ch1',chn:'브루인스 TV',title:'홈 개막전 하이라이트',body:'개막전 주요 장면을 모았습니다.',len:'12:34',views:5000,imgs:[],comments:[],time:6},
  {id:'ms1',platform:'ms',msKey:'luna-interview',outlet:'베이스볼데일리',author:'한서진',title:MS_TITLE,body:'인터뷰 본문이다.',views:210,comments:[],time:7}
 ];
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(posts)},accounts:[{id:'luna_archive',nick:'루나 아카이브'},{id:'moonlight_luna',nick:'달빛 루나'}],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[{id:'ch1',name:'브루인스 TV',handle:'@bruins',subs:1}],subs:[],episodes:[],msPress:[],
  dms:[{id:'dm1',members:['siwoo.7','seoa.daily'],msgs:[{id:'m1',from:'siwoo.7',text:'결혼 소식 전해요',time:100},{id:'m2',from:'seoa.daily',text:'축하해!!',time:200}]}],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='x';ui.view=null;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,elements,field};
}
const js=value=>JSON.stringify(value);

test('사용자가 보낸 루나 아카이브 트윗: [인스타: @siwoo.7 | …] 원문이 사라지고 본문 아래 누를 수 있는 인스타 카드가 붙는다',()=>{
 const {run}=fixture();
 const tl=run('xView(W())');
 assert.doesNotMatch(tl,/\[인스타:/);
 assert.ok(tl.includes('정시우 선수 결혼 소식'));
 assert.ok(tl.includes('정시우 선수가 개인 인스타그램을 통해 결혼 소식을 전했습니다.'));
 assert.ok(tl.includes('정시우 선수의 결혼을 진심으로 축하합니다!'));
 assert.match(tl,/class=ep-card /);
 assert.ok(tl.includes('인스타 · @siwoo.7'),tl.slice(0,1600));
 assert.ok(tl.includes('오랜 시간 제 곁을 지켜준 사람'));
 assert.ok(tl.includes('인스타 보러 가기'));
 // 카드는 본문 아래에 붙는다
 assert.ok(tl.indexOf('정시우 선수의 결혼을 진심으로 축하합니다!')<tl.indexOf('class=ep-card'),'카드는 트윗 본문 아래에 붙어야 해요');
 // 타임라인에서는 event.stopPropagation()이 먼저 실행돼야 트윗 열기로 번지지 않는다
 assert.ok(tl.includes(`onclick="event.stopPropagation();epGoIg('ig_siwoo')"`),tl.slice(0,2000));
 // 바깥 트윗 자체의 열기 핸들러는 그대로 있다
 assert.match(tl,/onclick="ui\.view=\{t:'post',id:'x_luna'\};render\(\)"/);
 // 카드 클릭을 그대로 실행해 보면: stopPropagation이 불리고 @siwoo.7 게시물 상세로 바로 간다
 const click=JSON.parse(run(`(()=>{let stopped=0;const event={stopPropagation(){stopped++}};eval("event.stopPropagation();epGoIg('ig_siwoo')");return JSON.stringify({stopped,tab:ui.tab,view:ui.view})})()`));
 assert.equal(click.stopped,1);
 assert.equal(click.tab,'ig');
 assert.deepEqual(click.view,{t:'igpost',id:'ig_siwoo'});
 // 게시 상세 화면(xp)에서도 같은 카드가 그려진다
 run(`ui.tab='x';ui.view={t:'post',id:'x_luna'};globalThis.__d=xView(W())`);
 const detail=run('globalThis.__d');
 assert.doesNotMatch(detail,/\[인스타:/);
 assert.match(detail,/epGoIg\('ig_siwoo'\)/);
});

test('커뮤니티 상세의 [트위터: @moonlight_luna | 저 결혼했어요 ㅎㅎ]이 든 X 게시물 카드로 바뀌고, 띄어쓰기가 달라도(ㅎㅎ) 찾는다',()=>{
 const {run}=fixture();
 // 띄어쓰기·말줄임표만 다른 키워드도 같은 말로 찾는다
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 저 결혼했어요 ㅎㅎ',[])?.id`),'x_moon');
 assert.equal(run(`epLinkPost(W(),'x','moonlight_luna | 저 결혼했어요',[])?.id`),'x_moon'); // @ 없이
 run(`W().posts.find(p=>p.id==='x_moon').body='저 결혼했어요 ㅎㅎ';`);
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 저 결혼했어요ㅎㅎ',[])?.id`),'x_moon');
 run(`W().posts.find(p=>p.id==='x_moon').body='저 결혼했어요ㅎㅎ';`);
 // 커뮤니티 상세 화면
 run(`ui.tab='cm';ui.view={id:'cm_wed'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[트위터:/);
 assert.doesNotMatch(cm,/\{\{x:/);
 assert.match(cm,/class=ep-card /);
 assert.ok(cm.includes('X · 달빛 루나'),cm.slice(0,1500));
 assert.ok(cm.includes('@moonlight_luna'));
 assert.ok(cm.includes('저 결혼했어요ㅎㅎ'));
 assert.ok(cm.includes('트윗 보러 가기'));
 assert.match(cm,/epGoX\('x_moon'\)/);
 // 카드 클릭 → 그 X 게시물 상세
 run(`epGoX('x_moon')`);
 assert.equal(run('ui.tab'),'x');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'post',id:'x_moon'});
 // [X: …]·[트윗: …] 표기도 에타 상세에서 같다
 run(`ui.tab='eta';W().posts.find(p=>p.id==='eta1').body=${js('와 결혼했대ㅋㅋ\n[X: @moonlight_luna | 저 결혼했어요 ㅎㅎ]')};ui.view={id:'eta1'};globalThis.__eta=etaView(W())`);
 const eta=run('globalThis.__eta');
 assert.doesNotMatch(eta,/\[X:/);
 assert.match(eta,/epGoX\('x_moon'\)/);
 assert.ok(eta.indexOf('와 결혼했대ㅋㅋ')<eta.indexOf('class=ep-card'));
 run(`W().posts.find(p=>p.id==='eta1').body=${js('[트윗: @moonlight_luna | 저 결혼했어요]')};globalThis.__eta2=etaView(W())`);
 assert.match(run('globalThis.__eta2'),/epGoX\('x_moon'\)/);
 assert.doesNotMatch(run('globalThis.__eta2'),/\[트윗:/);
});

test('X 타임라인에서 [인스스:]·[X:]·[커뮤니티:]·[에타:]·[유튜브:]·[인스타 DM:]·[기사:]가 모두 해당 글로 바로 가는 카드가 된다',()=>{
 const {run}=fixture();
 const body=[
  '여러 글을 한 번에.',
  '[인스스: @moonlight_luna | 오늘 경기]',
  '[X: @moonlight_luna | 저 결혼했어요 ㅎㅎ]',
  '[커뮤니티: 개막전 후기]',
  '[에타: 중간고사 기간 도서관 자리]',
  '[유튜브: 홈 개막전 하이라이트]',
  '[인스타 DM: @siwoo.7 | 결혼 소식]',
  '[기사: 좋아하는 마음을 기록하다…루나 아카이브 운영자가 말하는 팬과 야구]'
 ].join('\n');
 run(`globalThis.__p={id:'x_multi',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:${js(body)},time:20,comments:[],imgs:[]};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const h=run('globalThis.__h');
 assert.doesNotMatch(h,/\[(?:인스스|X|커뮤니티|에타|유튜브|인스타 DM|기사)\s*:/);
 assert.ok(h.includes('여러 글을 한 번에.'));
 // 기사는 기존 v58 방식(ms-ref·msOpen), 나머지는 이야기 카드(epCard) + stopPropagation
 assert.match(h,/class=ms-ref[^>]*onclick="event\.stopPropagation\(\);msOpen\('ms1',true\)"/);
 for(const [fn,arg,label] of [
  ['epGoIgs',"igs_moon",'스토리 보러 가기'],
  ['epGoX',"x_moon",'트윗 보러 가기'],
  ['epGoCm',"cm1",'커뮤니티'],
  ['epGoEta',"eta1",'에타 · 자유게시판'],
  ['epGoYt',"yt1",'영상 보러 가기'],
  ['epGoDm',"dm1:m1",'DM 열기']
 ]){
  assert.ok(h.includes(`onclick="event.stopPropagation();${fn}('${arg}')"`),`${fn} 카드가 타임라인 클릭을 막아야 해요: ${h.slice(0,2500)}`);
  assert.ok(h.includes(label),label);
 }
 // 인스타 DM 카드는 키워드가 든 메시지를 강조한다
 assert.ok(h.includes('결혼 소식 전해요'));
 // 카드 순서는 태그 순서
 assert.ok(h.indexOf('스토리 보러 가기')<h.indexOf('트윗 보러 가기'));
 assert.ok(h.indexOf('트윗 보러 가기')<h.indexOf('게시글 보러 가기'));
 // 같은 글을 두 번 가리켜도 카드는 하나만
 run(`globalThis.__p.body=${js('[인스타: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]\n[인스타: siwoo.7 | 앞으로도 잘 부탁해요]')};globalThis.__dup=xp(W(),globalThis.__p,1)`);
 const dup=run('globalThis.__dup');
 assert.equal((dup.match(/class=ep-card /g)||[]).length,1,dup);
});

test('다른 글 본문에 들어 있는 같은 태그 원문은 그 글 내용으로 오인하지 않고 실제 @moonlight_luna 글을 찾는다',()=>{
 const {run}=fixture();
 // x_chain은 다른 사람(luna_archive) 글인데 본문에 같은 태그 문자열을 그대로 품고 있다.
 assert.equal(run(`epLinkPost(W(),'x','@moonlight_luna | 저 결혼했어요 ㅎㅎ',[])?.id`),'x_moon');
 assert.equal(run(`resolveEpTags(W(),${js('[트위터: @moonlight_luna | 저 결혼했어요 ㅎㅎ]')})`),'{{x:x_moon}}');
});

test('연결되는 글을 찾지 못한 태그는 대괄호 원문 대신 수수한 안내 카드로 남는다',()=>{
 const {run}=fixture();
 run(`globalThis.__p={id:'x_miss',platform:'x',author:'luna_archive',body:${js('아직 없는 글이에요.\n[인스타: @no.such | 없는 사진]\n[트위터: @ghost | 없는 말]')},time:21,comments:[],imgs:[]};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const h=run('globalThis.__h');
 assert.doesNotMatch(h,/\[(?:인스타|트위터):/);
 assert.ok(h.includes('아직 없는 글이에요.'));
 assert.equal((h.match(/연결된 게시물을 찾을 수 없어요/g)||[]).length,2,h);
 assert.ok(h.includes('인스타')&&h.includes('X'));
 assert.match(h,/ep-card-gone/);
 // 같은 없는 태그를 두 번 써도 안내 카드는 하나
 run(`globalThis.__p.body=${js('[인스타: @no.such | 없는 사진]\n[인스타: @no.such | 없는 사진]')};globalThis.__m=xp(W(),globalThis.__p,1)`);
 assert.equal((run('globalThis.__m').match(/연결된 게시물을 찾을 수 없어요/g)||[]).length,1);
 // 닫히지 않은 대괄호 태그는 원문 그대로 두고 오류가 나지 않는다
 run(`globalThis.__p.body=${js('오늘\n[인스타: 닫히지 않은 태그')};globalThis.__o=xp(W(),globalThis.__p,1)`);
 assert.match(run('globalThis.__o'),/\[인스타: 닫히지 않은 태그/);
});

test('커뮤니티·에타 상세에서도 [인스타:]·[인스타 DM:]·[커뮤:]·[유튜브:]·[에타:] 태그가 카드로 그려지고 에타 목록 미리보기에서는 대괄호가 사라진다',()=>{
 const {run}=fixture();
 run(`W().posts.find(p=>p.id==='cm1').body=${js('인스타 사진 보고 왔어요.\n[인스타: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]\n[커뮤: 야 아카이브 결혼했대]\n[인스타 DM: @siwoo.7 | 결혼 소식]\n[유튜브: 홈 개막전 하이라이트]\n끝.')};ui.tab='cm';ui.view={id:'cm1'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[(?:인스타|커뮤|유튜브)\s*:/);
 assert.match(cm,/epGoIg\('ig_siwoo'\)/);
 assert.match(cm,/epGoCm\('cm_wed'\)/);
 assert.match(cm,/epGoDm\('dm1:m1'\)/);
 assert.match(cm,/epGoYt\('yt1'\)/);
 assert.ok(cm.indexOf('인스타 사진 보고 왔어요.')<cm.indexOf('class=ep-card'));
 assert.ok(cm.indexOf('class=ep-card')<cm.indexOf('끝.'));
 // 에타 상세
 run(`W().posts.find(p=>p.id==='eta1').body=${js('[에타: 중간고사 기간 도서관 자리] 이거 봤어?\n[인스타: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]')};ui.tab='eta';ui.view={id:'eta1'};globalThis.__eta=etaView(W())`);
 const eta=run('globalThis.__eta');
 assert.doesNotMatch(eta,/\[인스타:/);
 assert.match(eta,/epGoEta\('eta1'\)/);
 assert.match(eta,/epGoIg\('ig_siwoo'\)/);
 // 에타 목록 미리보기에는 어떤 연결 태그의 대괄호도 남지 않는다
 run(`W().posts.find(p=>p.id==='eta1').body=${js('오늘도 만석이다.\n[인스타: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]\n[트위터: @moonlight_luna | 저 결혼했어요 ㅎㅎ]\n[기사: 없는 기사]')};globalThis.__row=etaRow(W(),W().posts.find(p=>p.id==='eta1'))`);
 const row=run('globalThis.__row');
 assert.ok(row.includes('오늘도 만석이다.'));
 assert.doesNotMatch(row,/\[(?:인스타|트위터|기사)/);
 assert.doesNotMatch(row,/\{\{/);
});

test('이야기(EP)에서도 [X:]·[커뮤:] 태그가 X 게시물 카드로 연결된다',()=>{
 const {run}=fixture();
 assert.equal(run(`resolveEpTags(W(),${js('[X: @moonlight_luna | 저 결혼했어요 ㅎㅎ]')})`),'{{x:x_moon}}');
 assert.equal(run(`resolveEpTags(W(),${js('[커뮤: 개막전 후기]')})`),'{{cm:cm1}}');
 const card=run(`epCard(W(),'x_moon',false,'x')`);
 assert.match(card,/X · 달빛 루나/);
 assert.match(card,/epGoX\('x_moon'\)/);
 assert.match(card,/트윗 보러 가기/);
 assert.equal(run(`JSON.stringify(epTokens('{{x:x_moon}}'))`),JSON.stringify([{id:'x_moon',platform:'x',line:0}]));
});

test('FULL_FORM_TEXT(v70)와 관리 탭 도움말에 X·커뮤니티·에타의 모든 연결 태그 카드 안내가 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v84 기준\)\]/);
 assert.ok(form.includes('X·커뮤니티·에타 본문에서도 [인스타: @아이디 | 키워드]'));
 for(const tag of ['[인스타: @아이디 | 키워드]','[인스스: @아이디 | 스토리 키워드]','[X: @아이디 | 키워드]','[커뮤니티: 글 제목]','[에타: 글 제목]','[유튜브: 영상 제목]','[유튜브 커뮤니티: 채널 | 키워드]','[인스타 DM: @아이디 | 메시지 키워드]','[기사: 기사 제목]'])assert.ok(form.includes(tag),tag);
 assert.ok(form.includes('연결된 게시물을 찾을 수 없어요'));
 const admin=run('adminView(W())');
 assert.ok(admin.includes('X·커뮤니티·에타 본문에서는'));
 assert.ok(admin.includes('[X: @아이디 | 키워드]'));
 assert.ok(admin.includes('[인스스: @아이디 | 스토리 키워드]'));
 assert.ok(admin.includes('연결된 게시물을 찾을 수 없어요'));
});

test('[Twitter: @gomdori | 쉽지 않더라구요]처럼 영문 플랫폼 별칭(대소문자 무관)과 짧은 두 단어 본문도 X 카드로 연결된다 — v68',()=>{
 const {run}=fixture();
 run(`W().posts.push({id:'x_dori',platform:'x',author:'gomdori',authorNick:'도리',body:'쉽지 않더라구요',time:30,comments:[],imgs:[],likes:2846,rt:186,views:48628});
 W().accounts.push({id:'gomdori',nick:'도리'});
 W().posts.push({id:'cm_dori',platform:'cm',author:'폭시스우승',title:'[루멘] 아렌팬들이 왜 도리한테 교육 부탁했는지 알겠다',body:${js('[Twitter: @gomdori | 쉽지 않더라구요]\n\n이도하씨 진짜 너무하십니다\n\n아내분 말씀 좀 들으세요')},imgs:[],comments:[],time:31,club:'루멘 폭시스'});`);
 // 영문 별칭은 대소문자 구분 없이 X(트위터) 태그로 읽히고 본문에서 사라진다
 for(const tag of ['[Twitter: @gomdori | 쉽지 않더라구요]','[TWITTER: @gomdori | 쉽지 않더라구요]','[twitter: @gomdori | 쉽지 않더라구요]','[X: @gomdori | 쉽지 않더라구요]','[x: @gomdori | 쉽지 않더라구요]','[tweet: @gomdori | 쉽지 않더라구요]']){
  const scan=JSON.parse(run(`JSON.stringify(socialTagScan(${js(tag)}))`));
  assert.equal(scan.tags.length,1,tag);
  assert.equal(scan.tags[0].plan,'x',tag);
  assert.equal(scan.text,'',tag);
 }
 // 짧은 두 단어 본문('쉽지 않더라구요')도 작성자 @gomdori의 X 글과 맞는다
 assert.equal(run(`epLinkPost(W(),'x','@gomdori | 쉽지 않더라구요',[])?.id`),'x_dori');
 run(`ui.tab='cm';ui.view={id:'cm_dori'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[Twitter:/);
 assert.match(cm,/class=ep-card /);
 assert.ok(cm.includes('X · 도리'),cm.slice(0,1200));
 assert.ok(cm.includes('쉽지 않더라구요'));
 assert.ok(cm.includes(`onclick="epGoX('x_dori')"`));
 assert.ok(cm.indexOf('class=ep-card')<cm.indexOf('이도하씨 진짜 너무하십니다'));
 // [X: ...]로 바꿔 저장해도 같은 카드로 바로 가는 링크가 된다
 run(`W().posts.find(p=>p.id==='cm_dori').body=${js('[X: @gomdori | 쉽지 않더라구요]\n\n이도하씨 진짜 너무하십니다')};globalThis.__cm2=cmView(W())`);
 const cm2=run('globalThis.__cm2');
 assert.doesNotMatch(cm2,/\[X:/);
 assert.match(cm2,/epGoX\('x_dori'\)/);
 assert.equal((cm2.match(/class=ep-card /g)||[]).length,1,cm2.slice(0,1200));
 // 인스타·유튜브 영문 별칭도 대소문자 무관하게 같은 플랫폼으로 읽힌다
 assert.equal(JSON.parse(run(`JSON.stringify(socialTagScan('[Instagram: @siwoo.7 | 오랜 시간 제 곁을 지켜준 사람]').tags[0])`)).plan,'ig');
 assert.equal(JSON.parse(run(`JSON.stringify(socialTagScan('[Insta: @siwoo.7 | 앞으로도 잘 부탁해요]').tags[0])`)).plan,'ig');
 assert.equal(JSON.parse(run(`JSON.stringify(socialTagScan('[YouTube: 홈 개막전 하이라이트]').tags[0])`)).plan,'yt');
});

test('상위 X 글이 없을 때 댓글·대댓글에서 [Twitter: @gomdori | 쉽지 않더라구요]를 찾아 원글 카드로 연다 — v68',()=>{
 const {run}=fixture();
 run(`W().posts.push({id:'x_dori_parent',platform:'x',author:'luna_archive',authorNick:'루나 아카이브',body:'오늘 경기 어떻게 보셨어요?',time:40,comments:[
  {a:'luna_fan',t:'역전승 최고였어요',re:-1,time:41},
  {a:'another',t:'그쵸 ㅋㅋ',re:0,time:42},
  {a:'gomdori',t:'쉽지 않더라구요',re:1,time:43}
 ],imgs:[],likes:120,rt:4,views:900});
 W().accounts.push({id:'gomdori',nick:'도리'});
 W().posts.push({id:'cm_dori2',platform:'cm',author:'폭시스우승',title:'[루멘] 아렌팬들이 왜 도리한테 교육 부탁했는지 알겠다',body:${js('[Twitter: @gomdori | 쉽지 않더라구요]\n\n이도하씨 진짜 너무하십니다\n\n아내분 말씀 좀 들으세요')},imgs:[],comments:[],time:44,club:'루멘 폭시스'});`);
 // 대댓글(re 사슬 깊이 2)에서 찾고, 원글 id를 돌려준다
 const hit=JSON.parse(run(`(()=>{const h=epLinkPost(W(),'x','@gomdori | 쉽지 않더라구요',[]);return JSON.stringify(h?{id:h.id,post:h.post&&h.post.id,comment:h.comment&&h.comment.t,ci:h.commentIndex,depth:h.depth}:null)})()`));
 assert.deepEqual(hit,{id:'x_dori_parent',post:'x_dori_parent',comment:'쉽지 않더라구요',ci:2,depth:2});
 // 커뮤니티 상세: 답글 표시 카드에 작성자·답글 배지·댓글 글이 보이고, 누르면 원글 X 트윗으로 간다
 run(`ui.tab='cm';ui.view={id:'cm_dori2'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[Twitter:/);
 assert.match(cm,/class="ep-card ep-card-reply"/);
 assert.ok(cm.includes('<span class=ep-tag-reply>답글</span>'));
 assert.ok(cm.includes('@gomdori'));
 assert.ok(cm.includes('도리'));
 assert.ok(cm.includes('<b class=ep-card-title>쉽지 않더라구요</b>'));
 assert.ok(cm.includes(`onclick="epGoX('x_dori_parent')"`));
 assert.ok(cm.indexOf('class="ep-card ep-card-reply"')<cm.indexOf('이도하씨 진짜 너무하십니다'));
 // 카드를 누르면 댓글이 달린 원글 X 게시물 상세가 열린다
 run(`epGoX('x_dori_parent')`);
 assert.equal(run('ui.tab'),'x');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'post',id:'x_dori_parent'});
 // 이야기·카드 토큰도 답글 위치(:c2)를 기억한다
 assert.equal(run(`resolveEpTags(W(),${js('[Twitter: @gomdori | 쉽지 않더라구요]')})`),'{{x:x_dori_parent:c2}}');
 const card=run(`epCard(W(),'x_dori_parent:c2',false,'x')`);
 assert.match(card,/ep-card-reply/);
 assert.match(card,/epGoX\('x_dori_parent'\)/);
 assert.ok(card.includes('쉽지 않더라구요'));
 // X 타임라인 인라인 카드도 같다
 run(`globalThis.__p={id:'x_src',platform:'x',author:'luna_archive',body:${js('이거 봐\n[Twitter: @gomdori | 쉽지 않더라구요]')},time:45,comments:[],imgs:[],likes:1,rt:0};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const h=run('globalThis.__h');
 assert.match(h,/ep-card-reply/);
 assert.ok(h.includes(`onclick="event.stopPropagation();epGoX('x_dori_parent')"`));
});

test('상위 글이 있으면 댓글보다 상위 글을 먼저 고른다 — v68',()=>{
 const {run}=fixture();
 run(`W().posts.push(
  {id:'x_top',platform:'x',author:'gomdori',authorNick:'도리',body:'쉽지 않더라구요',time:50,comments:[],imgs:[],likes:10,rt:1,views:50},
  {id:'x_with_reply',platform:'x',author:'luna_archive',body:'다른 얘기',time:51,comments:[{a:'gomdori',t:'쉽지 않더라구요',re:-1,time:52}],imgs:[],likes:1,rt:0,views:5});`);
 const hit=JSON.parse(run(`(()=>{const h=epLinkPost(W(),'x','@gomdori | 쉽지 않더라구요',[]);return JSON.stringify(h?{id:h.id,comment:!!h.comment}:null)})()`));
 assert.deepEqual(hit,{id:'x_top',comment:false});
 assert.equal(run(`resolveEpTags(W(),${js('[X: @gomdori | 쉽지 않더라구요]')})`),'{{x:x_top}}');
});

test('댓글 매칭에서도 흔한 말(EP_LINK_STOP)만 있는 태그는 엉뚱한 답글에 붙지 않는다 — v68',()=>{
 const {run}=fixture();
 run(`W().posts.push(
  {id:'x_parent2',platform:'x',author:'luna_archive',body:'오늘도 화이팅',time:60,comments:[{a:'gomdori',t:'제가 그랬어요 진짜 너무 오늘',re:-1,time:61},{a:'gomdori',t:'쉽지 않더라구요',re:0,time:62}],imgs:[],likes:1,rt:0,views:5},
  {id:'cm_sw',platform:'cm',author:'폭시스우승',title:'흔한 말 태그',body:${js('[Twitter: @gomdori | 제가]')},imgs:[],comments:[],time:63,club:'루멘 폭시스'});`);
 assert.equal(run(`epLinkPost(W(),'x','@gomdori | 제가',[])`),null);
 assert.equal(run(`epLinkComment(W(),'x','@gomdori | 제가',[])`),null);
 assert.equal(run(`epLinkComment(W(),'x','@gomdori | 오늘 너무 진짜',[])`),null);
 // 뜻 있는 말이 들어가면 그 답글을 찾는다
 assert.equal(run(`epLinkPost(W(),'x','@gomdori | 쉽지 않더라구요',[])?.commentIndex`),1);
 // 커뮤니티 상세에서는 엉뚱한 답글 카드가 붙지 않고 원문이 그대로 남는다
 run(`ui.tab='cm';ui.view={id:'cm_sw'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/ep-card-reply/);
 assert.doesNotMatch(cm,/epGoX\('x_parent2'\)/);
 assert.ok(cm.includes('[Twitter: @gomdori | 제가]'));
 // X 타임라인에서는 엉뚱한 답글 카드 대신 찾지 못했다는 안내 카드가 된다
 run(`globalThis.__p={id:'x_src2',platform:'x',author:'luna_archive',body:${js('흔한 말만\n[Twitter: @gomdori | 제가]')},time:64,comments:[],imgs:[],likes:1,rt:0};globalThis.__h=xp(W(),globalThis.__p,1)`);
 const h=run('globalThis.__h');
 assert.match(h,/연결된 게시물을 찾을 수 없어요/);
 assert.doesNotMatch(h,/ep-card-reply/);
 assert.doesNotMatch(h,/epGoX\('x_parent2'\)/);
});
