const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function setup(){
 const elements={},alerts=[];
 const context=vm.createContext({Date:class extends Date{static now(){return new Date('2026-04-10T18:30').getTime()}},console,structuredClone,ResizeObserver:class{},window:{},alert:s=>alerts.push(s),document:{getElementById:id=>elements[id]||null}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'world',worlds:[{id:'world',name:'테스트',vdate:'2026-04-10T18:30',posts:[],accounts:[],clubs:mkClubs(),hashes:[],uploads:[],channels:[],subs:[],liked:{},pv:{}}]};save=()=>{};render=()=>{};`);
 return {run,context,elements,alerts,field(id,value){elements[id]={value,checked:false,setCustomValidity(){},reportValidity(){this.invalid=true}};return elements[id]}};
}
const kinds=[['Instagram | alice','ig'],['Instagram Story | alice','igs'],['Twitter | alice','x'],['KBO 공식 팬 커뮤니티','cm'],['YouTube | 채널','yt'],['YouTube Community | 채널','ytc']];
const block=(head,date)=>`@: **${head}**\n${date===undefined?'':'**작성일** '+date+'\n'}\n${head.startsWith('YouTube |')?'**제목** 제목\n**설명**\n':'**제목**\n'}본문\n${head.includes('커뮤니티')?'작성자 | **오션팬**\n':''}[이미지 1: 사진]\n**좋아요** 10\n**댓글**\n**bob** 댓글\nㄴ **alice** 답글`;
for(const [head,platform] of kinds){
 test(`${platform}: 날짜·시간 및 날짜만 인식, 댓글/이미지 보존`,()=>{
  const {run,context}=setup();context.b=block(head,'2023-05-15 14:30');
  assert.equal(run('parse(b).platform'),platform);
  assert.equal(run('msDateField(parse(b).postTime)'),'2023-05-15T14:30');
  assert.equal(run('parse(b).comments.length'),2);
  assert.equal(run('parse(b).comments[1].re'),0);
  assert.equal(run('parse(b).body.includes("작성일")'),false);
  assert.ok(run('parse(b).imgs.length')>=1);
  context.b=block(head,'2023-05-15');assert.equal(run('msDateField(parse(b).postTime)'),'2023-05-15T00:00');
 });
 test(`${platform}: 기존 형식과 새 형식의 본문·메타데이터 호환`,()=>{
  const {run,context}=setup();context.old=block(head);context.next=block(head,'2023-05-15 14:30');
  assert.equal(run('(()=>{const a=parse(old),b=parse(next);delete a.raw;delete b.raw;delete b.postTime;for(const p of [a,b]){delete p.dateMissing;delete p.warns;delete p.warn}return JSON.stringify(a)===JSON.stringify(b)})()'),true);
 });
}
test('잘못된 날짜와 중복 작성일 거부',()=>{
 const {run,context}=setup();
 for(const value of ['2023-02-29','2024-02-30','2023-13-01','2023-05-15 24:00','2023-05-15 12:60','', 'yesterday']){context.b=block('Instagram | alice',value);assert.ok(run('parse(b).bad'),value)}
 context.b=block('Instagram | alice','2024-02-29');assert.equal(run('parse(b).bad'),undefined);
 context.b=block('Instagram | alice','2023-05-15\n**작성일** 2023-05-16');assert.ok(run('parse(b).bad'));
});
test('댓글의 작성일 닉네임을 메타데이터로 처리하지 않음',()=>{
 const {run,context}=setup();context.b='@: **Twitter | alice**\n본문\n**댓글**\n**작성일** 날짜 이야기';
 assert.equal(run('parse(b).comments[0].a'),'작성일');assert.equal(run('parse(b).postTime'),undefined);
});
test('혼합 일괄 등록: 개별 날짜, 기존 기본 시각, 미래 글 즉시 표시, 실제 날짜 순 정렬',()=>{
 const {run,context}=setup();context.blocks=[block('Twitter | alice','2023-05-15 14:30'),block('Twitter | bob'),block('Twitter | carol','2027-01-01 09:00'),block('Twitter | dave','2020-01-01')];
 const before=run('W().vdate');
 run('reg(W(),blocks,postNow(W())-3*180000,"test")');
 assert.equal(run('W().posts.length'),4);assert.equal(run('W().vdate'),before);
 assert.equal(run('msDateField(W().posts[1].time)'),'2026-04-10T18:24');
 assert.equal(run('vis(W(),"x").map(p=>p.author).join(",")'),'carol,bob,alice,dave');
 assert.equal(run('vis(W(),"x").length'),4);
 assert.equal(run('W().posts[0].comments[0].time-W().posts[0].time'),420000);
 assert.equal(run('W().posts[0].comments[1].time-W().posts[0].time'),840000);
 run('W().vdate="2027-01-01T09:00"');assert.equal(run('vis(W(),"x")[0].author'),'carol');
});
test('중복 등록 방지 및 잘못된 날짜 제외',()=>{
 const {run,context}=setup();context.blocks=[block('Instagram | alice','2023-05-15'),block('Instagram | bob','2023-02-30')];
 run('reg(W(),blocks,postNow(W()),"test")');const before=run('JSON.stringify(W().posts)');
 assert.equal(run('reg(W(),blocks,postNow(W()),"again").skip'),1);assert.equal(run('JSON.stringify(W().posts)'),before);
});
test('M SPORTS 입력·수정 형식과 등록 결과 유지',()=>{
 const {run}=setup();run('reg(W(),[splitBlocks(MS_SAMPLE)[0]],postNow(W()),"ms")');
 assert.equal(run('W().posts[0].platform'),'ms');
 assert.equal(run('msDateField(W().posts[0].time)'),'2026-04-10T18:30');
 assert.equal(run('msDateField(W().posts[0].msUpdated)'),'2026-04-10T19:00');
});
for(const [head,platform] of kinds){
 test(`${platform}: 직접 작성 날짜 저장`,()=>{
  const {run,field}=setup();
  if(platform.startsWith('yt')){
   for(const [id,value] of Object.entries({yp_tm:'2023-05-15T14:30',yp_k:platform==='yt'?'vid':'com',yp_nc:'새 채널',yp_t:'제목',yp_len:'1:00',yp_v:'100',yp_l:'10',yp_th:'사진',yp_b:'본문',yp_tl:'',yp_po:''}))field(id,value);
   run('ui.yp={k:"vid"};ypSave()');
  }else{
   for(const [id,value] of Object.entries({n_tm:'2023-05-15T14:30',n_pl:platform,n_body:'본문',n_new:'alice',n_nick:'오션팬',n_title:'제목',n_club:'오션 샤크스'}))field(id,value);
   run('ui.np={};npSave()');
  }
  assert.equal(run('W().posts.length'),1);assert.equal(run('W().posts[0].platform'),platform);
  assert.equal(run('msDateField(W().posts[0].time)'),'2023-05-15T14:30');assert.equal(run('W().vdate'),'2026-04-10T18:30');
 });
}
test('기존 게시물 날짜 변경: 댓글·답글 간격과 데이터 보존, 정렬 즉시 반영',()=>{
 const {run,context,field}=setup();context.blocks=[block('Twitter | alice','2023-05-15'),block('Twitter | bob','2024-05-15')];
 run('reg(W(),blocks,postNow(W()),"test");ui.ed=W().posts[0].id;W().posts[0].imgs[0].img="original-image";W().liked[ui.ed]=true;');
 const previous=JSON.parse(run('JSON.stringify(FP(ui.ed))'));
 for(const [id,value] of Object.entries({e_tm:'2025-05-15T14:30',e_a:previous.author,e_b:previous.body,e_l:'10',e_v:'0',e_r:'0',e_ca0:'bob',e_ct0:'댓글',e_ca1:'alice',e_ct1:'답글'}))field(id,value);
 run('saveEd()');const next=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.equal(run('vis(W(),"x")[0].author'),'alice');
 assert.equal(next.comments[0].time-next.time,previous.comments[0].time-previous.time);
 assert.equal(next.comments[1].time-next.time,previous.comments[1].time-previous.time);
 for(const key of ['imgs','lk','likes','id','upl','h','seq'])assert.deepEqual(next[key],previous[key],key);
 assert.equal(run('W().liked[W().posts[0].id]'),true);assert.equal(run('W().vdate'),'2026-04-10T18:30');
});
test('기존 시각 없는 댓글도 날짜 변경 시 상대 시각 유지',()=>{
 const {run,context}=setup();context.b=block('Instagram | alice','2023-05-15');
 run('reg(W(),[b],postNow(W()),"test");W().posts[0].comments.forEach(c=>delete c.time);setPostTime(W().posts[0],postParseDate("2020-01-01"),W());');
 assert.equal(run('W().posts[0].comments[0].time-W().posts[0].time'),420000);
 assert.equal(run('W().posts[0].comments[1].time-W().posts[0].time'),840000);
});
test('잘못된 수정 시각은 게시물 데이터를 변경하지 않음',()=>{
 const {run,context,field}=setup();context.b=block('Twitter | alice');run('reg(W(),[b],postNow(W()),"test");ui.ed=W().posts[0].id');
 field('e_b','덮어쓰면 안 됨');field('e_tm','');const before=run('JSON.stringify(W())');run('saveEd()');
 assert.equal(run('JSON.stringify(W())'),before);assert.ok(run('ui.ed'));
});
test('작성·수정 UI 기본값은 실제 현재시간 또는 기존 작성일',()=>{
 const {run,context}=setup();run('ui.np={pl:"ig"};ui.yp={k:"vid"}');
 assert.match(run('npHtml(W())'),/id="n_tm"[^>]*value="2026-04-10T18:30"/);
 assert.match(run('ypHtml(W())'),/id="yp_tm"[^>]*value="2026-04-10T18:30"/);
 context.b=block('Instagram | alice','2023-05-15 14:30');run('reg(W(),[b],postNow(W()),"test");ui.ed=W().posts[0].id');
 assert.match(run('edHtml(W())'),/id="e_tm"[^>]*value="2023-05-15T14:30"/);
});
test('개별 작성일 우선, 생략하면 실제 현재시간 사용',()=>{
 const {run,context,field}=setup();context.blocks=[block('Twitter | alice','2023-05-15'),block('Twitter | bob')];
 field('sch','').checked=true;field('base','2027-01-01T09:00');run('ui.pv={blocks};doReg()');
 assert.equal(run('msDateField(W().posts[0].time)'),'2023-05-15T00:00');
 assert.equal(run('msDateField(W().posts[1].time)'),'2026-04-10T18:30');
});
test('미래 날짜 게시물도 X 인용 미리보기에 표시',()=>{
 const {run,context}=setup();context.b='@: **Twitter | hidden**\n**작성일** 2027-01-01\n미래비공개본문';
 run('reg(W(),[b],postNow(W()),"future")');
 assert.equal(run('qt(W(),{id:"quote",quote:"hidden"}).includes("미래비공개본문")'),true);
});
test('작성일을 미래로 바꿔도 상세·목록에서 계속 표시',()=>{
 const {run,context,field}=setup();context.b=block('Twitter | alice','2023-05-15');
 run('reg(W(),[b],postNow(W()),"test");ui.ed=W().posts[0].id;ui.view={t:"post",id:ui.ed}');
 for(const [id,value] of Object.entries({e_tm:'2027-01-01T09:00',e_a:'alice',e_b:'본문',e_l:'10',e_v:'0',e_r:'0'}))field(id,value);
 run('saveEd()');assert.equal(run('ui.view.t'),'post');assert.equal(run('vis(W(),"x").length'),1);
 field('e_tm','2020-01-01T10:00');run('ui.ed=W().posts[0].id;saveEd()');assert.equal(run('vis(W(),"x").length'),1);
});
test('실제 동기화 인코딩·백업 복원 형식에서 날짜와 데이터 유지',async()=>{
 const {encode,decode,fragments,join}=await import('./codec.mjs');
 const {run,context}=setup();context.b=block('Twitter | alice','2023-05-15 14:30');
 run('reg(W(),[b],postNow(W()),"test");W().posts[0].imgs[0].img="photo";W().liked[W().posts[0].id]=true;');
 const original=JSON.parse(run('JSON.stringify(S)'));
 const images=new Map([['photo',{type:'image/jpeg',hash:'test-image',size:100}]]);
 const result=decode(join(fragments(encode(original,images))));
 assert.deepEqual(result.state,original);assert.deepEqual(result.images,images);
});
