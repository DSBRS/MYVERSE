const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const js=v=>JSON.stringify(v);

// MYVERSE v76 — 기본 구단 '아렌 베어스' 추가 + 은행 양식 '초기 잔액' 띄어쓰기 허용
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 return {run};
}
const P=(run,block)=>JSON.parse(run(`JSON.stringify(parse(${js(block)}))`));

/* ---------- 1. 기본 구단: 기존 6종 유지 + 아렌 베어스 ---------- */
test('기본 구단 CL은 기존 6종을 그대로 두고 아렌 베어스를 더해 7종이 된다(새 세계관에만 적용)',()=>{
 const {run}=fixture();
 const CL=JSON.parse(run('JSON.stringify(CL)'));
 assert.equal(CL.length,7);
 assert.deepEqual(CL.slice(0,6),[
  ['루나 래빗츠','LUNA RABBITS','🐰','#D68FA5','#f3c6d4'],
  ['루멘 폭시스','LUMEN FOXES','🦊','#E87932','#fbb68a'],
  ['오로라 스태그스','AURORA STAGS','🦌','#164C43','#6bc2b3'],
  ['버텍스 팬서스','VERTEX PANTHERS','🐈‍⬛','#5E6672','#B4BCC7'],
  ['제니스 이글스','ZENITH EAGLES','🦅','#679FCB','#b3d4ee'],
  ['마린 돌핀스','MARINE DOLPHINS','🐬','#7868B2','#bdb2e6']
 ]);
 assert.deepEqual(CL[6],['아렌 베어스','AREN BEARS','🧸','#1F3F8C','#93B4EB']);
 const clubs=JSON.parse(run('JSON.stringify(mkClubs())'));
 assert.equal(clubs.length,7);
 assert.deepEqual(clubs[6],{name:'아렌 베어스',en:'AREN BEARS',short:'아렌',emoji:'🧸',color:'#1F3F8C',sub:'#93B4EB'});
 // 새 세계관(mkWorld)에는 7종이 들어간다
 const made=JSON.parse(run("JSON.stringify(mkWorld('새 세계관').clubs.map(c=>c.name))"));
 assert.equal(made.length,7);assert.equal(made[6],'아렌 베어스');
 // 이미 저장된 세계관은 자기 clubs 배열을 그대로 쓴다(기본 구단이 덮어쓰지 않는다)
 const legacy=[{name:'루나 래빗츠',short:'루나',en:'LUNA RABBITS',emoji:'🐰',color:'#D68FA5',sub:'#f3c6d4'},
  {name:'아렌 브루인스',short:'아렌',en:'AREN BRUINS',emoji:'⚾',color:'#1F3A5F',sub:'#6f8fb5'}];
 run(`S={cur:'old',worlds:[{id:'old',name:'기존',clubs:${JSON.stringify(legacy)},posts:[],accounts:[],hashes:[],uploads:[],liked:{},scrapped:{},channels:[],subs:[],episodes:[],seen:{},last:{}}]};`);
 assert.deepEqual(JSON.parse(run('JSON.stringify(W().clubs.map(c=>c.name))')),['루나 래빗츠','아렌 브루인스']);
 // 기존 세계관의 [아렌]은 등록된 아렌 브루인스로 그대로 읽힌다
 assert.equal(run("cmIdentity.authorTokens(W(),'[아렌] 네이비곰').club"),'아렌 브루인스');
 // 새 기본 구단 세계관에서는 [아렌]이 아렌 베어스로 읽히고, 색 대비(라이트/다크)도 계산된다
 run(`const nw=mkWorld('새');nw.id='n';S={cur:'n',worlds:[nw]};`);
 assert.equal(run("cmIdentity.authorTokens(W(),'[아렌] 네이비곰').club"),'아렌 베어스');
 const tone=JSON.parse(run("JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),'아렌 베어스').color))"));
 assert.match(tone.light,/^#[0-9a-f]{6}$/);assert.match(tone.dark,/^#[0-9a-f]{6}$/);
 assert.equal(run('cmIdentity.clubOf(W(),"아렌 베어스").emoji'),'🧸');
});

/* ---------- 2. 은행 양식: 띄어 쓴 머리줄 키 ---------- */
test('은행 양식: 초기 잔액·기본 잔액·초기 잔고·계좌 번호·공유 멤버·공유 통장처럼 띄어 써도 경고 없이 읽는다',()=>{
 const {run}=fixture();
 // 초기 잔액: 0 (공백 포함) — 거래 줄로 오인하지 않고 경고도 없다
 const zero=P(run,`@: 은행\n통장: 용돈 통장 (루나뱅크 | 1002-111-222333)\n예금주: 양혜진\n초기 잔액: 0\n2026-12-26 10:00 | +10,000 | 세뱃돈`);
 assert.equal(zero.bad,undefined);assert.equal(zero.platform,'bank');
 assert.deepEqual(zero.warns||[],[]);
 assert.equal(zero.accounts.length,1);
 assert.equal(zero.accounts[0].name,'용돈 통장');
 assert.equal(zero.accounts[0].baseBalance,0);
 assert.equal(zero.accounts[0].txns.length,1);
 assert.equal(zero.accounts[0].txns[0].amount,10000);
 // 초기 잔액: 919190000
 const big=P(run,`@: 은행\n통장: 비상금 통장 (루나뱅크 | 1002-111-222334)\n초기 잔액: 919190000\n2026-12-26 10:00 | -1,000 | 커피`);
 assert.deepEqual(big.warns||[],[]);
 assert.equal(big.accounts[0].baseBalance,919190000);
 assert.equal(big.accounts[0].txns.length,1);
 // 초기 잔액만 있는 통장(거래 없음)도 통장으로 남는다
 const only=P(run,`@: 은행\n통장: 여윳돈 통장\n초기 잔액: 50,000`);
 assert.deepEqual(only.warns||[],[]);
 assert.equal(only.accounts[0].baseBalance,50000);
 assert.equal(only.accounts[0].txns.length,0);
 // 초기 잔액에 숫자가 아니면 예전처럼 경고를 띄운다
 const bad=P(run,`@: 은행\n통장: 이상 통장\n초기 잔액: 오만원`);
 assert.ok((bad.warns||[]).some(w=>w.includes('초기잔액을 숫자로 읽지 못했어요')));
 // 나머지 띄어 쓴 키들: 기본 잔액·초기 잔고·계좌 번호·공유 멤버·공유 통장
 const spaced=P(run,`@: 은행\n통장: 커플 통장\n계좌 번호: 1002-777-123456\n공유 멤버: 이설, 강현우\n기본 잔액: 250000\n2026-12-25 14:20 | -18,000 | 스타벅스 | 케이크 | 강현우`);
 assert.deepEqual(spaced.warns||[],[]);
 assert.equal(spaced.accounts[0].number,'1002-777-123456');
 assert.equal(spaced.accounts[0].shared,true);
 assert.deepEqual(spaced.accounts[0].members,['이설','강현우']);
 assert.equal(spaced.accounts[0].baseBalance,250000);
 assert.equal(spaced.accounts[0].txns[0].by,'강현우');
 const flag=P(run,`@: 은행\n통장: 모임 통장\n공유 통장: 예\n초기 잔고: 3000\n2026-12-25 10:00 | +1,000 | 회비`);
 assert.deepEqual(flag.warns||[],[]);
 assert.equal(flag.accounts[0].shared,true);
 assert.equal(flag.accounts[0].baseBalance,3000);
 // 불릿(**)과 띄어쓰기 조합
 const bold=P(run,`@: 은행\n통장: 볼드 통장\n**초기 잔액:** 12000\n**공유 멤버:** 민지 · 하늘\n2026-12-25 10:00 | -5,000 | 간식`);
 assert.deepEqual(bold.warns||[],[]);
 assert.equal(bold.accounts[0].baseBalance,12000);
 assert.deepEqual(bold.accounts[0].members,['민지','하늘']);
 // 붙여 쓴 기존 양식은 그대로
 const tight=P(run,`@: 은행\n통장: 기존 통장 (루나뱅크 | 1002-123-456789)\n예금주: 이설\n초기잔액: 1500000\n공유통장: 예\n공유멤버: 이설, 강현우\n2026-12-25 09:00 | +2,400,000 | 구단 급여`);
 assert.deepEqual(tight.warns||[],[]);
 assert.equal(tight.accounts[0].baseBalance,1500000);
 assert.equal(tight.accounts[0].shared,true);
 assert.deepEqual(tight.accounts[0].members,['이설','강현우']);
 assert.equal(tight.accounts[0].txns.length,1);
});

/* ---------- 3. 전체 양식·서비스워커 버전 ---------- */
test('v81 전체 양식 머리글과 서비스워커 캐시 이름이 v81이다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v85 기준\)\]/);
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v85';"));
});
