const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const js=v=>JSON.stringify(v);

// MYVERSE v77 — 은행 양식에 이자 계산 안내 추가(자동 계산 없음·세후 15.4% 공제 월 이자 직접 계산)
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

/* ---------- 1. 전체 양식 은행 불릿에 이자 안내 ---------- */
test('전체 양식(복사용)의 은행 불릿 끝에 자동 이자 계산이 없고 세후(15.4% 공제) 월 이자를 직접 계산해 입금 내역으로 넣으라는 안내가 붙는다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v77 기준\)\]/);
 const bullet=form.split('\n').find(l=>l.startsWith('- 은행(통장 놀이):'));
 assert.ok(bullet);
 assert.ok(bullet.includes("자동 이자 계산 기능은 없으므로, 입출금·예금·적금 통장의 이자는 연이율 기준 세후(15.4% 공제) 월 이자를 직접 계산해 매월 정해진 날 입금 내역(예: '2026-12-25 | +금액 | 은행명 이자 | 12월 예금 이자')으로 넣어 주세요."));
 assert.ok(bullet.trimEnd().endsWith('으로 넣어 주세요.'));
 // 기존 공유통장 안내는 그대로 남는다
 assert.ok(bullet.includes("결제자/입금자를 붙여요(예: '… | 케이크 | 생일 축하 | 강현우')"));
});

/* ---------- 2. 관리 탭 은행 함께 붙여넣기 안내 ---------- */
test('은행 (통장 놀이) 함께 붙여넣기 안내 끝에도 같은 이자 안내가 붙는다',()=>{
 const m=html.match(/<summary>은행 \(통장 놀이\) 함께 붙여넣기<\/summary>\s*<p class=mut>([\s\S]*?)<\/p>/);
 assert.ok(m,'은행 함께 붙여넣기 안내 문단이 있어야 해요');
 const p=m[1];
 assert.ok(p.includes('자동 이자 계산 기능은 없으므로, 이자는 연이율 기준 세후(15.4% 공제) 월 이자를 직접 계산해 입금 내역으로 넣어 주세요.'));
 assert.ok(p.trimEnd().endsWith('자동 이자 계산 기능은 없으므로, 이자는 연이율 기준 세후(15.4% 공제) 월 이자를 직접 계산해 입금 내역으로 넣어 주세요.'));
 // 기존 안내 문장은 유지
 assert.ok(p.includes('홈 화면 은행 앱의 <b>일괄 등록</b> 버튼에서도 같은 양식을 바로 붙여넣을 수 있어요.'));
});

/* ---------- 3. 예시대로 적은 이자 입금 줄이 경고 없이 읽힌다 ---------- */
test('세후 월 이자를 입금 내역으로 적은 예시(2026-12-25 | +금액 | 은행명 이자 | 12월 예금 이자)가 경고 없이 거래로 들어간다',()=>{
 const {run}=fixture();
 const res=P(run,`@: 은행\n통장: 예금 통장 (루나뱅크 | 1002-123-456789)\n예금주: 이설\n초기잔액: 1000000\n2026-12-25 09:00 | +4,489 | 루나뱅크 이자 | 12월 예금 이자`);
 assert.equal(res.bad,undefined);assert.equal(res.platform,'bank');
 assert.deepEqual(res.warns||[],[]);
 assert.equal(res.accounts.length,1);
 const t=res.accounts[0].txns[0];
 assert.equal(t.amount,4489);
 assert.equal(t.title,'루나뱅크 이자');
 assert.equal(t.memo,'12월 예금 이자');
});

/* ---------- 4. 서비스워커 캐시 버전 ---------- */
test('서비스워커 캐시 이름이 v77이다',()=>{
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v77';"));
});
