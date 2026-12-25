const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const app=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture({clipboard='ok',exec=true}={}){
 const elements={},calls={clipboard:[],exec:[],appended:[],removed:[]},timers=[];let tid=0;
 const toast={id:'fc-toast',textContent:'',hidden:true,isConnected:true};elements['fc-toast']=toast;
 const document={
  getElementById:id=>elements[id]||null,
  querySelector:()=>null,
  createElement:tag=>({tagName:String(tag).toUpperCase(),value:'',style:{},attrs:{},selected:false,isConnected:false,
   setAttribute(k,v){this.attrs[k]=v},select(){this.selected=true},
   setSelectionRange(a,b){this.range=[a,b]},
   remove(){this.isConnected=false;calls.removed.push(this)}}),
  body:{
   appendChild(el){el.isConnected=true;calls.appended.push(el);return el},
   removeChild(el){el.isConnected=false;calls.removed.push(el)}
  },
  execCommand(cmd){calls.exec.push(cmd);if(exec==='throw')throw new Error('nope');return exec===true}
 };
 const navigator={};
 if(clipboard==='ok')navigator.clipboard={writeText:async t=>{calls.clipboard.push(t)}};
 else if(clipboard==='reject')navigator.clipboard={writeText:async t=>{calls.clipboard.push(t);throw new Error('NotAllowedError')}};
 const ctx=vm.createContext({
  console,structuredClone,ResizeObserver:class{},window:{},navigator,document,
  viewState:{top(){},clearComposer(){},focusReply(){},back(){}},alert(){},
  setTimeout(fn,ms){const id=++tid;timers.push({id,fn,ms,cleared:false});return id},
  clearTimeout(id){const t=timers.find(x=>x.id===id);if(t)t.cleared=true}
 });
 vm.runInContext(app,ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=c=>vm.runInContext(c,ctx);
 run(`const w=mkWorld('테스트');w.id='world-a';S={cur:w.id,worlds:[w]};save=()=>{};render=()=>{};`);
 return {run,ctx,calls,timers,toast};
}
const sections=form=>{
 const chunks=form.split(/\n\n---\n\n(?=\d+\) )/),out={};
 for(const c of chunks.slice(1)){const nl=c.indexOf('\n'),m=c.slice(0,nl).match(/^(\d+)\)/);out[m[1]]=c.slice(nl+1)}
 return out;
};
test('관리 탭 일괄 업로드 영역에 전체 양식 복사 버튼과 안내 토스트가 있어요',()=>{
 const f=fixture();
 const view=f.run('adminView(W())');
 assert.ok(view.includes('<b>텍스트 일괄 업로드</b>'));
 assert.ok(view.includes('<button type=button class=fc-copy onclick="copyFullForm(this)">전체 양식 복사</button>'));
 assert.ok(view.includes('id=fc-toast class=fc-toast role=status aria-live=polite hidden'));
 assert.notEqual(view.indexOf('전체 양식 복사'),-1);
 assert.ok(view.indexOf('전체 양식 복사')<view.indexOf('<textarea id=ut'),'양식 복사 버튼은 입력창 가까이, 입력창보다 위에 있어요');
});
test('복사되는 양식에 v77 기준 16종과 2026-12-14 정정·에타 기사 카드·인스타 DM 카드·인스타 스토리 무물·X 익명 질문함·은행·작성일 안내가 들어 있어요',()=>{
 const f=fixture();
 const form=f.run('FULL_FORM_TEXT');
 for(const s of [
  '@: Instagram | 계정아이디','@: Instagram Story | 계정아이디','@: Instagram DM | @계정1, @계정2','@: X | 계정아이디',
  '@: YouTube | 채널명','@: YouTube Community | 채널명','@: **M SPORTS | 언론사명 | 기자이름**',
  '@: **커뮤니티**','**[루나 래빗츠] 커뮤니티 글 제목입니다**','**조회수** 1240','**추천수** 48',
  '**닉네임2** [루멘 폭시스]','**닉네임** [루나 래빗츠] 추가할 댓글 내용',
  '@: 에타 | 자유게시판','[M스포츠: m-sports-slug-01]','[기사: 기사 제목]',
  '@: 댓글 추가 | 커뮤니티 | 글 제목','@: 댓글 추가 | 에타 | 글 제목',
  'EP.01 | 에피소드 제목','**작성일** YYYY-MM-DD HH:mm','오른쪽: 인물A','오른쪽: 인물B',
  '[커뮤니티: 게시글 제목]','[에타: 에타 글 제목]','[인스타: @아이디 | 캡션 또는 본문 키워드]',
  '[인스스: @아이디 | 스토리 키워드]','[인스타 DM: @아이디 | 메시지 키워드]','[유튜브: 영상 제목]','[유튜브 커뮤니티: 채널명 | 키워드]',
  '12) 인스타 스토리 무물 — 질문 스티커','13) 인스타 스토리 무물 — 답변 스토리','**무물** 질문 스티커','**무물** 답변 스토리',
  '**무물제목** 무엇이든 물어보세요','**질문** 오늘 경기 어땠어요?','**질문자** 익명','**답변** 9회말 끝내기 역전승이었어요!',
  '[무물: 질문 | 답변]·[무물질문: 질문]·[무물: 질문]',
  '14) X 익명 질문함 (페잉·스핀스핀·에스크)','15) X 익명 질문함 — 한 줄 태그',
  '**질문함** 스핀스핀','**질문** 디자인팀에서 제일 힘든 순간은?','**답변** 마감 하루 전날... 그래도 재밌어요!',
  '[페잉: 오늘 뭐 입었어? | 응원 유니폼 입고 직관 갔다!]','[페잉: 질문 | 답변]·[스핀스핀: 질문 | 답변]·[에스크: 질문 | 답변]',
  '16) 은행 (통장 놀이)','@: 은행','통장: 생활비 통장 (루나뱅크 | 1002-123-456789)','예금주: 이설','초기잔액: 1500000',
  '2026-12-25 14:20 | -6,500 | 스타벅스 | 아아, 딸기라떼','2026-12-25 09:00 | +2,400,000 | 구단 급여 | 12월 월급',
  '멤버: 이설, 강현우','2026-12-25 18:10 | -18,000 | 케이크 | 생일 축하 | 강현우','공유통장(커플·모임통장)'
 ])assert.ok(form.includes(s),s);
 assert.equal((form.match(/^\d+\) /gm)||[]).length,16);
 assert.ok(!form.includes('**[루멘 폭시스]**'),'댓글 [구단명]은 ** 밖에 있어야 해요');
});
test('복사되는 16종 양식이 v56 파서로 경고 없이 인식돼요',()=>{
 const f=fixture(),form=f.run('FULL_FORM_TEXT'),sec=sections(form);
 assert.deepEqual(Object.keys(sec).sort((a,b)=>Number(a)-Number(b)),['1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16']);
 const P=n=>JSON.parse(f.run(`JSON.stringify(parse(${JSON.stringify(sec[n])}))`));
 const expected={'1':'ig','2':'igs','3':'dm','4':'x','5':'yt','6':'ytc','7':'ms','8':'cm','9':'eta','11':'story','12':'igs','13':'igs','14':'x','15':'x','16':'bank'};
 for(const [n,pl] of Object.entries(expected)){
  const p=P(n);
  assert.equal(p.bad,undefined,`${n}번: ${p.bad}`);
  assert.equal(p.platform,pl,`${n}번 플랫폼`);
  assert.deepEqual(p.warns||[],[],`${n}번 경고`);
  if(n!=='16')assert.equal(p.dateMissing,false,`${n}번 작성일 인식`);
 }
 const cm=P('8');
 assert.equal(cm.title,'[루나 래빗츠] 커뮤니티 글 제목입니다');
 assert.equal(cm.author,'닉네임');assert.equal(cm.views,1240);assert.equal(cm.up,48);
 assert.deepEqual(cm.msRefs,['m-sports-slug-01']);
 assert.equal(cm.comments.length,3);
 assert.equal(cm.comments[1].re,0);assert.equal(cm.comments[1].cmPersonHint,'text:person-1');
 assert.equal(cm.comments[2].a,'닉네임2');assert.equal(cm.comments[2].cmClubHint,'루멘 폭시스');
 const eta=P('9');
 assert.equal(eta.title,'에타 글 제목입니다');assert.equal(eta.board,'자유게시판');
 assert.equal(eta.likes,12);assert.equal(eta.scrap,3);assert.deepEqual(eta.msRefs,['m-sports-slug-01']);
 assert.ok(eta.body.includes('[M스포츠: m-sports-slug-01]'));
 const ca=sec['10'].split(/\n\n(?=@: )/).map(b=>JSON.parse(f.run(`JSON.stringify(parse(${JSON.stringify(b)}))`)));
 assert.equal(ca.length,2);
 assert.deepEqual(ca.map(p=>[p.platform,p.target,p.query]),[['ca','cm','글 제목'],['ca','eta','글 제목']]);
 assert.equal(ca[0].comments.length,2);assert.equal(ca[0].comments[1].re,0);
 assert.equal(ca[1].comments.length,1);assert.equal(ca[1].comments[0].a,'익명3');
 const x=P('4');assert.equal(x.quote,'user_b');assert.equal(x.quoteHint,'트윗 키워드');
 assert.equal(x.rt,320);assert.equal(x.likes,1890);assert.equal(x.views,45000);
 const yt=P('5');assert.equal(yt.title,'영상 제목입니다');assert.equal(yt.len,'12:34');
 assert.equal(yt.views,54000);assert.equal(yt.likes,3200);assert.equal(yt.tl.length,2);assert.equal(yt.comments.length,2);
 const ytc=P('6');assert.deepEqual(ytc.poll.map(o=>[o.o,o.v]),[['선택지 1',60],['선택지 2',40]]);
 assert.equal(ytc.likes,890);
 const ms=P('7');assert.equal(ms.msKey,'m-sports-slug-01');assert.deepEqual(ms.msReactions,[0,120,45,12]);
 assert.equal(ms.msComments,true);assert.equal(ms.comments.length,2);assert.equal(ms.comments[0].up,12);
 const dm=P('3');assert.deepEqual(dm.members,['계정1','계정2']);assert.equal(dm.msgs.length,3);assert.ok(dm.msgs[1].media);
 const muPrompt=P('12');assert.deepEqual(JSON.parse(f.run(`JSON.stringify(${JSON.stringify(muPrompt.mumu)})`)),{kind:'prompt',title:'무엇이든 물어보세요',question:'',asker:'',answer:''});
 const muAnswer=P('13');assert.equal(muAnswer.mumu.kind,'answer');assert.equal(muAnswer.mumu.question,'오늘 경기 어땠어요?');assert.equal(muAnswer.mumu.asker,'익명');assert.equal(muAnswer.mumu.answer,'9회말 끝내기 역전승이었어요!');
 const xq14=P('14');assert.equal(xq14.mumu.kind,'answer');assert.equal(xq14.mumu.box,'스핀스핀');assert.equal(xq14.mumu.question,'디자인팀에서 제일 힘든 순간은?');assert.equal(xq14.mumu.asker,'익명');assert.equal(xq14.mumu.answer,'마감 하루 전날... 그래도 재밌어요!');
 assert.equal(xq14.body,'오늘 질문함에 답변 올려요.');
 const xq15=P('15');assert.equal(xq15.mumu.kind,'answer');assert.equal(xq15.mumu.box,'페잉');assert.equal(xq15.mumu.question,'오늘 뭐 입었어?');assert.equal(xq15.mumu.answer,'응원 유니폼 입고 직관 갔다!');
 assert.equal(xq15.body,'오늘의 질문함 답변');
 const st=P('11');assert.equal(st.no,'01');assert.equal(st.title,'에피소드 제목');
 assert.equal(st.date,'2026년 12월 20일');assert.equal(st.place,'잠실야구장');assert.equal(st.rightSpeaker,'인물A');
 for(const tag of ['[커뮤니티: 게시글 제목]','[에타: 에타 글 제목]','[인스타: @아이디 | 캡션 또는 본문 키워드]','[인스스: @아이디 | 스토리 키워드]','[인스타 DM: @아이디 | 메시지 키워드]','[유튜브: 영상 제목]','[유튜브 커뮤니티: 채널명 | 키워드]','[기사: 기사 제목]','[M스포츠: m-sports-slug-01]'])assert.ok(st.body.includes(tag),tag);
});
test('전체 양식 복사 버튼은 클립보드에 양식을 쓰고 토스트로 알려 줘요',async()=>{
 const f=fixture();
 f.ctx.btn={textContent:'전체 양식 복사',dataset:{},isConnected:true};
 const ok=await f.run('copyFullForm(btn)');
 assert.equal(ok,true);
 assert.deepEqual(f.calls.clipboard,[f.run('FULL_FORM_TEXT')]);
 assert.equal(f.calls.exec.length,0);
 assert.equal(f.toast.textContent,'전체 양식을 복사했어요!');assert.equal(f.toast.hidden,false);
 assert.equal(f.ctx.btn.textContent,'복사됨');
 const toastTimer=f.timers.find(t=>t.ms===2000);assert.ok(toastTimer);toastTimer.fn();
 assert.equal(f.toast.hidden,true);
 const btnTimer=f.timers.find(t=>t.ms===1600);assert.ok(btnTimer);btnTimer.fn();
 assert.equal(f.ctx.btn.textContent,'전체 양식 복사');
});
test('iOS Safari처럼 writeText가 실패하면 textarea와 execCommand 복사로 넘어가요',async()=>{
 const f=fixture({clipboard:'reject',exec:true});
 f.ctx.btn={textContent:'전체 양식 복사',dataset:{},isConnected:true};
 const ok=await f.run('copyFullForm(btn)');
 const text=f.run('FULL_FORM_TEXT');
 assert.equal(ok,true);
 assert.deepEqual(f.calls.clipboard,[text]);
 assert.deepEqual(f.calls.exec,['copy']);
 assert.equal(f.calls.appended.length,1);
 const ta=f.calls.appended[0];
 assert.equal(ta.tagName,'TEXTAREA');assert.equal(ta.value,text);
 assert.equal(ta.attrs.readonly,'');assert.equal(ta.selected,true);
 assert.deepEqual(ta.range,[0,text.length]);
 assert.equal(ta.isConnected,false);
 assert.equal(f.calls.removed.includes(ta),true);
 assert.equal(f.toast.textContent,'전체 양식을 복사했어요!');
});
test('클립보드 API가 아예 없거나 execCommand도 실패하면 실패 안내를 띄워요',async()=>{
 for(const exec of [false,'throw']){
  const f=fixture({clipboard:'none',exec});
  f.ctx.btn={textContent:'전체 양식 복사',dataset:{},isConnected:true};
  const ok=await f.run('copyFullForm(btn)');
  assert.equal(ok,false);
  assert.match(f.toast.textContent,/복사하지 못했어요/);
  assert.equal(f.toast.hidden,false);
  assert.equal(f.ctx.btn.textContent,'복사 실패');
  assert.equal(f.calls.appended[0].isConnected,false);
 }
});
