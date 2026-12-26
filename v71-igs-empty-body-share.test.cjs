const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v71 — 멘트 없이 [이미지 1: 장면 묘사]만 있는 인스타 스토리(인스스) 공유·연결 수정
// 인스스는 본문이 비어 있어도 장면 묘사(p.imgs[].desc)나 계정(@아이디)으로 연결돼야 하고,
// 카드가 빈 상자/‘내용 없음’이 아니라 묘사·썸네일·‘스토리 사진’을 보여 줘야 한다.
const POSTS=[
 // 멘트 없이 이미지 슬롯의 장면 묘사만 있는 스토리(사진은 아직 업로드 전)
 {id:'st_desc',platform:'igs',author:'cafe_daily',body:'',time:1000,likes:5,comments:[],
  imgs:[{n:1,desc:'카페 창가 딸기라떼 사진',cap:'',img:null}]},
 // 같은 계정의 다른 스토리(실제 업로드 이미지가 있는 경우)
 {id:'st_desc2',platform:'igs',author:'cafe_daily',body:'',time:1100,likes:2,comments:[],
  imgs:[{n:1,desc:'비 오는 날 우산 사진',cap:'',img:'stimg'}]},
 // 본문이 있는 스토리와, 같은 말이 묘사에만 있는 더 새 스토리(본문 우선 확인용)
 {id:'st_body',platform:'igs',author:'quote_daily',body:'오늘도 창가에서 커피 한 잔',time:1200,likes:1,comments:[],
  imgs:[{n:1,desc:'커피와 창가 풍경',cap:'',img:null}]},
 {id:'st_desc3',platform:'igs',author:'quote_daily',body:'',time:1300,likes:1,comments:[],
  imgs:[{n:1,desc:'커피와 창가 풍경',cap:'',img:null}]},
 // 이미지 슬롯만 있고 설명도 없는 스토리
 {id:'st_slot',platform:'igs',author:'empty_daily',body:'',time:1350,likes:0,comments:[],
  imgs:[{n:1,desc:'',cap:'',img:null}]},
 // 이미지도 설명도 없는 완전히 빈 스토리 두 개(계정만으로 연결하면 최신 것을 고른다)
 {id:'st_empty_old',platform:'igs',author:'empty_daily',body:'',time:1400,likes:0,comments:[],imgs:[]},
 {id:'st_empty_new',platform:'igs',author:'empty_daily',body:'',time:1500,likes:0,comments:[],imgs:[]},
 // 혼자만 있는 빈 스토리
 {id:'st_solo',platform:'igs',author:'solo_daily',body:'',time:1450,likes:0,comments:[],imgs:[]},
 // 멘트가 있는 스토리들은 기존 그대로
 {id:'st_memo',platform:'igs',author:'memo_daily',body:'오늘 경기 끝!',time:1600,likes:3,comments:[],
  imgs:[{n:1,desc:'경기장',cap:'',img:null}]},
 {id:'st_cap',platform:'igs',author:'cap_daily',body:'',time:1700,likes:4,comments:[],
  imgs:[{n:1,desc:'장면 묘사만',cap:'스토리 캡션 글',img:null}]},
 {id:'st_mumu',platform:'igs',author:'mumu_daily',body:'',time:1750,likes:9,comments:[],
  imgs:[{n:1,desc:'배경 묘사',cap:'',img:null}],mumu:{kind:'prompt',title:'무엇이든 물어보세요'}},
 // 일반 인스타 피드(ig)는 장면 묘사를 검색에 쓰지 않는 기존 규칙 그대로
 {id:'ig_desc_only',platform:'ig',author:'cafe_daily',body:'',time:1800,likes:9,comments:[],
  imgs:[{n:1,desc:'카페 창가 딸기라떼 사진',cap:'',img:null}]},
 {id:'ig_cap',platform:'ig',author:'cap_daily',body:'',time:1900,likes:3,comments:[],
  imgs:[{n:1,desc:'설명은 검색용',cap:'캡션으로 찾는 글',img:null}]},
 {id:'ig_empty',platform:'ig',author:'solo_daily',body:'',time:1950,likes:0,comments:[],imgs:[]},
 // 인스스 태그를 넣은 X·커뮤니티·에타 글
 {id:'cm_ref',platform:'cm',author:'아렌팬',authorNick:'아렌팬',title:'[루나] 카페 스토리',club:'루나 래빗츠',
  body:'[인스스: @cafe_daily | 카페 창가 딸기라떼]\n\n이거 봤어?',imgs:[],comments:[],time:2000},
 {id:'cm_acct',platform:'cm',author:'아렌팬',authorNick:'아렌팬',title:'[루나] 빈 스토리 계정 연결',club:'루나 래빗츠',
  body:'[인스스: @empty_daily]\n\n이 계정 스토리 봐',imgs:[],comments:[],time:2010},
 {id:'x_ref',platform:'x',author:'fan_x',authorNick:'팬엑스',
  body:'오늘 카페 스토리\n[인스스: @cafe_daily | 카페 창가 딸기라떼]\n[인스스: @empty_daily]',
  time:2020,comments:[],imgs:[],likes:10,rt:1,views:100},
 {id:'eta_ref',platform:'eta',author:'익명',title:'카페 창가 스토리',board:'자유게시판',
  body:'이거 봤어?\n[인스스: @cafe_daily | 카페 창가 딸기라떼]',likes:12,scrap:3,time:2030,comments:[],imgs:[]}
];

function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];rendered=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[
  {id:'cafe_daily',nick:'카페 데일리',emoji:'☕',verified:false,club:'',followers:10},
  {id:'empty_daily',nick:'빈 스토리',emoji:'🌙',verified:false,club:'',followers:10},
  {id:'solo_daily',nick:'혼자',emoji:'⭐',verified:false,club:'',followers:10},
  {id:'quote_daily',nick:'본문 우선',emoji:'📷',verified:false,club:'',followers:10},
  {id:'memo_daily',nick:'메모',emoji:'⚾',verified:false,club:'',followers:10},
  {id:'cap_daily',nick:'캡션',emoji:'🌷',verified:false,club:'',followers:10},
  {id:'mumu_daily',nick:'무물',emoji:'❓',verified:false,club:'',followers:10},
  {id:'fan_x',nick:'팬엑스',emoji:'🐻',verified:false,club:'',followers:10}
 ],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}]};
IMG.stimg='data:image/png;base64,AAA';
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
save=async()=>{};render=()=>{rendered.push(1)};ui.tab='x';ui.view=null;ui.story=null;`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field};
}
const js=value=>JSON.stringify(value);
const link=(run,platform,q)=>JSON.parse(run(`JSON.stringify((()=>{const h=epLinkPost(W(),${js(platform)},${js(q)},[]);return h?{id:h.id,comment:!!h.comment}:null})())`));

test('멘트 없이 [이미지 1: 장면 묘사]만 있는 인스스가 일괄 등록에서 막히지 않고 저장된다',()=>{
 const {run}=fixture();
 const block='@: Instagram Story | pipi_daily\n**작성일** 2026-12-24 21:00\n[이미지 1: 카페 창가 딸기라떼 사진]';
 const p=JSON.parse(run(`JSON.stringify(parse(${js(block)}))`));
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'igs');
 assert.equal(p.author,'pipi_daily');
 assert.equal(p.body,'');
 assert.deepEqual(JSON.parse(run(`JSON.stringify(parse(${js(block)}).imgs)`)),[{n:1,desc:'카페 창가 딸기라떼 사진',cap:'',img:null}]);
 // 이미지 슬롯이 있으므로 ‘본문이 비어 있습니다’ 경고도 나오지 않는다
 assert.deepEqual(JSON.parse(run(`JSON.stringify(parse(${js(block)}).warns||[])`)),[]);
 // 미리보기에서는 ‘사진 1장’ 대신 장면 묘사가 보인다
 run(`ui.pv={blocks:[${js(block)}]};globalThis.__pv=pvHtml(W())`);
 const pv=run('globalThis.__pv');
 assert.ok(pv.includes('카페 창가 딸기라떼 사진'),pv.slice(0,1200));
 assert.ok(!pv.includes('내용 없음'));
 // 일괄 등록으로 저장된다
 const res=JSON.parse(run(`(()=>{const u=reg(W(),[${js(block)}],Date.now(),'t');return JSON.stringify({ids:u.ids.length,errors:u.errors||[]})})()`));
 assert.equal(res.ids,1);
 assert.deepEqual(res.errors,[]);
});

test('인스스는 장면 묘사(imgs[].desc)로 [인스스: @아이디 | 묘사]·[인스스: 묘사]가 연결된다 — v71',()=>{
 const {run}=fixture();
 assert.equal(link(run,'igs','@cafe_daily | 카페 창가 딸기라떼')?.id,'st_desc');
 assert.equal(link(run,'igs','@cafe_daily | 창가 딸기라떼')?.id,'st_desc');
 assert.equal(link(run,'igs','cafe_daily | 카페 창가 딸기라떼 사진')?.id,'st_desc');
 assert.equal(link(run,'igs','카페 창가 딸기라떼')?.id,'st_desc'); // 계정 없이 묘사만
 assert.equal(link(run,'igs','딸기라떼 사진')?.id,'st_desc');
 // 띄어쓰기가 달라도 같은 말로 찾는다
 assert.equal(link(run,'igs','@cafe_daily | 카페창가 딸기라떼')?.id,'st_desc');
 // 계정만 적어도 연결된다
 assert.equal(link(run,'igs','@cafe_daily')?.id,'st_desc2'); // 같은 계정이면 최신 스토리
 assert.equal(link(run,'igs','cafe_daily')?.id,'st_desc2');
 // 연결되는 글이 없을 때만 실패한다
 assert.equal(link(run,'igs','@cafe_daily | 없는 장면'),null);
 // 이야기 본문의 태그도 카드 토큰이 된다
 assert.equal(run(`resolveEpTags(W(),${js('[인스스: @cafe_daily | 카페 창가 딸기라떼]')})`),'{{igs:st_desc}}');
 assert.equal(run(`resolveEpTags(W(),${js('[인스스: 카페 창가 딸기라떼]')})`),'{{igs:st_desc}}');
 assert.equal(run(`resolveEpTags(W(),${js('[인스스: @cafe_daily]')})`),'{{igs:st_desc2}}');
 const hit=JSON.parse(run(`JSON.stringify(socialTagLookup(W(),'igs','@cafe_daily | 카페 창가 딸기라떼',[]))`));
 assert.equal(hit.platform,'igs');
 assert.equal(hit.post.id,'st_desc');
});

test('본문·캡션·무물을 먼저 찾고, 없을 때만 장면 묘사를 본다(본문 우선) — v71',()=>{
 const {run}=fixture();
 // quote_daily: st_body(본문 ‘오늘도 창가에서 커피 한 잔’)가 st_desc3(묘사 ‘커피와 창가 풍경’)보다 오래됐지만
 // 본문에 ‘커피’가 있어 먼저 고른다(묘사는 본문·캡션·무물에서 못 찾았을 때만).
 assert.equal(link(run,'igs','@quote_daily | 커피')?.id,'st_body');
 // 본문·캡션에는 없고 묘사에만 있는 말은 묘사로 찾는다
 assert.equal(link(run,'igs','@quote_daily | 창가 풍경')?.id,'st_desc3');
 // 캡션만 있는 스토리는 기존처럼 캡션으로 찾고, 묘사만으로는 캡션 글을 가로채지 않는다
 assert.equal(link(run,'igs','@cap_daily | 스토리 캡션 글')?.id,'st_cap');
 assert.equal(link(run,'igs','@cap_daily | 장면 묘사만')?.id,'st_cap'); // 묘사 폴백으로도 같은 스토리
 // 무물 스토리는 무물 제목으로 찾는다
 assert.equal(link(run,'igs','@mumu_daily | 무엇이든 물어보세요')?.id,'st_mumu');
});

test('일반 인스타 피드(ig)는 장면 묘사를 캡션 검색에 섞지 않는 기존 규칙을 지킨다 — v71',()=>{
 const {run}=fixture();
 // ig_desc_only는 묘사만 있고 캡션·본문이 없으므로 찾지 못한다
 assert.equal(link(run,'ig','@cafe_daily | 카페 창가 딸기라떼'),null);
 assert.equal(link(run,'ig','카페 창가 딸기라떼'),null);
 // 캡션은 기존처럼 찾는다
 assert.equal(link(run,'ig','@cap_daily | 캡션으로 찾는 글')?.id,'ig_cap');
 assert.equal(link(run,'ig','@cap_daily | 설명은 검색용'),null);
 // 카드 제목도 ig는 기존 그대로(묘사가 아니라 사진 수)
 const igCard=run(`epCard(W(),'ig_desc_only',false,'ig')`);
 assert.match(igCard,/<b class=ep-card-title>사진 1장<\/b>/);
 assert.doesNotMatch(igCard,/카페 창가 딸기라떼 사진/);
 assert.match(run(`epCard(W(),'ig_empty',false,'ig')`),/<b class=ep-card-title>내용 없음<\/b>/);
});

test('이미지도 설명도 없는 빈 인스스(또는 슬롯만 있는 스토리)도 [인스스: @아이디]로 연결되고, 여러 개면 최신 것을 고른다',()=>{
 const {run}=fixture();
 assert.equal(link(run,'igs','@empty_daily')?.id,'st_empty_new');
 assert.equal(link(run,'igs','empty_daily')?.id,'st_empty_new');
 assert.equal(link(run,'igs','@solo_daily')?.id,'st_solo');
 assert.equal(run(`resolveEpTags(W(),${js('[인스스: @empty_daily]')})`),'{{igs:st_empty_new}}');
 // 슬롯만 있는 스토리도 계정으로 연결되고, 슬롯 설명이 비었으면 묘사 매칭은 없다
 assert.equal(link(run,'igs','@empty_daily | 아무 말'),null);
 assert.ok(run(`W().posts.find(p=>p.id==='st_slot').imgs.length===1`));
 assert.equal(JSON.parse(run(`JSON.stringify(socialTagLookup(W(),'igs','@empty_daily',[]))`)).post.id,'st_empty_new');
});

test('카드: 멘트 없는 인스스는 장면 묘사·썸네일·‘스토리 사진’을 보여 주고, 멘트가 있으면 기존과 같다 — v71',()=>{
 const {run}=fixture();
 const card=id=>run(`epCard(W(),'${id}',false,'igs')`);
 // 사진은 아직 없고 장면 묘사만 → 묘사가 제목으로 보인다
 const desc=card('st_desc');
 assert.match(desc,/<b class=ep-card-title>카페 창가 딸기라떼 사진<\/b>/);
 assert.doesNotMatch(desc,/ep-card-thumb/);
 assert.doesNotMatch(desc,/내용 없음/);
 assert.match(desc,/인스타 스토리 · @cafe_daily/);
 assert.match(desc,/epGoIgs\('st_desc'\)/);
 assert.match(desc,/스토리 보러 가기/);
 // 실제 업로드된 이미지가 있으면 썸네일이 보인다
 const img=card('st_desc2');
 assert.match(img,/class=ep-card-thumb src="data:image\/png;base64,AAA"/);
 assert.match(img,/<b class=ep-card-title>비 오는 날 우산 사진<\/b>/);
 // 이미지도 설명도 없으면 ‘스토리 사진’으로 남고 ‘내용 없음’이 아니다
 const empty=card('st_empty_new');
 assert.match(empty,/<b class=ep-card-title>스토리 사진<\/b>/);
 assert.doesNotMatch(empty,/내용 없음/);
 assert.match(empty,/epGoIgs\('st_empty_new'\)/);
 const slot=card('st_slot');
 assert.match(slot,/<b class=ep-card-title>스토리 사진<\/b>/);
 // 멘트(본문·캡션·무물)가 있는 인스스는 기존 그대로
 assert.match(card('st_memo'),/<b class=ep-card-title>오늘 경기 끝!<\/b>/);
 assert.match(card('st_cap'),/<b class=ep-card-title>스토리 캡션 글<\/b>/);
 assert.match(card('st_mumu'),/<b class=ep-card-title>\[무물\] 무엇이든 물어보세요<\/b>/);
 // 삽입 피커·이야기 카드 목록도 같은 미리보기 글을 쓴다
 assert.match(run(`epPickItem(W().posts.find(p=>p.id==='st_desc'))`),/<span>카페 창가 딸기라떼 사진<\/span>/);
 assert.match(run(`epPickItem(W().posts.find(p=>p.id==='st_empty_new'))`),/<span>스토리 사진<\/span>/);
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:${js('@: 본문\n\n{{igs:st_desc}}\n\n{{igs:st_empty_new}}')}}`);
 const list=run('epCardsHtml(W())');
 assert.ok(list.includes('@cafe_daily · 카페 창가 딸기라떼 사진'),list.slice(0,1200));
 assert.ok(list.includes('@empty_daily · 스토리 사진'),list.slice(0,1200));
 assert.ok(!list.includes('내용 없음'));
});

test('X·커뮤니티·에타 본문의 [인스스: @아이디 | 장면 묘사]·[인스스: @아이디]가 카드로 바뀌고 누르면 해당 스토리로 간다 — v71',()=>{
 const {run}=fixture();
 // X 타임라인: 장면 묘사로 찾은 카드 + 계정만으로 찾은 빈 스토리 카드
 run(`ui.tab='x';ui.view=null;globalThis.__tl=xView(W())`);
 const tl=run('globalThis.__tl');
 assert.doesNotMatch(tl,/\[인스스:/);
 assert.ok(!tl.includes('연결된 게시물을 찾을 수 없어요'),tl.slice(0,2000));
 assert.ok(tl.includes(`onclick="event.stopPropagation();epGoIgs('st_desc')"`),tl.slice(0,2500));
 assert.ok(tl.includes(`onclick="event.stopPropagation();epGoIgs('st_empty_new')"`));
 assert.ok(tl.includes('<b class=ep-card-title>카페 창가 딸기라떼 사진</b>'));
 assert.ok(tl.includes('<b class=ep-card-title>스토리 사진</b>'));
 // 커뮤니티 상세
 run(`ui.tab='cm';ui.view={id:'cm_ref'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[인스스:/);
 assert.ok(!cm.includes('연결된 게시물을 찾을 수 없어요'));
 assert.match(cm,/class=ep-card /);
 assert.ok(cm.includes(`onclick="epGoIgs('st_desc')"`),cm.slice(0,1500));
 assert.ok(cm.includes('카페 창가 딸기라떼 사진'));
 assert.ok(cm.includes('이거 봤어?'));
 // 커뮤니티 상세: 계정만 적은 태그는 빈 스토리로
 run(`ui.tab='cm';ui.view={id:'cm_acct'};globalThis.__cm2=cmView(W())`);
 const cm2=run('globalThis.__cm2');
 assert.ok(cm2.includes(`onclick="epGoIgs('st_empty_new')"`),cm2.slice(0,1500));
 assert.ok(cm2.includes('스토리 사진'));
 // 에타 상세
 run(`ui.tab='eta';ui.view={id:'eta_ref'};globalThis.__eta=etaView(W())`);
 const eta=run('globalThis.__eta');
 assert.doesNotMatch(eta,/\[인스스:/);
 assert.ok(!eta.includes('연결된 게시물을 찾을 수 없어요'));
 assert.ok(eta.includes(`onclick="epGoIgs('st_desc')"`),eta.slice(0,1500));
 assert.ok(eta.includes('카페 창가 딸기라떼 사진'));
 // 카드를 누르면(epGoIgs) 그 스토리가 열린다: cafe_daily 스토리 [st_desc2(최신), st_desc]
 run(`epGoIgs('st_desc')`);
 assert.equal(run('ui.story.a'),'cafe_daily');
 const opened=JSON.parse(run(`(()=>{const ss=igStories(W(),ui.story.a),s=ss[ui.story.i];return JSON.stringify({i:ui.story.i,id:s.id,desc:s.imgs[0].desc,body:s.body})})()`));
 assert.equal(opened.id,'st_desc');
 assert.equal(opened.desc,'카페 창가 딸기라떼 사진');
 assert.equal(opened.body,'');
 assert.equal(run('W().seen.st_desc'),1); // 읽음 처리도 그 스토리에 찍힌다
 run(`epGoIgs('st_empty_new')`);
 assert.equal(run('ui.story.a'),'empty_daily');
 const emptyOpened=JSON.parse(run(`(()=>{const ss=igStories(W(),ui.story.a),s=ss[ui.story.i];return JSON.stringify({i:ui.story.i,id:s.id})})()`));
 assert.equal(emptyOpened.id,'st_empty_new');
});

test('한 번에 붙여넣은 인스스와 그 스토리를 가리키는 커뮤니티 글·이야기도 같은 배치에서 바로 연결된다 — v71',()=>{
 const {run}=fixture();
 const src=[
  '@: Instagram Story | new_story',
  '**작성일** 2026-12-24 21:00',
  '[이미지 1: 카페 창가 딸기라떼 사진]',
  '',
  '---',
  '',
  '@: **커뮤니티**',
  '',
  '**카페 스토리 공유**',
  '',
  '작성자 | **루나팬**',
  '',
  '[인스스: @new_story | 카페 창가 딸기라떼]',
  '',
  '---',
  '',
  'EP.01 | 카페 스토리',
  '2026-12-24 · 서울',
  '',
  '@: 나레이션',
  '[인스스: @new_story | 카페 창가 딸기라떼]'
 ].join('\n');
 const out=JSON.parse(run(`(()=>{const r=reg(W(),splitBlocks(${js(src)}),postNow(W()),'t');const st=W().posts.find(p=>p.platform==='igs'&&p.author==='new_story');const cm=W().posts.find(p=>p.title==='카페 스토리 공유');const ep=(W().episodes||[]).find(e=>e.title==='카페 스토리');return JSON.stringify({ids:r.ids.length,errors:r.errors||[],st:st&&{id:st.id,body:st.body,desc:st.imgs[0].desc},cmId:cm&&cm.id,cmBody:cm&&cm.body,epBody:ep&&ep.body})})()`));
 assert.equal(out.ids,3);
 assert.deepEqual(out.errors,[]);
 assert.equal(out.st.body,'');
 assert.equal(out.st.desc,'카페 창가 딸기라떼 사진');
 // 이야기(EP)는 등록할 때 카드 토큰으로 바뀐다
 assert.equal(out.epBody,'@: 나레이션\n{{igs:'+out.st.id+'}}');
 // 커뮤니티 글은 원문을 보존하고 그릴 때 카드로 찾는다(같은 배치의 스토리도 바로 찾는다)
 assert.equal(out.cmBody,'[인스스: @new_story | 카페 창가 딸기라떼]');
 run(`ui.tab='cm';ui.view={id:'${out.cmId}'};globalThis.__cm=cmView(W())`);
 const cm=run('globalThis.__cm');
 assert.doesNotMatch(cm,/\[인스스:/);
 assert.ok(!cm.includes('연결된 게시물을 찾을 수 없어요'));
 assert.ok(cm.includes(`onclick="epGoIgs('${out.st.id}')"`),cm.slice(0,1500));
 assert.ok(cm.includes('카페 창가 딸기라떼 사진'));
 // 스토리 자체도 장면 묘사 제목의 카드로 그려진다
 assert.match(run(`epCard(W(),'${out.st.id}',false,'igs')`),/<b class=ep-card-title>카페 창가 딸기라떼 사진<\/b>/);
});

test('새 게시물(+)에서도 멘트 없이 [이미지 1: 설명]만 있는 인스스와 빈 인스스를 만들 수 있다 — v71',()=>{
 const {run,field}=fixture();
 const before=run('W().posts.length');
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'[이미지 1: 카페 창가 딸기라떼 사진]',n_tm:'2026-12-24 21:10',n_new:'plus_daily',n_acc:'',n_newnick:'플러스',n_mk:'',n_mt:'',n_mq:'',n_mqa:'',n_ma:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 let posts=JSON.parse(run('JSON.stringify(W().posts)'));
 assert.equal(posts.length,before+1);
 let p=posts.find(x=>x.author==='plus_daily');
 assert.ok(p);
 assert.equal(p.platform,'igs');
 assert.equal(p.body,'');
 assert.equal(p.imgs[0].desc,'카페 창가 딸기라떼 사진');
 assert.match(run(`epCard(W(),'${p.id}',false,'igs')`),/<b class=ep-card-title>카페 창가 딸기라떼 사진<\/b>/);
 // 본문을 완전히 비워도 인스스는 막히지 않는다(사진은 수정 화면에서 추가)
 for(const [id,v] of Object.entries({n_pl:'igs',n_body:'',n_tm:'2026-12-24 21:20',n_new:'plus_empty',n_acc:'',n_newnick:'',n_mk:'',n_mt:'',n_mq:'',n_mqa:'',n_ma:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'igs'};npSave()`);
 posts=JSON.parse(run('JSON.stringify(W().posts)'));
 p=posts.find(x=>x.author==='plus_empty');
 assert.ok(p,'빈 인스스도 만들어져야 해요');
 assert.equal(p.body,'');
 assert.equal(p.imgs.length,0);
 assert.match(run(`epCard(W(),'${p.id}',false,'igs')`),/<b class=ep-card-title>스토리 사진<\/b>/);
 // 다른 플랫폼의 빈 본문은 기존처럼 등록되지 않는다
 const count=posts.length;
 for(const [id,v] of Object.entries({n_pl:'ig',n_body:'',n_tm:'2026-12-24 21:30',n_new:'plus_ig',n_acc:'',n_newnick:'',n_xqk:'',n_xqb:'',n_xqq:'',n_xqa:'',n_xqr:'',n_q:''}))field(id,v);
 run(`ui.np={pl:'ig'};npSave()`);
 assert.equal(run('W().posts.length'),count);
});

test('전체 양식(v72)에 인스스 장면 묘사 연결·미리보기 안내가 들어 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v84 기준\)\]/);
 assert.ok(form.includes('인스스 미리보기'));
 assert.ok(form.includes('[인스스: @아이디 | 장면 묘사]'));
 assert.ok(form.includes('스토리 사진'));
});
