const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const timers=[];let tid=0;
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  setTimeout(fn,ms){const id=++tid;timers.push({id,fn,ms});return id},clearTimeout(){},
  viewState:{clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'cm1',platform:'cm',author:'하늘',title:'청포도 얘기',club:'루나 래빗츠',body:'어제 청포도를 먹었다.',views:1,comments:[],time:5},
  {id:'ig1',platform:'ig',author:'seoa.daily',body:'청포도 사진 올려요',imgs:[],likes:1,comments:[],time:6}
 ],accounts:[
  {id:'taegyeom.17',nick:'태겸',emoji:'🍇',bio:'',type:'',verified:false,club:'',followers:0,following:0},
  {id:'seoa.daily',nick:'서아',emoji:'🌷',bio:'',type:'',verified:false,club:'',followers:0,following:0},
  {id:'chadoyoon31',nick:'도윤',emoji:'⚾',bio:'',type:'',verified:false,club:'',followers:0,following:0},
  {id:'eunho.k',nick:'은호',emoji:'🐰',bio:'',type:'',verified:false,club:'',followers:0,following:0}
 ],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],msPress:[],last:{},
 episodes:[{id:'ep1',no:'01',title:'청포도',date:'2026-12-21',place:'',body:'@: 이야기',createdAt:1,updatedAt:1}],
 dms:[
  {id:'dmA',members:['taegyeom.17','seoa.daily'],msgs:[
   {id:'m1',from:'taegyeom.17',text:'이따 저녁에 뭐 먹을래?',time:1766200000000},
   {id:'m2',from:'seoa.daily',text:'여보 청포도 먹을 수 있을 것 같아?',time:1766200060000},
   {id:'m3',from:'taegyeom.17',text:'청포도 좋아 🍇',time:1766200120000}
  ]},
  {id:'dmB',members:['seoa.daily','chadoyoon31'],msgs:[
   {id:'b1',from:'seoa.daily',text:'경기 끝나고 어디 갔어?',time:1766300000000},
   {id:'b2',from:'chadoyoon31',text:'라운지에서 기다리는 중',time:1766300060000}
  ]},
  {id:'dmC',members:['taegyeom.17','chadoyoon31'],msgs:[
   {id:'c1',from:'chadoyoon31',text:'사진 보내줘 [이미지 1: 청포도 사진]',time:1766400000000}
  ]},
  {id:'dmD',members:['eunho.k','seoa.daily'],msgs:[
   {id:'d1',from:'eunho.k',text:'여보, 청포도 먹을 수 있을 것 같아?',time:1766100000000}
  ]}
 ]}]};
 save=async()=>{};render=()=>{};ui.tab='story';ui.view=null;ui.epBack=null;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,elements,field,timers};
}
const KEY='여보 청포도 먹을 수 있을 것 같아?';

test('사용자 예시 [인스타 DM: @taegyeom.17 | 여보 청포도 먹을 수 있을 것 같아?]가 DM 대화방·메시지 토큰으로 바뀐다',()=>{
 const {run}=fixture();
 const body=`[인스타 DM: @taegyeom.17 | ${KEY}]`;
 const out=run(`resolveEpTags(W(),${JSON.stringify(body)})`);
 assert.equal(out,'{{dm:dmA:m2}}');
 const m=JSON.parse(run(`JSON.stringify(epTokenMatch(${JSON.stringify(out)}).slice(1))`));
 assert.deepEqual(m,['dm','dmA:m2']);
});

test('대소문자·공백·별칭([인스타DM:], [디엠:], [Instagram DM:])과 꺾쇠 밖 표기를 모두 읽는다',()=>{
 const {run}=fixture();
 for(const tag of [
  `[인스타DM: @taegyeom.17 | ${KEY}]`,
  `[인스타  DM :  @TAEGYEOM.17  |  ${KEY}]`,
  `[인스타그램 DM: @taegyeom.17 | ${KEY}]`,
  `[Instagram DM: @taegyeom.17 | ${KEY}]`,
  `[디엠: @taegyeom.17 | ${KEY}]`,
  `[DM: @taegyeom.17 | ${KEY}]`,
  `[인스타 메시지: @taegyeom.17 | ${KEY}]`,
  `인스타 DM | @taegyeom.17 | ${KEY}`,
  `DM: @taegyeom.17 | ${KEY}`
 ]){
  assert.equal(run(`resolveEpTags(W(),${JSON.stringify(tag)})`),'{{dm:dmA:m2}}',tag);
 }
});

test('여러 계정(@계정1, @계정2)이 함께 있는 대화방을 우선 찾고 키워드 메시지를 고른다',()=>{
 const {run}=fixture();
 const both=run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @taegyeom.17, @seoa.daily | 청포도]')})`);
 assert.match(both,/^\{\{dm:dmA:m[23]\}\}$/,both);
 // 두 계정이 들어간 방의 키워드 메시지를 고른다(dmA latest match m3).
 assert.equal(both,'{{dm:dmA:m3}}');
 // 두 계정이 모두 있는 방이 없으면 한 명이라도 있는 방에서 찾는다.
 const one=run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @seoa.daily, @ghost.user | 라운지]')})`);
 assert.equal(one,'{{dm:dmB:b2}}');
});

test('키워드가 없거나 맞는 메시지가 없으면 그 참여자의 최신 DM 방을 고르고, 방도 없으면 원문을 남긴다',()=>{
 const {run}=fixture();
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @taegyeom.17]')})`),'{{dm:dmC}}');
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[디엠: @taegyeom.17 | 없는 말]')})`),'{{dm:dmC}}');
 // 계정 닉네임으로도 찾는다.
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify(`[인스타 DM: @태겸 | ${KEY}]`)})`),'{{dm:dmA:m2}}');
 // 사진 설명(캡션) 키워드로도 찾는다.
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @taegyeom.17 | 사진 보내줘]')})`),'{{dm:dmC:c1}}');
 // 없는 계정·없는 키워드(계정 없이)는 원문 그대로.
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @nobody | 안녕]')})`),'[인스타 DM: @nobody | 안녕]');
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: 없는 키워드]')})`),'[인스타 DM: 없는 키워드]');
});

test('쉼표·공백이 조금 달라도 단어가 대부분 맞으면 키워드 메시지를 찾는다',()=>{
 const {run}=fixture();
 const out=run(`resolveEpTags(W(),${JSON.stringify(`[인스타 DM: @eunho.k | ${KEY}]`)})`);
 assert.equal(out,'{{dm:dmD:d1}}');
});

test('미매칭 DM 태그는 onMiss로 알리고, 매칭되면 알리지 않는다',()=>{
 const {run}=fixture();
 run(`globalThis.__miss=[]`);
 run(`resolveEpTags(W(),${JSON.stringify('[인스타 DM: @nobody | 안녕]')},[],(all,plan,q)=>globalThis.__miss.push([plan,q]))`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(globalThis.__miss)')),[['dm','@nobody | 안녕']]);
 run(`globalThis.__miss=[]`);
 run(`resolveEpTags(W(),${JSON.stringify(`[인스타 DM: @taegyeom.17 | ${KEY}]`)},[],(all,plan,q)=>globalThis.__miss.push([plan,q]))`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(globalThis.__miss)')),[]);
});

test('이야기 카드: 인스타 DM 참여자·메시지 수·매칭 메시지 강조와 앞뒤 맥락·DM 열기 버튼을 보여 준다',()=>{
 const {run}=fixture();
 const card=run(`epCard(W(),'dmA:m2',false,'dm')`);
 assert.match(card,/class="ep-card ep-card-dm" data-scroll-key="epcard:dmA:m2"/);
 assert.match(card,/ep-card-kicker>인스타 DM</);
 assert.match(card,/@taegyeom\.17 ↔ @seoa\.daily/);
 assert.match(card,/메시지 3개/);
 assert.match(card,/DM 열기 ›/);
 assert.match(card,/role=button/);
 assert.match(card,/onclick="epGoDm\('dmA:m2'\)"/);
 assert.match(card,/<div class="ep-dm-line ep-dm-hit"><span class=ep-dm-who>@seoa\.daily<\/span><span class=ep-dm-txt>여보 청포도 먹을 수 있을 것 같아\?<\/span><\/div>/);
 // 앞뒤 맥락 메시지도 함께 보인다(강조 아님).
 assert.match(card,/<div class="ep-dm-line"><span class=ep-dm-who>@taegyeom\.17<\/span><span class=ep-dm-txt>이따 저녁에 뭐 먹을래\?<\/span><\/div>/);
 assert.match(card,/<div class="ep-dm-line"><span class=ep-dm-who>@taegyeom\.17<\/span><span class=ep-dm-txt>청포도 좋아 🍇<\/span><\/div>/);
 assert.equal((card.match(/ep-dm-hit/g)||[]).length,1);
 // 편집 미리보기(inert)에서는 클릭 연결이 빠진다.
 const inert=run(`epCard(W(),'dmA:m2',true,'dm')`);
 assert.doesNotMatch(inert,/epGoDm/);
 assert.match(inert,/인스타 DM/);
});

test('이야기 카드: 메시지 ID가 없는 토큰은 최신 메시지 두 개를 맥락으로 보여 주고, 사라진 방은 삭제 안내 카드가 된다',()=>{
 const {run}=fixture();
 const card=run(`epCard(W(),'dmA',false,'dm')`);
 assert.match(card,/ep-card-dm/);
 assert.doesNotMatch(card,/ep-dm-hit/);
 assert.match(card,/청포도 좋아 🍇/);
 assert.match(card,/여보 청포도 먹을 수 있을 것 같아\?/);
 assert.match(card,/epGoDm\('dmA'\)/);
 const gone=run(`epCard(W(),'no-such:zzz',false,'dm')`);
 assert.match(gone,/ep-card-gone/);
 assert.match(gone,/삭제된 인스타 DM입니다/);
 assert.match(gone,/인스타 DM 대화방은 삭제되어/);
 assert.doesNotMatch(gone,/epGoDm/);
});

test('DM 카드 메시지의 HTML은 이스케이프되고 긴 메시지는 줄여서 보여 준다',()=>{
 const {run}=fixture();
 run(`DM(W()).find(t=>t.id==='dmD').msgs.push({id:'x1',from:'eunho.k',text:'<img src=x onerror=alert(1)> ${'가'.repeat(120)}',time:1766100001000})`);
 const card=run(`epCard(W(),'dmD',false,'dm')`);
 assert.doesNotMatch(card,/<img src=x/);
 assert.match(card,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.match(card,/…/);
});

test('epGoDm은 이야기에서 인스타 탭의 그 DM 대화방을 열고 돌아올 이야기를 기억한다',()=>{
 const {run}=fixture();
 run(`ui.tab='story';ui.view={t:'ep',id:'ep1'};ui.epBack=null;epGoDm('dmA:m2')`);
 assert.equal(run('ui.tab'),'ig');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'dm',id:'dmA'});
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.epBack)')),{ep:'ep1',card:'dmA:m2'});
 // 없는 방이면 아무것도 바꾸지 않는다.
 run(`ui.tab='story';ui.view={t:'ep',id:'ep1'};epGoDm('no-such')`);
 assert.equal(run('ui.tab'),'story');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'ep',id:'ep1'});
});

test('이야기 렌더: 말풍선·줄글 모두에서 [인스타 DM: ...] 태그가 DM 카드로 그려지고 원문 토큰은 남지 않는다',()=>{
 const {run}=fixture();
 const raw=`EP.02 | 청포도
2026-12-21

@: 나레이션입니다.
[인스타 DM: @taegyeom.17 | ${KEY}]
@서아: 다음에 같이 먹자.`;
 const shown=run(`epShownBody(W(),${JSON.stringify(raw)})`);
 assert.match(shown,/\{\{dm:dmA:m2\}\}/);
 assert.doesNotMatch(shown,/\[인스타 DM:/);
 for(const style of ['chat','prose']){
  const html=run(`epRender(${JSON.stringify(shown)},(id,pl)=>epCard(W(),id,false,pl),{style:${JSON.stringify(style)},right:'서아',w:W(),media:{},mediaHost:'draft'})`);
  assert.match(html,/ep-card-dm/,style);
  assert.match(html,/인스타 DM/,style);
  assert.match(html,/여보 청포도 먹을 수 있을 것 같아\?/,style);
  assert.match(html,/epGoDm\('dmA:m2'\)/,style);
  assert.doesNotMatch(html,/\{\{dm:/,style);
  assert.doesNotMatch(html,/\[인스타 DM:/,style);
 }
});

test('일괄 등록: 같은 배치에서 새로 들어온 인스타 DM도 이야기 태그가 바로 연결한다',()=>{
 const {run}=fixture();
 const text=`@: Instagram DM | @jaehyun.k, @seoa.daily

**작성일** 2026-12-21 09:00

@jaehyun.k: 여보 청포도 먹을 수 있을 것 같아?

---

EP.21 | 청포도와 DM
2026-12-21

@: 나레이션
[인스타 DM: @jaehyun.k | 여보 청포도 먹을 수 있을 것 같아?]`;
 run(`globalThis.__text=${JSON.stringify(text)}`);
 run(`reg(W(),splitBlocks(__text),postNow(W()),'dm-batch')`);
 const ep=JSON.parse(run(`JSON.stringify(W().episodes.find(e=>e.no==='21'))`));
 assert.match(ep.body,/\{\{dm:[a-z0-9]+:[a-z0-9]+\}\}/);
 assert.doesNotMatch(ep.body,/\[인스타 DM:/);
 const tid=ep.body.match(/\{\{dm:([^:}]+):/)[1];
 const th=JSON.parse(run(`JSON.stringify(DM(W()).find(t=>t.id===${JSON.stringify(tid)}))`));
 assert.deepEqual(th.members,['jaehyun.k','seoa.daily']);
 const html=run(`epRender(${JSON.stringify(ep.body)},(id,pl)=>epCard(W(),id,false,pl),{style:'chat',right:'',w:W(),media:{},mediaHost:'draft'})`);
 assert.match(html,/ep-card-dm/);
 assert.match(html,/@jaehyun\.k ↔ @seoa\.daily/);
 assert.ok(html.includes(`epGoDm('${tid}:`),html);
});

test('편집 화면의 삽입된 카드 목록이 인스타 DM 토큰을 인식하고 사라진 방은 삭제로 표시한다',()=>{
 const {run}=fixture();
 run(`ui.epDraft={world:'w',id:null,no:'01',title:'',date:'',place:'',body:'@: 앞\\n{{dm:dmA:m2}}\\n{{dm:gone:zz}}',media:{}}`);
 const html=run('epCardsHtml(W())');
 assert.match(html,/삽입된 게시글 <span class=mut>2개<\/span>/);
 assert.match(html,/<span class=tag>인스타 DM<\/span>@taegyeom\.17 ↔ @seoa\.daily · 메시지 3개/);
 assert.match(html,/<span class=tag>인스타 DM<\/span>삭제된 인스타 DM입니다/);
});

test('커뮤니티 글 본문의 [인스타 DM: ...] 태그도 DM 카드로 그려진다',()=>{
 const {run}=fixture();
 run(`globalThis.__p={id:'cmx',platform:'cm',author:'하늘',title:'t',body:${JSON.stringify(`앞 문장\n[인스타 DM: @taegyeom.17 | ${KEY}]\n뒤 문장`)},imgs:[],comments:[],time:1}`);
 const html=run('cmb(globalThis.__p,W())');
 assert.match(html,/ep-card-dm/);
 assert.match(html,/epGoDm\('dmA:m2'\)/);
 assert.doesNotMatch(html,/\[인스타 DM:/);
});

test('이야기 도움말·관리 탭 안내·전체 양식 11)이 [인스타 DM: @아이디 | 메시지 키워드]를 알려 준다',()=>{
 const {run}=fixture();
 const help=run('epHelp()');
 assert.match(help,/\[인스타 DM: @아이디 \| 메시지 키워드\]/);
 assert.match(help,/\[디엠: @아이디 \| 키워드\]/);
 assert.match(help,/\[인스타 DM: @계정1, @계정2 \| 키워드\]/);
 assert.match(help,/인스타 DM 대화방이 열립니다/);
 const admin=run('adminView(W())');
 assert.match(admin,/\[인스타 DM: @아이디 \| 메시지 키워드\]/);
 assert.match(admin,/인스타 DM에서 키워드가 들어간 메시지/);
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v55 기준\)\]/);
 const sec11=form.split(/\n\n---\n\n(?=\d+\) )/).find(c=>c.startsWith('11) '));
 assert.ok(sec11&&sec11.includes('[인스타 DM: @아이디 | 메시지 키워드]'),sec11);
 assert.ok(sec11.includes('[인스타: @아이디 | 캡션 또는 본문 키워드]'));
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(sec11.slice(sec11.indexOf('\n')+1))}))`));
 assert.equal(p.platform,'story');
 assert.equal(p.bad,undefined);
 assert.deepEqual(p.warns||[],[],(p.warns||[]).join(' / '));
 assert.equal(p.dateMissing,false);
 assert.ok(p.body.includes('[인스타 DM: @아이디 | 메시지 키워드]'));
});

test('닫히지 않은 [인스타 DM: ... 태그는 이야기 양식 경고로 알려 준다',()=>{
 const {run}=fixture();
 const src='EP.22 | 경고\n2026-12-21\n\n@: 본문\n[인스타 DM: @taegyeom.17 | 메시지';
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
 assert.equal(p.platform,'story');
 assert.ok((p.warns||[]).some(x=>x.includes('대괄호가 닫히지 않아')), (p.warns||[]).join(' / '));
});

test('기존 [인스타: @아이디 | 키워드]·[에타:] 등 다른 태그는 그대로 동작한다',()=>{
 const {run}=fixture();
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[인스타: @seoa.daily | 청포도]')})`),'{{ig:ig1}}');
 assert.equal(run(`resolveEpTags(W(),${JSON.stringify('[커뮤니티: 청포도 얘기]')})`),'{{cm:cm1}}');
});
