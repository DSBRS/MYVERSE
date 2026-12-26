const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// MYVERSE v81 — 전체 양식에 기본 구단 목록·구단 추가 양식·계정 추가 양식·분량/대댓글/에타 글쓴이 요청 추가,
// `@: 구단 추가`·`@: 계정 추가` 일괄 등록 파서 지원, copyFullForm의 현재 세계관 구단 반영,
// 인스타그램 댓글은 아이디만 표시.
function fixture({clipboard=false}={}){
 const store=new Map(),elements={},calls={clipboard:[]},timers=[];let tid=0;
 const toast={id:'fc-toast',textContent:'',hidden:true,isConnected:true};elements['fc-toast']=toast;
 const navigator=clipboard?{clipboard:{writeText:async t=>{calls.clipboard.push(t)}}}:{};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},
  setTimeout(fn,ms){const id=++tid;timers.push({id,fn,ms,cleared:false});return id},
  clearTimeout(id){const t=timers.find(x=>x.id===id);if(t)t.cleared=true},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){},setAttribute(){},select(){},setSelectionRange(){}}),body:{append(){},appendChild(){return arguments[0]},removeChild(){}},execCommand:()=>true}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];rendered=[];
const w0=mkWorld('테스트');w0.id='w';S={cur:'w',worlds:[w0]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};`);
 return {run,calls,toast};
}
const J=(run,expr)=>JSON.parse(run('JSON.stringify('+expr+')'));
const grab=(form,head)=>{const i=form.indexOf(head);assert.notEqual(i,-1,head);const rest=form.slice(i),k=rest.indexOf('\n\n');return (k<0?rest:rest.slice(0,k)).trim()};
const addBlock=(run,src)=>{run(`window.__up=reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'v81')`);return J(run,'window.__up')};

/* ---------- 1. 전체 양식 구단·계정·분량 안내 ---------- */

test('전체 양식(v81)에 기본 구단 7종·구단 추가 양식·계정 추가 양식·분량·대댓글·에타 글쓴이 안내가 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/^\[MYVERSE 일괄 등록 전체 양식 \(v82 기준\)\]/);
 for(const s of ['■ 기본 구단 목록 (7종','■ 구단 추가 양식','■ 계정 추가 양식','■ 작성 분량·디테일 요청','■ 에타·커뮤니티 글쓴이 배지'])assert.ok(form.includes(s),s);
 for(const s of ['분량은 넉넉하게','살아 있는 디테일','여러 플랫폼 섞어서','대댓글(답글)은 꼭 넣어 주세요','ㄴ **달빛 (@dalbit_01)** 대댓글 내용','**글쓴이** 내용','**익명1**','**익명2**','글쓴이 배지'])assert.ok(form.includes(s),s);
 // CL의 7종 구단 이름·영문·색이 그대로 들어 있다
 const cl=J(run,'CL');
 assert.equal(cl.length,7);
 for(const c of cl){
  assert.ok(form.includes(`- ${c[0]} | ${c[1]} | ${c[2]} | ${c[3]}`),c[0]);
  assert.ok(form.includes(`보조 ${c[4]}`),c[0]+' 보조색');
 }
 assert.ok(form.includes('아렌 브루인스와 아렌 베어스'),'짧은 [아렌] 태그 충돌 안내');
 assert.ok(form.includes('먼저 나온 구단'),'먼저 나온 구단에 붙는다는 안내');
});

/* ---------- 2. 구단 추가 양식 파싱·등록 ---------- */

test('전체 양식의 구단 추가 양식을 그대로 붙여넣으면 구단이 경고·오류 없이 등록된다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 const block=grab(form,'@: 구단 추가');
 const p=J(run,`parse(${JSON.stringify(block)})`);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'clubadd');
 assert.deepEqual(p.items.map(c=>c.name),['별빛 세이버스','네뷸라 위스퍼스']);
 assert.deepEqual(p.items[0],{name:'별빛 세이버스',en:'STARLIGHT SABERS',emoji:'⚔️',color:'#5B6EE1',sub:'#b8c2ff',short:''});
 assert.deepEqual(p.items[1],{name:'네뷸라 위스퍼스',en:'NEBULA WHISPER',emoji:'🌌',color:'#7A4FB5',sub:'#c9b3ea',short:''});
 const up=addBlock(run,block);
 assert.deepEqual(up.errors||[],[]);
 assert.equal(up.clubAdds,2);
 assert.equal(up.ids.length,0);
 assert.deepEqual(up.clubNew,['별빛 세이버스','네뷸라 위스퍼스']);
 const w=J(run,'W()');
 assert.equal(w.clubs.length,9,'기본 7종 + 새 구단 2종');
 const star=w.clubs.find(c=>c.name==='별빛 세이버스');
 assert.equal(star.en,'STARLIGHT SABERS');assert.equal(star.emoji,'⚔️');assert.equal(star.color,'#5B6EE1');assert.equal(star.sub,'#b8c2ff');assert.equal(star.short,'별빛');
 assert.equal(w.clubs.find(c=>c.name==='루나 래빗츠').color,'#D68FA5','기존 구단 보존');
 assert.equal(J(run,'W().uploads.length'),1,'업로드 기록이 남는다');
 // 같은 양식을 다시 넣으면 새로 만들지 않고 같은 이름을 수정한다
 const up1=up.id;
 const again=addBlock(run,block.replace('#5B6EE1','#112233'));
 assert.equal(again.clubAdds,2);
 assert.equal(J(run,'W().clubs.length'),9);
 assert.equal(J(run,"W().clubs.find(c=>c.name==='별빛 세이버스').color"),'#112233');
 // 일괄 취소하면 고친 구단은 이전 값으로, 새로 만든 구단은 지운다
 run(`ui.arm='u'+window.__up.id;undo(window.__up.id)`);
 assert.equal(J(run,'W().clubs.length'),9);
 assert.equal(J(run,"W().clubs.find(c=>c.name==='별빛 세이버스').color"),'#5B6EE1');
 run(`ui.arm='u'+${JSON.stringify(up1)};undo(${JSON.stringify(up1)})`);
 assert.equal(J(run,'W().clubs.length'),7);
});

test('구단 추가는 한 줄 | 형식과 키: 값 형식 모두 읽고, 잘못된 줄은 무시한다',()=>{
 const {run}=fixture();
 const src=`@: 구단 추가\n★ 테스트 클럽 | TEST CLUB | 🎯 | #123456\n | | |\n\n■ 설명 줄은 구단이 아니다`;
 const p=J(run,`parse(${JSON.stringify(src)})`);
 assert.equal(p.platform,'clubadd');
 assert.equal(p.items.length,1);
 assert.equal(p.items[0].name,'★ 테스트 클럽');
 const kv=`@: 구단 추가\n구단: 키값 클럽\n영문: KEY CLUB\n이모지: 🔑\n대표색: #abcdef\n보조색: #fedcba`;
 const q=J(run,`parse(${JSON.stringify(kv)})`);
 assert.equal(q.platform,'clubadd');
 assert.deepEqual(q.items[0],{name:'키값 클럽',en:'KEY CLUB',emoji:'🔑',color:'#abcdef',sub:'#fedcba',short:''});
});

/* ---------- 3. 계정 추가 양식 파싱·등록 ---------- */

test('전체 양식의 계정 추가 양식을 그대로 붙여넣으면 계정이 필드까지 오류 없이 등록된다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 const block=grab(form,'@: 계정 추가');
 const p=J(run,`parse(${JSON.stringify(block)})`);
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'accadd');
 assert.deepEqual(p.items.map(a=>a.id),['seoa.daily','chadoyoon31']);
 const up=addBlock(run,block);
 assert.deepEqual(up.errors||[],[]);
 assert.equal(up.accAdds,2);
 assert.equal(up.ids.length,0);
 const w=J(run,'W()');
 const a=w.accounts.find(x=>x.id==='seoa.daily');
 assert.equal(a.nick,'윤서아');assert.equal(a.platform,'인스타');assert.equal(a.type,'인플루언서');assert.equal(a.club,'루나 래빗츠');
 assert.equal(a.bio,'일상·뷰티·패션');assert.equal(a.emoji,'🌷');assert.equal(a.verified,true);assert.ok(!a.protected);
 assert.equal(a.followers,240000);assert.equal(a.following,88);
 const b=w.accounts.find(x=>x.id==='chadoyoon31');
 assert.equal(b.nick,'차도윤');assert.equal(b.platform,'X');assert.equal(b.type,'선수');assert.equal(b.club,'루나 래빗츠');
 assert.equal(b.bio,'루나 래빗츠 #31 외야수');assert.equal(b.emoji,'⚾');assert.equal(b.verified,true);
 assert.equal(b.protected,true);assert.equal(b.unprivAt,'2026-12-31 18:00');
 assert.equal(b.followers,'18.2만');assert.equal(b.following,12);
 // 같은 양식을 다시 넣으면 중복 없이 수정한다
 const up1=up.id;
 addBlock(run,block.replace('윤서아','윤서아2'));
 assert.equal(J(run,'W().accounts.length'),2);
 assert.equal(J(run,"W().accounts.find(a=>a.id==='seoa.daily').nick"),'윤서아2');
 // 일괄 취소하면 고친 계정은 이전 값으로, 새로 만든 계정은 지운다
 run(`ui.arm='u'+window.__up.id;undo(window.__up.id)`);
 assert.equal(J(run,'W().accounts.length'),2);
 assert.equal(J(run,"W().accounts.find(a=>a.id==='seoa.daily').nick"),'윤서아');
 run(`ui.arm='u'+${JSON.stringify(up1)};undo(${JSON.stringify(up1)})`);
 assert.equal(J(run,'W().accounts.length'),0);
});

test('계정 추가는 관리 탭 형식(아이디 | 닉네임 | 이모지 | 유형 | 구단 | 파딱 | 비계) 한 줄도 읽고, 인스타 화면 의존 값이 없다',()=>{
 const {run}=fixture();
 const src='@: 계정 추가\nminchae.zip | 민채 | 🌙 | 팬 | 루나 래빗츠 | Y | N | | 1,200 | 35 | 루나 래빗츠 직관러 | 인스타';
 const p=J(run,`parse(${JSON.stringify(src)})`);
 assert.equal(p.platform,'accadd');
 assert.equal(p.items[0].id,'minchae.zip');
 assert.equal(p.items[0].nick,'민채');
 assert.equal(p.items[0].verified,true);
 assert.equal(p.items[0].protected,false);
 assert.equal(p.items[0].followers,1200);
 assert.equal(p.items[0].following,35);
 assert.equal(p.items[0].bio,'루나 래빗츠 직관러');
 assert.equal(p.items[0].platform,'인스타');
 const up=addBlock(run,src);
 assert.deepEqual(up.errors||[],[]);
 assert.equal(J(run,"W().accounts.find(a=>a.id==='minchae.zip').nick"),'민채');
});

test('미리보기에서 구단 추가·계정 추가 블록이 따로 표시되고 미인식 0개로 센다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 const clubBlock=grab(form,'@: 구단 추가'),accBlock=grab(form,'@: 계정 추가');
 run(`ui.pv={blocks:[${JSON.stringify(clubBlock)},${JSON.stringify(accBlock)}]};window.__pv=pvHtml(W())`);
 const pv=run('window.__pv');
 assert.ok(pv.includes('<span class=tag>구단 추가</span>'));
 assert.ok(pv.includes('<span class=tag>계정 추가</span>'));
 assert.ok(pv.includes('구단 추가 2'));
 assert.ok(pv.includes('계정 추가 2'));
 assert.ok(pv.includes('미인식 0'));
 assert.ok(!pv.includes('⚠ 양식 확인'));
});

/* ---------- 4. copyFullForm 현재 세계관 구단 반영 ---------- */

test('기본 구단 그대로면 복사 양식은 FULL_FORM_TEXT와 같고, 사용자 구단이 있으면 실제 등록 구단을 붙인다',async()=>{
 const f=fixture({clipboard:true});
 f.run(`window.__btn={textContent:'전체 양식 복사',dataset:{},isConnected:true}`);
 await f.run('copyFullForm(window.__btn)');
 assert.equal(f.calls.clipboard[0],f.run('FULL_FORM_TEXT'));
 assert.ok(!f.calls.clipboard[0].includes('■ 현재 세계관 등록 구단'));
 // 세계관 구단을 바꾸면 구단 안내 아래에 실제 등록 구단이 붙는다
 f.run(`W().clubs=W().clubs.filter(c=>c.name!=='마린 돌핀스');W().clubs.push({name:'로얄 울브스',en:'ROYAL WOLVES',short:'로얄',emoji:'🐺',color:'#3A4A6B',sub:'#9db0d9'});`);
 await f.run('copyFullForm(window.__btn)');
 const text=f.calls.clipboard[1];
 assert.ok(text.includes('■ 현재 세계관 등록 구단 (실제 반영 · 7종)'));
 assert.ok(text.includes('- 로얄 울브스 | ROYAL WOLVES | 🐺 | #3A4A6B | 보조 #9db0d9'));
 const customSec=text.slice(text.indexOf('■ 현재 세계관 등록 구단'),text.indexOf('■ 구단 추가 양식'));
 assert.ok(!customSec.includes('마린 돌핀스'),'실제 반영 목록에는 빠진 구단이 없다');
 assert.equal((customSec.match(/^- .* \| /gm)||[]).length,7,'실제 등록 구단 7종만 나열');
 assert.ok(text.indexOf('■ 현재 세계관 등록 구단')>text.indexOf('■ 기본 구단 목록'));
 assert.ok(text.indexOf('■ 현재 세계관 등록 구단')<text.indexOf('■ 구단 추가 양식'));
 assert.equal(f.run('fullFormText(W())'),text);
});

/* ---------- 5. 인스타그램 댓글은 아이디만 ---------- */

test('인스타그램 댓글·대댓글은 닉네임이나 @ 없이 아이디만 보여 주고, 파딱 배지는 아이디 옆에 붙는다',()=>{
 const {run}=fixture();
 const src=`@: Instagram | 루나 (@luna.archive)\n**작성일** 2026-12-25 12:00\n[이미지 1: 사진 | 캡션]\n본문\n**댓글**\n**민채 (@minchae.zip)** 너무 예뻐요 ㅠㅠ\nㄴ **정이서 (@yiseo.zip)** 인정이요\nㄴㄴ **minchae.zip** 진짜요?\n**소소 (@soso.archive)** 와\n**겨울 (@winter_34)** 저도\n**plain_fan** 닉네임 없는 댓글`;
 const up=addBlock(run,src);
 assert.deepEqual(up.errors||[],[]);
 run(`W().accounts.find(a=>a.id==='minchae.zip').verified=true;window.__icm=icm(vis(W(),'ig')[0],W())`);
 const m=run('window.__icm');
 assert.match(m,/<b>minchae\.zip<\/b><svg class="vfb vfb-ig"[^>]*aria-label="인증 배지"/);
 assert.match(m,/<b>minchae\.zip<\/b>(?:<svg[\s\S]*?<\/svg>)? <span class=pw>너무 예뻐요 ㅠㅠ<\/span>/);
 assert.match(m,/<b>yiseo\.zip<\/b> <span class=pw>인정이요<\/span>/);
 assert.match(m,/<b>soso\.archive<\/b> <span class=pw>와<\/span>/);
 assert.match(m,/<b>winter_34<\/b> <span class=pw>저도<\/span>/);
 assert.ok(m.includes('<b>plain_fan</b>'));
 assert.ok(!m.includes('민채 @minchae.zip'));
 assert.ok(!m.includes('@minchae.zip'));
 assert.ok(!m.includes('@yiseo.zip'));
 assert.ok(!m.includes('민채'));
 assert.ok(!m.includes('정이서'));
 assert.ok(!m.includes('소소'));
 assert.ok(!m.includes('겨울'));
 // 파딱(인증) 계정이면 아이디 오른쪽에 별 배지 SVG가 붙는다(민채 댓글 2개)
 assert.equal((m.match(/aria-label="인증 배지"/g)||[]).length,2);
 // 피드 미리보기(댓글 모두 보기)도 같은 icm을 쓴다
 run(`ui.sc=vis(W(),'ig')[0].id;window.__feed=igView(W())`);
 const feed=run('window.__feed');
 assert.ok(feed.includes('<b>minchae.zip</b>'));
 assert.ok(!feed.includes('@minchae.zip'));
});

/* ---------- 6. 버전 ---------- */

test('서비스워커 캐시 이름이 myverse-cloud-shell-v82이다',()=>{
 assert.ok(fs.readFileSync(path.join(__dirname,'sw.js'),'utf8').includes("const cacheName='myverse-cloud-shell-v82';"));
});
