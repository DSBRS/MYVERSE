const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const js=v=>JSON.stringify(v);
const D=(y,m,d,h=0,mi=0)=>new Date(y,m-1,d,h,mi).getTime();

// MYVERSE v74 — 공유통장(커플·모임통장)
// 통장의 선택 필드 shared·members, 거래의 선택 필드 by. 없는 예전 통장·거래와 100% 호환된다.
function fixture(){
 const store=new Map(),elements={},alerts=[];
 const app={innerHTML:'',classList:{sets:{},toggle(k,v){this.sets[k]=!!v},contains(k){return !!this.sets[k]}}};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const document={getElementById:id=>id==='app'?app:(elements[id]||null),querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{observe(){}disconnect(){}},window:{},localStorage,alert:m=>alerts.push(m),navigator:{},document,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){},before:()=>[],after:()=>{}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];S={cur:'w',worlds:[{id:'w',name:'루나 세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],seen:{},last:{}}]};
 mv={canRender:()=>true,bindPhotos(){},badge:()=>'<button class=mv-sync id=mv-dot>동기화</button>',writeState:async s=>{saved.push(s)},writeImage:async()=>{}};window.mv=mv;
 ui.tab='bank';ui.view=null;ui.story=null;ui.edit=false;ui.arm='';ui.pv=null;ui.msg='';ui.hws=false;ui.wr=null;ui.wrMsg='';ui.wrDone='';ui.bkAc=null;ui.bkTx=null;ui.bkPaste=false;ui.bkFlash='';ui.bkMsg='';`);
 const field=(id,value,checked=false)=>{elements[id]={id,value:String(value),checked:!!checked,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements,alerts,context,app};
}
const P=(run,block)=>JSON.parse(run(`JSON.stringify(parse(${js(block)}))`));

function seedShared(run){
 run(`W().bank={accounts:[
  {id:'a1',name:'우리 커플통장',owner:'이설',bank:'루나뱅크',number:'1002-777-123456',baseBalance:500000,color:'#3182f6',shared:true,members:['이설','강현우']},
  {id:'a2',name:'적금 통장',owner:'이설',bank:'루나뱅크',number:'1002-555-123456',baseBalance:300000,color:'#00b887'}
 ],txns:[
  {id:'t1',accountId:'a1',amount:-18000,title:'스타벅스',memo:'케이크',cat:'카페',time:${D(2026,12,25,14,20)},by:'강현우'},
  {id:'t2',accountId:'a1',amount:200000,title:'월급',memo:'',cat:'급여',time:${D(2026,12,25,9,0)},by:'이설'},
  {id:'t3',accountId:'a2',amount:100000,title:'이체',memo:'',cat:'이체',time:${D(2026,12,24,10,0)}}
 ]}`);
}

/* ---------- 1. 일괄 양식 파서: 멤버·공유·결제자 ---------- */
test('은행 일괄 양식: 멤버: 줄(2명 이상 자동 공유)·공유: 예·공유통장: 를 읽고, 5번째 칸은 결제자/입금자로 저장한다',()=>{
 const {run}=fixture();
 const block=`@: 은행
통장: 우리 커플통장 (루나뱅크 | 1002-777-123456)
예금주: 이설
초기잔액: 500000
멤버: 이설, 강현우
---
2026-12-25 14:20 | -18,000 | 스타벅스 | 케이크 | 강현우
2026-12-25 09:00 | +200,000 | 월급 | | 이설
2026-12-24 19:40 | -12,000 | 영화관 | 주말 특별관`;
 const p=P(run,block);
 assert.equal(p.bad,undefined);assert.equal(p.platform,'bank');
 assert.deepEqual(p.warns||[],[]);
 const a=p.accounts[0];
 assert.equal(a.name,'우리 커플통장');
 assert.equal(a.shared,true);
 assert.deepEqual(a.members,['이설','강현우']);
 assert.equal(a.txns.length,3);
 // 다섯 번째 칸 = 결제자/입금자, 네 번째 칸 = 메모
 assert.equal(a.txns[0].memo,'케이크');assert.equal(a.txns[0].by,'강현우');
 assert.equal(a.txns[1].memo,'');assert.equal(a.txns[1].by,'이설');
 // 기존 4칸 양식은 그대로(by 없음)
 assert.equal(a.txns[2].memo,'주말 특별관');assert.equal(a.txns[2].by,undefined);
 // 3칸 양식도 그대로
 const three=P(run,`@: 은행\n통장: 생활비 통장\n2026-12-25 14:20 | -6,500 | 스타벅스`);
 assert.equal(three.accounts[0].txns[0].memo,'');assert.equal(three.accounts[0].txns[0].by,undefined);
 // 멤버가 1명이면 공유통장으로 자동 지정하지 않는다
 const one=P(run,`@: 은행\n통장: 내 통장\n멤버: 이설\n2026-12-25 10:00 | +1,000 | 이자`);
 assert.deepEqual(one.accounts[0].members,['이설']);
 assert.equal(one.accounts[0].shared,undefined);
 // 공유: 예 / 공유통장: (값 없음) → 멤버 없이도 공유통장
 const yes=P(run,`@: 은행\n통장: 모임 통장\n공유: 예\n2026-12-25 10:00 | +1,000 | 회비`);
 assert.equal(yes.accounts[0].shared,true);assert.equal(yes.accounts[0].members,undefined);
 const flag=P(run,`@: 은행\n**공유통장:**\n통장: 동아리 통장\n**멤버:** 민지 · 하늘\n2026-12-25 10:00 | -5,000 | 간식 | | 민지`);
 assert.equal(flag.accounts[0].shared,true);assert.deepEqual(flag.accounts[0].members,['민지','하늘']);
 assert.equal(flag.accounts[0].txns[0].by,'민지');
 // 공유: 아니요 → 공유통장 아님
 const no=P(run,`@: 은행\n통장: 개인 통장\n공유: 아니요\n2026-12-25 10:00 | +1,000 | 이자`);
 assert.equal(no.accounts[0].shared,undefined);
});

/* ---------- 2. 일괄 등록·되돌리기·이어 붙이기 ---------- */
test('일괄 등록: 공유통장·멤버·결제자가 저장되고, 같은 통장에 이어 붙이면 멤버를 합치며, 되돌리면 새 공유통장과 거래가 사라진다',()=>{
 const {run}=fixture();
 const block=`@: 은행
통장: 우리 커플통장 (루나뱅크 | 1002-777-123456)
예금주: 이설
초기잔액: 500000
멤버: 이설, 강현우
---
2026-12-25 14:20 | -18,000 | 스타벅스 | 케이크 | 강현우
2026-12-25 09:00 | +200,000 | 월급 | | 이설`;
 const blocks=JSON.parse(run(`JSON.stringify(splitBlocks(${js(block)}))`));
 const res=JSON.parse(run(`(()=>{const u=reg(W(),${js(blocks)},postNow(),'붙여넣기');return JSON.stringify({ids:u.ids.length,txns:(u.bankTxns||[]).length,newAccs:(u.bankNewAccs||[]).length})})()`));
 assert.deepEqual(res,{ids:1,txns:2,newAccs:1});
 let bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.accounts[0].name,'우리 커플통장');
 assert.equal(bank.accounts[0].shared,true);
 assert.deepEqual(bank.accounts[0].members,['이설','강현우']);
 assert.equal(bank.txns[0].by,'강현우');assert.equal(bank.txns[0].memo,'케이크');
 assert.equal(bank.txns[1].by,'이설');assert.equal(bank.txns[1].accountId,bank.accounts[0].id);
 assert.equal(run('W().posts.length'),0,'은행 블록은 게시물을 만들지 않는다');
 assert.equal(run('bkIsShared(bankAccs(W())[0])'),true);
 // 같은 통장 이름으로 이어 붙이면 통장은 늘지 않고 새 멤버(민지)는 합쳐진다
 const append=`@: 은행\n통장: 우리 커플통장\n멤버: 이설, 민지\n2026-12-26 12:00 | -9,000 | 김밥 | 점심 | 민지`;
 const r2=JSON.parse(run(`(()=>{const u=reg(W(),[${js(append)}],postNow(),'붙여넣기');return JSON.stringify({newAccs:(u.bankNewAccs||[]).length,txns:(u.bankTxns||[]).length})})()`));
 assert.deepEqual(r2,{newAccs:0,txns:1});
 bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.accounts.length,1);
 assert.deepEqual(bank.accounts[0].members,['이설','강현우','민지']);
 assert.equal(bank.accounts[0].shared,true);
 assert.equal(bank.txns[2].by,'민지');
 // 이어 붙인 배치 되돌리기 → 그 거래만 사라지고 기존 공유통장·멤버는 남는다
 const up2=run('W().uploads[0].id');
 run(`undo('${up2}')`);run(`undo('${up2}')`);
 bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.txns.length,2);
 assert.equal(bank.accounts.length,1);
 // 첫 배치 되돌리기 → 새로 만든 공유통장과 거래가 모두 사라진다
 const up1=run('W().uploads[0].id');
 run(`undo('${up1}')`);run(`undo('${up1}')`);
 assert.equal(run('bankData(W())'),null);
});

/* ---------- 3. 화면: 공유 배지·멤버·결제자/입금자 ---------- */
test('은행 화면: 공유통장 카드·상세에 공유 배지와 멤버가 보이고, 거래에는 결제자/입금자가 붙으며, 예전 통장·거래는 그대로 보인다',()=>{
 const {run,app}=fixture();
 seedShared(run);
 run(`ui.tab='bank';ui.view=null;render()`);
 const h=app.innerHTML;
 // 개요: 공유통장만 공유 배지 + 멤버, 적금 통장은 배지 없음
 const card=h.match(/<div class="bk-acc"[^>]*data-scroll-key="bankacc:a1"[\s\S]*?<\/div>(?=<div class="bk-acc"|<div class="bk-hint|<\/div>)/)[0];
 assert.ok(card.includes('<span class="bk-share">공유</span>'));
 assert.ok(card.includes('멤버: 이설 · 강현우'));
 const other=h.split('data-scroll-key="bankacc:a2"')[1]||'';
 assert.equal(other.includes('bk-share'),false);
 assert.equal(other.includes('bk-mem'),false);
 assert.equal((h.match(/<span class="bk-share">공유<\/span>/g)||[]).length,1);
 // 상세: 히어로에 공유 배지·멤버, 거래 줄에 결제자/입금자 칩(출금=결제, 입금=입금)
 run(`bkOpenAcc('a1')`);
 const d=app.innerHTML;
 assert.ok(d.includes('<div class="bk-acc-name"><b>우리 커플통장</b><span class="bk-share">공유</span></div>'));
 assert.ok(d.includes('멤버: 이설 · 강현우'));
 assert.ok(d.includes('<span class="bk-by">강현우 결제</span>'));
 assert.ok(d.includes('<span class="bk-by">이설 입금</span>'));
 assert.ok(d.includes('강현우 결제</span>14:20 · 카페 · 케이크'));
 assert.ok(d.includes('이설 입금</span>09:00 · 급여'));
 // 예전 통장(멤버·공유 없는 a2)은 결제자 칩 없이 그대로다
 run(`bkOpenAcc('a2')`);
 const d2=app.innerHTML;
 assert.equal(d2.includes('bk-share'),false);
 assert.equal(d2.includes('bk-by'),false);
 assert.equal(d2.includes('bk-mem'),false);
 assert.ok(d2.includes('적금 통장'));
 assert.ok(d2.includes('-'));
});

test('통장 시트: 공유통장 체크박스·멤버 입력으로 저장하고, 예전 통장은 필드가 없으며, 체크를 풀고 멤버를 비우면 공유가 해제된다',()=>{
 const {run,field,app}=fixture();
 seedShared(run);
 // 공유통장 수정 시트: 체크·멤버가 미리 채워진다
 run(`bkAccEdit('a1')`);
 let form=app.innerHTML;
 assert.ok(form.includes('id="bk_a_shared" checked'));
 assert.ok(form.includes('<span>공유통장 (커플·모임통장)</span>'));
 assert.ok(form.includes('value="이설, 강현우"'));
 assert.ok(form.includes('value="우리 커플통장"'));
 // 새 통장: 체크 안 함 + 멤버 2명 → 자동으로 공유통장
 run(`ui.bkAc=null;bkAccNew()`);
 form=app.innerHTML;
 assert.equal(form.includes('id="bk_a_shared" checked'),false);
 field('bk_a_name','모임 통장');field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-333-444555');field('bk_a_base','100000');field('bk_a_color','#7c5cff');
 field('bk_a_members','이설, 강현우, 민지'); // 체크박스 없음(미체크)
 run('bkAccSave()');
 let accs=JSON.parse(run('JSON.stringify(bankAccs(W()))'));
 const made=accs.find(a=>a.name==='모임 통장');
 assert.ok(made);
 assert.equal(made.shared,true);
 assert.deepEqual(made.members,['이설','강현우','민지']);
 assert.equal(run('saved.length'),1);
 // 체크만 하고 멤버가 없으면 members 없이 shared만
 run('bkAccNew()');
 field('bk_a_name','둘만 통장');field('bk_a_base','0');field('bk_a_shared','',true);field('bk_a_members','');
 run('bkAccSave()');
 accs=JSON.parse(run('JSON.stringify(bankAccs(W()))'));
 const only=accs.find(a=>a.name==='둘만 통장');
 assert.equal(only.shared,true);assert.equal('members' in only,false);
 // 공유통장 수정: 번호를 바꿔도 id 유지, 체크 해제 + 멤버 비우면 shared·members 제거
 run(`bkAccEdit('a1')`);
 field('bk_a_name','우리 커플통장');field('bk_a_owner','이설');field('bk_a_bank','루나뱅크');field('bk_a_number','1002-777-123456');field('bk_a_base','500000');field('bk_a_color','#3182f6');
 field('bk_a_shared','',false);field('bk_a_members','');
 run('bkAccSave()');
 const a1=JSON.parse(run('JSON.stringify(bankAccs(W()).find(a=>a.id==="a1"))'));
 assert.equal(a1.name,'우리 커플통장');
 assert.equal('shared' in a1,false);assert.equal('members' in a1,false);
 assert.equal(run("bankAccs(W()).find(a=>a.id==='a1').id"),'a1');
 // 예전 통장(필드 없음)은 그대로 저장해도 shared/members 키를 만들지 않는다
 run(`bkAccEdit('a2')`);
 field('bk_a_name','적금 통장');field('bk_a_base','300000');field('bk_a_color','#00b887');
 run('bkAccSave()');
 const a2=JSON.parse(run('JSON.stringify(bankAccs(W()).find(a=>a.id==="a2"))'));
 assert.equal('shared' in a2,false);assert.equal('members' in a2,false);
});

test('거래 시트: 결제자/입금자 입력과 공유통장 멤버 빠른 선택 칩, 비공유 통장은 칩을 숨긴다',()=>{
 const {run,field,elements,app}=fixture();
 seedShared(run);
 // 공유통장의 새 거래: 칩이 멤버로 그려지고, 저장하면 by가 들어간다
 run(`bkTxNew('a1')`);
 let form=app.innerHTML;
 assert.ok(form.includes('id="bk_t_by"'));
 assert.ok(form.includes('<span>결제자/입금자 (선택)</span>'));
 assert.ok(form.includes('class="bk-by-chip" data-name="이설" onclick="bkByPick(this)">이설</button>'));
 assert.ok(form.includes('class="bk-by-chip" data-name="강현우" onclick="bkByPick(this)">강현우</button>'));
 assert.equal(form.includes('id="bk_t_by_chips" class="bk-by-chips" hidden'),false);
 assert.ok(form.includes('통장 멤버를 누르면 바로 들어가요'));
 field('bk_t_kind','out');field('bk_t_acc','a1');field('bk_t_amt','9,000');field('bk_t_title','김밥');field('bk_t_cat','식비');field('bk_t_date','2026-12-26T12:00');field('bk_t_memo','점심');field('bk_t_by','강현우');
 run('bkTxSave()');
 let txns=JSON.parse(run('JSON.stringify(bankTxAll(W()))'));
 const made=txns.find(t=>t.title==='김밥');
 assert.equal(made.amount,-9000);assert.equal(made.by,'강현우');assert.equal(made.memo,'점심');
 // 비공유 통장(멤버 없음)은 칩 숨김
 run(`bkTxNew('a2')`);
 form=app.innerHTML;
 assert.ok(form.includes('id="bk_t_by_chips" class="bk-by-chips" hidden'));
 assert.equal(form.includes('data-name="이설"'),false);
 // by를 비우고 저장하면 기존 by가 지워진다
 const txForm=run(`bkTxEdit('${made.id}')||document.getElementById('app').innerHTML`);
 assert.ok(txForm.includes('value="강현우"'));
 field('bk_t_kind','out');field('bk_t_acc','a1');field('bk_t_amt','9,000');field('bk_t_title','김밥');field('bk_t_cat','식비');field('bk_t_date','2026-12-26T12:00');field('bk_t_memo','점심');field('bk_t_by','');
 run('bkTxSave()');
 txns=JSON.parse(run('JSON.stringify(bankTxAll(W()))'));
 const edited=txns.find(t=>t.id===made.id);
 assert.equal('by' in edited,false);
 // 통장을 바꾸면 칩 목록이 그 통장의 멤버로 바뀐다
 elements['bk_t_by']={id:'bk_t_by',value:'',checked:false};
 elements['bk_t_by_chips']={innerHTML:'',hidden:true,querySelectorAll:()=>[]};
 run(`bkTxByChips('a1')`);
 assert.equal(elements['bk_t_by_chips'].hidden,false);
 assert.ok(elements['bk_t_by_chips'].innerHTML.includes('data-name="이설"'));
 assert.ok(elements['bk_t_by_chips'].innerHTML.includes('data-name="강현우"'));
 run(`bkTxByChips('a2')`);
 assert.equal(elements['bk_t_by_chips'].hidden,true);
 assert.equal(elements['bk_t_by_chips'].innerHTML,'');
 // 빠른 선택 칩을 누르면 입력칸에 들어간다
 const picked=run(`(()=>{const inp={id:'bk_t_by',value:''};const box={innerHTML:'',hidden:false,querySelectorAll:()=>[]};const orig=document.getElementById;document.getElementById=id=>id==='bk_t_by'?inp:id==='bk_t_by_chips'?box:orig(id);bkByPick({dataset:{name:'강현우'}});document.getElementById=orig;return inp.value})()`);
 assert.equal(picked,'강현우');
});

test('미리보기: 공유통장 블록에 공유 태그·멤버·결제자가 요약된다',()=>{
 const {run}=fixture();
 const block=`@: 은행\n통장: 우리 커플통장 (루나뱅크 | 1002-777-123456)\n예금주: 이설\n초기잔액: 500000\n멤버: 이설, 강현우\n---\n2026-12-25 14:20 | -18,000 | 스타벅스 | 케이크 | 강현우`;
 run(`ui.pv={blocks:${js([block])}}`);
 const pv=run('pvHtml(W())');
 assert.ok(pv.includes('미인식 0'));
 assert.ok(pv.includes('은행 1개(거래 1건)'));
 assert.ok(pv.includes('<span class=tag>공유</span>'));
 assert.ok(pv.includes('멤버 이설, 강현우'));
 assert.ok(pv.includes('스타벅스 (강현우)'));
 assert.equal(pv.includes('pv-warn"'),false);
 // 등록하면 공유통장으로 들어간다
 run('doReg()');
 const bank=JSON.parse(run('JSON.stringify(W().bank)'));
 assert.equal(bank.accounts[0].shared,true);
 assert.deepEqual(bank.accounts[0].members,['이설','강현우']);
 assert.equal(bank.txns[0].by,'강현우');
});

/* ---------- 4. 회귀: 시트 불투명 배경·상단 그라데이션 제거·5개 독 ---------- */
test('v74 CSS 회귀: 은행 시트는 .bank 밖에서도 색 변수를 받아 불투명 배경으로 덮고, 홈 위쪽 그라데이션·반투명 위젯을 없앤다',()=>{
 const src=html;
 // 은행 색 변수를 .bank 본문과 .ov2.bk-sheet 모두에 정의(아이폰에서 시트가 투명해 뒤 화면이 비치던 버그)
 assert.ok(src.includes('.bank,.ov2.bk-sheet{--bk-ac:#3182f6;--bk-bg:#f2f4f6;--bk-card:#fff;--bk-fg:#191f28;--bk-mut:#8b95a1;--bk-ln:#e9ebee;--bk-sub:#f5f6f8}'));
 assert.ok(src.includes('.ov2.bk-sheet{background:var(--bk-bg);color:var(--bk-fg);font-variant-numeric:tabular-nums;z-index:40;isolation:isolate}'));
 for(const sel of ['.ov2{position:fixed;inset:0;background:var(--bg);color:var(--fg);z-index:30;overflow-y:auto'])assert.ok(src.includes(sel),sel);
 // 시트 헤더는 한 줄·충분한 높이, 은행 상단 헤더는 고정 + 단색
 assert.ok(src.includes('.bk-sheet-hd{position:sticky;top:env(safe-area-inset-top,0px);display:flex;align-items:center;gap:6px;padding:10px 12px;min-height:54px;background:var(--bk-bg);z-index:2}'));
 assert.ok(src.includes('.bk-hd{position:sticky;top:env(safe-area-inset-top,0px);z-index:6;display:flex;align-items:center;gap:8px;padding:14px 16px 8px;min-height:52px;background:var(--bk-bg)}'));
 // 홈 화면 위쪽 라디얼 그라데이션 제거 + 위젯 반투명/블러 제거
 assert.equal(src.includes('radial-gradient(130% 56%'),false);
 assert.ok(src.includes('.hm{min-height:100dvh;padding:14px 18px 126px;background:var(--bg)}'));
 assert.ok(src.includes('.hmw{background:var(--bg);border:1px solid var(--ln);border-radius:24px;padding:17px 18px 15px;box-shadow:0 10px 28px rgba(0,0,0,.07)}'));
 // 하단 독: 5개가 한 줄에 균등 배치되도록 너비 고정·flex:1, 라벨 한 줄
 assert.ok(src.includes("#app.hm-on nav .hdock{pointer-events:auto;display:flex;align-items:center;gap:4px;width:min(calc(100% - 24px),352px);max-width:352px"));
 assert.ok(src.includes('#app.hm-on nav .hdock button.hd-btn{flex:1 1 0;'));
 assert.ok(src.includes('.hd-lb{font-size:10.5px;font-weight:600;letter-spacing:-.02em;line-height:1.1;color:var(--fg);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'));
 assert.ok(src.includes("const HOME_DOCK=['ig','cm','x','bank','ad'];"));
 // 상태바 메타: viewport-fit=cover 유지, theme-color는 흰/검 단색
 assert.ok(src.includes('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'));
 assert.ok(src.includes('<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">'));
 assert.ok(src.includes('<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">'));
 assert.ok(src.includes('body:has(.bank)::before{background:#f2f4f6}'));
 // 새 통장·새 거래·일괄 등록 시트 모두 같은 .ov2.bk-sheet 클래스를 쓴다
 for(const lbl of ['aria-label="${ed?\'통장 수정\':\'새 통장\'}"','aria-label="${ed?\'거래 수정\':\'새 거래\'}"','aria-label="은행 일괄 등록"'])assert.ok(src.includes(lbl),lbl);
 assert.equal((src.match(/class="ov2 bk-sheet"/g)||[]).length,3);
});
