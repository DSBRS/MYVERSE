const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={},alerts=[];
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{clearComposer(){},focusReply(){}},alert:m=>alerts.push(m),document:{getElementById:id=>elements[id]||null}});
 vm.runInContext(app,ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=code=>vm.runInContext(code,ctx);
 run(`const w=mkWorld('test');w.id='world-a';S={cur:w.id,worlds:[w]};w.accounts=[{id:'alice',nick:'아렌팬'},{id:'bob',nick:'아렌팬'}];save=()=>{};render=()=>{};`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,alerts,field};
}
const block=(person='',ip='',comments='')=>`@: **KBO 공식 팬 커뮤니티**\n${person?'**인물 ID** '+person+'\n':''}${ip?'**가상 IP** '+ip+'\n':''}**작성일** 2023-05-15 14:30\n**제목**\n작성자 | **아렌팬**\n본문\n[이미지 1: 사진]\n**댓글**\n${comments}`;
function legacy(f){f.run(`W().posts=[{id:'old',platform:'cm',author:'아렌팬',title:'기존글',body:'본문',time:12345,seq:7,likes:8,views:9,imgs:[{n:1,img:'photo',desc:'사진'}],comments:[{a:'아렌팬',t:'댓글',re:-1,time:13000},{a:'아렌팬',t:'답글',re:0,time:14000}]}];`)}
test('같은 닉네임의 기존 게시자·댓글 작성자는 임의로 연결하지 않음',()=>{
 const f=fixture();legacy(f);const before=JSON.parse(f.run('JSON.stringify(W().posts)'));
 f.run('cmIdentity.prepare(W())');
 assert.equal(f.run('new Set([W().posts[0].cmPerson,...W().posts[0].comments.map(c=>c.cmPerson)]).size'),3);
 assert.equal(f.run('new Set([cmIdentity.ip(W(),W().posts[0]),...W().posts[0].comments.map(c=>cmIdentity.ip(W(),c))]).size'),3);
 assert.equal(f.run('cmIdentity.name(W(),"아렌팬",W().posts[0].comments[0],W().posts[0]).includes("cm-op")'),false);
 const after=JSON.parse(f.run('JSON.stringify(W().posts)'));for(const p of after){delete p.cmPerson;p.comments.forEach(c=>delete c.cmPerson)}assert.deepEqual(after,before);
 const stable=f.run('JSON.stringify(W())');f.run('cmIdentity.prepare(W())');assert.equal(f.run('JSON.stringify(W())'),stable);
});
test('기존 댓글 삭제로 배열 위치가 바뀌어도 남은 사람의 IP 고정',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');const ip=f.run('cmIdentity.ip(W(),W().posts[0].comments[1])');
 f.run('W().posts[0].comments.shift();cmIdentity.prepare(W())');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),ip);
});
test('가상 IP 자동 생성과 충돌 회피',()=>{
 const f=fixture();f.ctx.blocks=Array.from({length:80},(_,i)=>block('person-'+i,'',`**아렌팬** 댓글 ${i}`));f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('new Set(Object.values(W().cmPeople).map(p=>p.ip)).size'),160);
 assert.equal(f.run('Object.values(W().cmPeople).every(p=>cmIdentity.validIp(p.ip))'),true);
});
test('명시한 동일 인물 ID는 게시글·댓글·다른 게시글에서도 같은 IP·작성자 표시',()=>{
 const f=fixture();f.ctx.blocks=[block('fan-a','223.38','**아렌팬** [인물: fan-a] 작성자 댓글\nㄴ **아렌팬** [인물: fan-b] [IP: 118.235] 다른 사람'),block('fan-a','','**별명** [인물: fan-a] 같은 사람')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts.length'),2);
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');assert.equal(f.run('cmIdentity.ip(W(),W().posts[1])'),'223.38');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[1])'),'118.235');
 assert.equal(f.run('cmIdentity.name(W(),"아렌팬",W().posts[0].comments[0],W().posts[0]).includes("cm-op")'),true);
 assert.equal(f.run('cmIdentity.name(W(),"아렌팬",W().posts[0].comments[1],W().posts[0]).includes("cm-op")'),false);
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].comments[0].t'),'작성자 댓글');assert.equal(f.run('W().posts[0].title'),'제목');
});
test('IP만 같다고 자동으로 인물을 합치지 않음, 실패 시 기존 데이터 보존',()=>{
 const f=fixture();f.ctx.b=block('fan-a','223.38');f.run('reg(W(),[b],postNow(),"one")');const before=f.run('JSON.stringify(W().posts)');
 f.ctx.b=block('fan-b','223.38');assert.equal(f.run('reg(W(),[b],postNow(),"two").errors.length'),1);
 assert.equal(f.run('JSON.stringify(W().posts)'),before);assert.equal(f.run('Object.values(W().cmPeople).length'),1);
});
test('형식 오류·동일 인물의 상충하는 IP는 전체 블록을 거부',()=>{
 const f=fixture();for(const value of ['256.1','1.300','223.038','1.2.3.4','<script>']){f.ctx.b=block('fan',value);assert.ok(f.run('parse(b).bad'))}
 f.ctx.b=block('fan-a','223.38','**아렌팬** [인물: fan-a] [IP: 118.235] 충돌');assert.equal(f.run('reg(W(),[b],postNow(),"bad").ids.length'),0);assert.equal(f.run('W().posts.length'),0);
});
test('직접 작성한 글의 작성자를 댓글 인물로 선택하면 동일 IP',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'아렌팬',n_title:'직접 작성',n_body:'본문',n_club:'',n_tm:'2023-05-15T14:30',n_person:'account:alice',n_ip:'223.38'}))f.field(id,value);
 f.run('ui.np={};npSave()');const person=f.run('W().posts[0].cmPerson');assert.equal(person,'account:alice');
 for(const [id,value] of Object.entries({cx_t:'글쓴이 댓글',cx_nick:'아렌팬',cx_club:'',cx_person:person,cx_ip:'223.38'}))f.field(id,value);
 f.run('sendCm(W().posts[0].id,"cm")');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),'223.38');
 assert.match(f.run('cmc(W().posts[0],W())'),/cm-op>작성자/);assert.equal(f.run('W().posts[0].time'),new Date('2023-05-15T14:30').getTime());
});
test('같은 구단·닉네임이어도 다른 계정 선택 시 IP 분리',()=>{
 const f=fixture();f.run('const a={},b={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:a,nick:"아렌팬",person:"account:alice"},{record:b,nick:"아렌팬",person:"account:bob"}]));');
 assert.notEqual(f.run('cmIdentity.get(W(),"account:alice").ip'),f.run('cmIdentity.get(W(),"account:bob").ip'));
});
test('기존 게시자·댓글 인물 연결과 IP 수정: 날짜·계층·이미지·좋아요 유지',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 const post=JSON.parse(f.run('JSON.stringify(W().posts[0])')),person=post.cmPerson;
 for(const [id,value] of Object.entries({e_tm: f.run('msDateField(W().posts[0].time)'),e_a:'아렌팬',e_b:'본문',e_t:'기존글',e_l:'8',e_v:'9',e_person:person,e_ip:'223.38',e_ca0:'아렌팬',e_ct0:'댓글',ec_0_person:person,ec_0_ip:'223.38',e_ca1:'아렌팬',e_ct1:'답글',ec_1_person:post.comments[1].cmPerson,ec_1_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[1])')}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');assert.equal(f.run('W().posts[0].comments[0].cmPerson'),person);
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),'223.38');
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].time'),12345);assert.equal(f.run('W().posts[0].comments[1].time'),14000);
 assert.equal(f.run('W().posts[0].imgs[0].img'),'photo');assert.equal(f.run('W().posts[0].up'),8);assert.equal(f.run('W().posts[0].seq'),7);
});
test('인물 선택 시 닉네임을 채우고 IP 입력칸은 만들지 않는다',()=>{
 const f=fixture();f.run('const r={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:"아렌팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_nick','');f.run('cmIdentity.select("cx","account:alice")');assert.equal(f.elements.cx_nick.value,'아렌팬');
 assert.equal(f.elements.cx_ip,undefined);assert.equal(f.run('cmIdentity.get(W(),"account:alice").ip'),'223.38');
 f.run('const b=mkWorld("B");S.worlds.push(b);S.cur=b.id;');assert.equal(f.run('cmIdentity.get(W(),"account:alice")'),undefined);
});
test('IP와 인물은 실제 동기화·백업 형식에 그대로 보존',async()=>{
 const {encode,decode,fragments,join}=await import('./codec.mjs');const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');const state=JSON.parse(f.run('JSON.stringify(S)'));assert.deepEqual(decode(join(fragments(encode(state,new Map())))).state,state);
});
test('기존 가상 시점은 무시, 모든 SNS의 과거·미래 글 표시 및 날짜 정렬',()=>{
 const f=fixture();f.run(`W().vdate='1900-01-01T00:00';W().posts=[];for(const platform of ['ig','igs','x','cm','yt','ytc','ms'])for(const year of [2000,2099])W().posts.push({id:platform+year,platform,author:'alice',title:'글',body:'본문',comments:[],imgs:[],time:new Date(year+'-01-01T00:00').getTime(),msReactions:[0,0,0,0],seq:year});`);
 for(const platform of ['ig','igs','x','cm','yt','ytc'])assert.equal(f.run(`vis(W(),${JSON.stringify(platform)}).length`),2);
 assert.match(f.run('msList(W())'),/ms2099/);assert.ok(!f.run('adminView(W())').includes('가상 현재'));
 f.run('ui.np={pl:"cm"};');const defaultTime=f.run('npHtml(W())');assert.ok(!defaultTime.includes('1900-01-01T00:00'));
});

test('가상 IP 입력칸이 없어도 댓글창 갱신이 오류 없이 동작하고 IP는 내부에 남음',()=>{
 const f=fixture();f.run('const record={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"아렌팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_person','account:alice');
 assert.equal(f.run('cmIdentity.refreshComposers(),true'),true);
 assert.equal(f.elements.cx_ip,undefined);assert.equal(f.run('cmIdentity.get(W(),"account:alice").ip'),'223.38');
 f.run('cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"아렌팬",person:"account:alice",ip:"118.235"}],true));cmIdentity.refreshComposers()');
 assert.equal(f.run('cmIdentity.get(W(),"account:alice").ip'),'118.235');
});

test('미래 글에 지금 댓글을 달아도 댓글 날짜는 게시일보다 이르지 않음',()=>{
 const f=fixture();legacy(f);f.run('W().posts[0].time=new Date("2099-01-01T00:00").getTime();cmIdentity.prepare(W())');
 for(const [id,value] of Object.entries({cx_t:'미래 글 댓글',cx_nick:'새 인물',cx_club:'',cx_person:'',cx_ip:''}))f.field(id,value);
 f.run('sendCm("old","cm")');assert.equal(f.run('W().posts[0].comments[2].time'),new Date('2099-01-01T00:00').getTime());
});

/* ---------- 응원 구단과 닉네임 분리 ---------- */
const contrast=(a,b)=>{
 const parse=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);
 const lum=hex=>{const [r,g,b]=parse(hex);return 0.2126*r+0.7152*g+0.0722*b};
 const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+0.05)/(y+0.05);
};
const toneOf=(run,club,nick='닉')=>{
 const w=run('W()');
 run(`const r_${club.replace(/\W/g,'')}={id:'p_${club}',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r_${club.replace(/\W/g,'')},nick:${JSON.stringify(nick)},club:${JSON.stringify(club)}}]))`);
 return run(`cmIdentity.name(W(),${JSON.stringify(nick)},r_${club.replace(/\W/g,'')},r_${club.replace(/\W/g,'')})`);
};
test('닉네임과 응원 구단을 따로 저장하고 닉네임은 그대로 둔다',()=>{
 const f=fixture();f.run(`const r={id:'r1',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'오션 샤크스'}]))`);
 const person=JSON.parse(f.run('JSON.stringify(cmIdentity.get(W(),r.cmPerson))'));
 assert.equal(person.nick,'바다소년');assert.equal(person.club,'오션 샤크스');
 assert.equal(f.run('W().posts.length'),0);
});
test('닉네임 색은 닉네임이 아니라 선택한 구단을 따른다',()=>{
 const f=fixture();
 const ocean=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"오션 샤크스").color))'));
 f.run(`const r={id:'r2',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'아렌팬',club:'오션 샤크스'}]))`);
 const html=f.run('cmIdentity.name(W(),"아렌팬",r,r)');
 assert.match(html,/class=cm-name/);assert.match(html,new RegExp(ocean.light));assert.match(html,new RegExp(ocean.dark));
 assert.doesNotMatch(html,/color:#14243E|color:#14243e/);
});
test('구단을 고르지 않으면 기본 글자색을 쓴다',()=>{
 const f=fixture();f.run(`const r={id:'r3',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'아렌팬',club:''}]))`);
 const html=f.run('cmIdentity.name(W(),"아렌팬",r,r)');
 assert.equal(html.startsWith('<b>아렌팬</b>'),true);assert.doesNotMatch(html,/cm-name|color:/);
});
test('구단을 바꾸면 같은 인물의 글자색이 즉시 바뀐다',()=>{
 const f=fixture();f.run(`const r={id:'r4',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'아렌 브루인스'}]))`);
 const before=f.run('cmIdentity.name(W(),"바다소년",r,r)'),aren=f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"아렌 브루인스").color))');
 assert.match(before,new RegExp(JSON.parse(aren).light));
 f.run(`cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'타이탄 타이거즈'}],true))`);
 const after=f.run('cmIdentity.name(W(),"바다소년",r,r)'),titan=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"타이탄 타이거즈").color))'));
 assert.match(after,new RegExp(titan.light));assert.doesNotMatch(after,new RegExp(JSON.parse(aren).light));
});
test('한 게시글에서 타 구단 팬들이 서로 다른 색으로 섞여 대화한다',()=>{
 const f=fixture();f.run(`W().posts=[{id:'mix',platform:'cm',author:'바다소년',title:'글',body:'본문',time:1,comments:[{a:'바다소년',t:'댓글',re:-1},{a:'숲지기',t:'답글',re:0}],imgs:[]}];`);
 f.run(`cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:W().posts[0],nick:'바다소년',club:'오션 샤크스'},{record:W().posts[0].comments[0],nick:'바다소년',club:'오션 샤크스'},{record:W().posts[0].comments[1],nick:'숲지기',club:'메트로 드래곤즈'}]))`);
 const html=f.run('cmc(W().posts[0],W())');
 const ocean=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"오션 샤크스").color))'));
 const metro=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"메트로 드래곤즈").color))'));
 assert.match(html,new RegExp(ocean.light));assert.match(html,new RegExp(metro.light));
 assert.doesNotMatch(html,/cm-op>[^]*cm-op/);
});
test('라이트 화면은 등록한 구단 색을 그대로 쓰고, 아주 밟은 색만 살짝 누름',()=>{
 const f=fixture();
 // 흰 배경 대비가 모자라도 사용자가 고른 파스텔 색을 그대로 보여 준다.
 const simpleLum=hex=>{const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));return (0.2126*r+0.7152*g+0.0722*b)/255};
 for(const club of JSON.parse(f.run('JSON.stringify(W().clubs.map(c=>({name:c.name,color:c.color})))'))){
  const t=JSON.parse(f.run(`JSON.stringify(cmIdentity.tone(${JSON.stringify(club.color)}))`));
  const hex=club.color.toLowerCase();
  assert.ok(t,club.name);
  if(simpleLum(hex)>0.8)assert.notEqual(t.light,hex,`${club.name} 아주 밟은 색은 눌러야 함`);
  else assert.equal(t.light,hex,`${club.name}는 등록한 색 그대로`);
 }
});
test('파스텔 핑크·하늘색 구단 색은 라이트·다크 모두에서 원래 색 그대로',()=>{
 const f=fixture();
 for(const hex of ['#D68FA5','#679FCB']){
  const t=JSON.parse(f.run(`JSON.stringify(cmIdentity.tone(${JSON.stringify(hex)}))`));
  assert.equal(t.light,hex.toLowerCase(),hex+' light');
  assert.equal(t.dark,hex.toLowerCase(),hex+' dark');
 }
});
test('흰색처럼 아주 밟은 색만 라이트에서 25% 눌러 가독성 확보',()=>{
 const f=fixture();
 const t=JSON.parse(f.run(`JSON.stringify(cmIdentity.tone('#FFFFFF'))`));
 assert.equal(t.light,'#bfbfbf');
 assert.ok(contrast(t.light,'#ffffff')>contrast('#ffffff','#ffffff'));
 assert.equal(t.dark,'#ffffff');
});
test('다크 화면에서는 어두운 구단 색을 밝혀 대비 3:1 이상',()=>{
 const f=fixture();
 for(const club of JSON.parse(f.run('JSON.stringify(W().clubs.map(c=>({name:c.name,color:c.color})))'))){
  const t=JSON.parse(f.run(`JSON.stringify(cmIdentity.tone(${JSON.stringify(club.color)}))`));
  assert.ok(contrast(t.dark,'#000000')>=3,`${club.name} dark ${t.dark} ${contrast(t.dark,'#000000')}`);
 }
});
test('기존 인물(구단 필드 없음)은 닉네임 기반 색을 그대로 유지',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),undefined);
 const legacyHtml=f.run('cmIdentity.name(W(),"아렌팬",W().posts[0],W().posts[0])');
 assert.match(legacyHtml,/<b class=cm-name style="--cm-light:#14243e;--cm-dark:#/);
});
test('댓글 작성창에서 구단을 골라도 닉네임을 바꾸지 않는다',()=>{
 const f=fixture();
 const el={value:'내가쓴닉네임',style:{props:{},setProperty(k,v){this.props[k]=v},removeProperty(k){delete this.props[k]}},classList:{list:[],add(c){if(!this.list.includes(c))this.list.push(c)}}};
 f.elements.cx_nick=el;
 f.run(`cxClub({value:'아렌 브루인스'})`);
 assert.equal(el.value,'내가쓴닉네임');
 assert.equal(el.classList.list.includes('cm-name'),true);
 assert.equal(el.style.props['--cm-light'],JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"아렌 브루인스").color))')).light);
 f.run(`cxClub({value:''})`);assert.equal(el.value,'내가쓴닉네임');assert.equal(el.style.props['--cm-light'],undefined);
});
test('새 게시물 작성 시 고른 구단이 게시판 구단과 작성자 색으로 저장',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'직접 작성',n_body:'본문',n_club:'오션 샤크스',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].author'),'바다소년');
 assert.equal(f.run('W().posts[0].club'),'오션 샤크스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'오션 샤크스');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/class=cm-name/);
});
test('수정 화면에서 작성자·댓글 작성자의 구단을 각각 바꾼다',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 f.run('ui.ed="old"');
 assert.match(f.run('edHtml(W())'),/id="?e_club"?/);
 assert.match(f.run('edHtml(W())'),/id="?ec_0_club"?/);
 for(const [id,value] of Object.entries({e_tm:f.run('msDateField(W().posts[0].time)'),e_a:'바다소년',e_b:'본문',e_t:'기존글',e_l:'8',e_v:'9',e_person:f.run('W().posts[0].cmPerson'),e_ip:'223.38',e_club:'오션 샤크스',e_ca0:'바다소년',e_ct0:'댓글',ec_0_person:f.run('W().posts[0].comments[0].cmPerson'),ec_0_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),ec_0_club:'타이탄 타이거즈',e_ca1:'아렌팬',e_ct1:'답글',ec_1_person:f.run('W().posts[0].comments[1].cmPerson'),ec_1_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[1])'),ec_1_club:''}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');
 assert.equal(f.run('W().posts[0].comments[0].cmPerson'),'legacy_c_old_0');
 assert.equal(f.run('W().posts[0].comments[1].cmPerson'),'legacy_c_old_1');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'오션 샤크스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].comments[0].cmPerson).club'),'타이탄 타이거즈');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].comments[1].cmPerson).club'),'');
 const html=f.run('cmc(W().posts[0],W())');
 assert.match(html,new RegExp(JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"타이탄 타이거즈").color))')).light));
});
test('구단 정보가 없는 기존 동기화 데이터도 그대로 읽고 쓴다',async()=>{
 const {encode,decode,fragments,join}=await import('./codec.mjs');const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 const state=JSON.parse(f.run('JSON.stringify(S)'));
 assert.deepEqual(decode(join(fragments(encode(state,new Map())))).state,state);
});

/* ---------- 가상 IP 화면 비노출 ---------- */
test('글·상세·댓글·대댓글 어디에도 가상 IP를 표시하지 않음',()=>{
 const f=fixture();
 f.ctx.blocks=[block('fan-a','223.38','**아렌팬** [인물: fan-a] 작성자 댓글\nㄴ **아렌팬** [인물: fan-b] [IP: 118.235] 다른 사람')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[1])'),'118.235');
 const htmls=[f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),f.run('cmc(W().posts[0],W())'),f.run('cmView(W())')];
 f.run('ui.view={id:W().posts[0].id}');htmls.push(f.run('cmView(W())'));
 for(const html of htmls){assert.doesNotMatch(html,/cm-ip/);assert.doesNotMatch(html,/\(\d{1,3}\.\d{1,3}\)|223\.38|118\.235/)}
 assert.match(htmls[1],/cm-op>작성자/);
});
test('인물 선택 목록에 닉네임과 응원 구단만 보여주고 IP 입력칸은 없음',()=>{
 const f=fixture();
 f.run('const r={id:"r1",platform:"cm"};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:"바다소년",club:"오션 샤크스",known:true,ip:"223.38"}]))');
 const html=f.run('cmIdentity.fields(W(),"n")');
 assert.match(html,/바다소년 · 오션 샤크스/);
 assert.match(html,/id="?n_person"?/);
 assert.doesNotMatch(html,/가상 IP|_ip|223\.38/);
});
test('수정 화면도 IP 입력칸 없이 인물·구단만 고르고 안내 문구를 띄우지 않음',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');f.run('ui.ed="old"');
 const html=f.run('edHtml(W())');
 assert.match(html,/id="?e_person"?/);
 assert.match(html,/id="?ec_0_person"?/);
 assert.doesNotMatch(html,/가상 IP|_ip|cm-ip|IP를 바꾸면/);
});

/* ---------- 제목 [팀명] 게시판 분류 ---------- */
test('제목 말머리 [팀명]으로 구단을 찾고 정확일치를 부분일치보다 먼저 쓴다',()=>{
 const f=fixture();
 const find=t=>f.run(`(cmIdentity.titleClub(W(),${JSON.stringify(t)})||{}).name||null`);
 assert.equal(find('[아렌] 오늘 경기'),'아렌 브루인스');
 assert.equal(find('[아렌 브루인스] 오늘 경기'),'아렌 브루인스');
 assert.equal(find('[AREN] 오늘 경기'),'아렌 브루인스');
 assert.equal(find('[ aren   bruins ] 개막전'),'아렌 브루인스');
 assert.equal(find('[아렌브루] 경기'),'아렌 브루인스');
 assert.equal(find('[오션] 경기'),'오션 샤크스');
 assert.equal(find('[아틀라스 라이온즈] 경기'),'아틀라스 라이온즈');
 assert.equal(find('[타이탄]'),'타이탄 타이거즈');
 assert.equal(find('[없는팀] 경기'),null);
 assert.equal(find('아렌 경기'),null);
 assert.equal(find('[a] 경기'),null);
 assert.equal(find(''),null);
});
test('일괄 업로드 제목의 [팀명]이 그 팀 게시판으로 분류',()=>{
 const f=fixture();
 f.ctx.blocks=['@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[아틀라스] 오늘 경기\n작성자 | **중립팬**\n본문'];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'[아틀라스] 오늘 경기');
 assert.equal(f.run('W().posts[0].club'),'아틀라스 라이온즈');
 f.run('ui.cf="아틀라스 라이온즈"');assert.match(f.run('cmView(W())'),/\[아틀라스\] 오늘 경기/);
 f.run('ui.cf="오션 샤크스"');assert.doesNotMatch(f.run('cmView(W())'),/\[아틀라스\]/);
});
test('제목에 [팀명]이 없으면 기존처럼 작성자·고른 구단을 따른다',()=>{
 const f=fixture();
 f.ctx.blocks=['@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n말머리 없는 글\n작성자 | **아렌팬**\n본문'];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'말머리 없는 글');
 assert.equal(f.run('W().posts[0].club'),'아렌 브루인스');
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'말머리 없는 직접 글',n_body:'본문',n_club:'메트로 드래곤즈',n_tm:'2023-05-16T10:00',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[1].title'),'말머리 없는 직접 글');
 assert.equal(f.run('W().posts[1].club'),'메트로 드래곤즈');
});
test('직접 작성 제목의 [팀명]이 작성자 구단보다 우선',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'[오션 샤크스] 직접 작성',n_body:'본문',n_club:'아렌 브루인스',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].title'),'[오션 샤크스] 직접 작성');
 assert.equal(f.run('W().posts[0].club'),'오션 샤크스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'아렌 브루인스');
 f.run('ui.cf="오션 샤크스"');assert.match(f.run('cmView(W())'),/\[오션 샤크스\] 직접 작성/);
});
test('수정에서 제목의 [팀명]을 바꾸면 게시판 분류가 바뀌고 말머리는 남는다',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');const p=f.run('JSON.stringify(W().posts[0])'),post=JSON.parse(p);
 for(const [id,value] of Object.entries({e_tm:f.run('msDateField(W().posts[0].time)'),e_a:'아렌팬',e_b:'본문',e_t:'[타이탄] 기존글',e_l:'8',e_v:'9',e_person:post.cmPerson,e_ca0:'아렌팬',e_ct0:'댓글',ec_0_person:post.comments[0].cmPerson,e_ca1:'아렌팬',e_ct1:'답글',ec_1_person:post.comments[1].cmPerson}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');
 assert.equal(f.run('W().posts[0].title'),'[타이탄] 기존글');
 assert.equal(f.run('W().posts[0].club'),'타이탄 타이거즈');
 f.run('ui.cf="타이탄 타이거즈"');assert.match(f.run('cmView(W())'),/\[타이탄\] 기존글/);
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].time'),12345);
});
test('제목 [팀명] 분류는 가상 IP를 화면에 되살리지 않고 내부 IP를 보존',()=>{
 const f=fixture();
 f.ctx.blocks=[block('fan-a','223.38','**아렌팬** [인물: fan-a] 댓글')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].club'),'아렌 브루인스');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');
 assert.doesNotMatch(f.run('cmView(W())'),/223\.38|cm-ip/);
});

/* ---------- 새 글 일괄 등록 댓글의 [구단명] ---------- */
const cmBlock=comments=>`@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[아렌] 오늘 경기 후기\n작성자 | **아렌팬**\n본문\n**댓글**\n${comments}`;
test('새 글 일괄 등록 댓글의 [구단명]을 구단 색으로 읽고 본문에서 지움',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock(['**오션팬** [오션] 병원인데 경기 못 봤습니다.',
  '**로얄팬** [인물: royal-c] [아렌] 순서가 섞여도 됩니다.',
  '**숲지기** [후기] 병원인데 경기 못 봤어요.',
  '**타이탄팬** [타이탄 타이거즈] 긴 이름도 됩니다.'].join('\n'))];
 assert.equal(f.run('reg(W(),blocks,postNow(),"test").errors'),undefined);
 const p=f.run('JSON.stringify(W().posts[0])'),post=JSON.parse(p);
 assert.deepEqual(post.comments.map(c=>c.t),['병원인데 경기 못 봤습니다.','순서가 섞여도 됩니다.','[후기] 병원인데 경기 못 봤어요.','긴 이름도 됩니다.']);
 assert.deepEqual(post.comments.map(c=>f.run(`cmIdentity.clubName(W(),W().posts[0].comments[${post.comments.indexOf(c)}])`)),['오션 샤크스','아렌 브루인스','','타이탄 타이거즈']);
 assert.equal(f.run('cmIdentity.get(W(),"text:royal-c").club'),'아렌 브루인스');
 const html=f.run('cmc(W().posts[0],W())');
 assert.doesNotMatch(html,/\[(아렌|오션|타이탄|인물|IP)\b/);
 assert.match(html,/\[후기\] 병원인데/);
 assert.match(html,new RegExp(JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"오션 샤크스").color))')).light));
});
test('댓글 [구단명]은 같은 인물의 다른 댓글에서 구단을 지우지 않음',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock('**오션팬** [인물: ocean-one] [오션] 첫 댓글\n**오션팬** [인물: ocean-one] 구단 표기 없는 두 번째')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].comments[0].cmPerson'),f.run('W().posts[0].comments[1].cmPerson'));
 assert.equal(f.run('cmIdentity.get(W(),"text:ocean-one").club'),'오션 샤크스');
 assert.equal(f.run('W().posts[0].comments[1].t'),'구단 표기 없는 두 번째');
});
test('댓글의 구단이 아닌 [말머리]는 본문에 그대로 남김',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock('**중립팬** [질문] 이거 어디서 봐요?\n**중립팬** [아렌경기] 붙여 쓴 표기는 구단으로 보지 않음')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.deepEqual(f.run('JSON.stringify(W().posts[0].comments.map(c=>c.t))'),JSON.stringify(['[질문] 이거 어디서 봐요?','[아렌경기] 붙여 쓴 표기는 구단으로 보지 않음']));
 assert.equal(f.run('W().posts[0].comments.every(c=>cmIdentity.clubName(W(),c)==="")'),true);
});

/* ---------- 새 글 일괄 등록 작성자의 [구단명] ---------- */
const authorBlock=(author,title='[아렌] 오늘 경기 후기',meta='')=>`@: **KBO 공식 팬 커뮤니티**\n${meta}**작성일** 2023-05-15 14:30\n${title}\n작성자 | ${author}\n본문`;
test('작성자 뒤 [구단명]은 이름에서 떨어져 작성자 구단이 되고 제목 말머리는 남는다',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**직관갈래** [오션]')];
 assert.equal(f.run('reg(W(),blocks,postNow(),"test").errors'),undefined);
 const post=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 assert.equal(post.author,'직관갈래');
 assert.equal(post.title,'[아렌] 오늘 경기 후기');
 assert.equal(post.club,'아렌 브루인스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'오션 샤크스');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/cm-name/);
 f.run('ui.cf="아렌 브루인스"');assert.match(f.run('cmView(W())'),/\[아렌\] 오늘 경기 후기/);
 assert.doesNotMatch(f.run('cmView(W())'),/직관갈래\*\*|\[오션\]/);
});
test('작성자 앞 [구단명]과 구단 아닌 [말머리]도 같은 규칙',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**[오션 샤크스] 바다소년**'),authorBlock('**중립팬** [잡담]','말머리 없는 글', '')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].author'),'바다소년');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'오션 샤크스');
 // 구단이 아닌 [잡담]은 닉네임에 남고, 제목 말머리도 없어 작성자 구단은 지정되지 않는다.
 assert.equal(f.run('W().posts[1].author'),'중립팬 [잡담]');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[1].cmPerson).club'),undefined);
});
test('작성자 구단 표기가 없으면 제목 [팀명]을 작성자 색으로 빌린다',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**중립팬**','[타이탄] 어제 경기 어땠나요')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'[타이탄] 어제 경기 어땠나요');
 assert.equal(f.run('W().posts[0].club'),'타이탄 타이거즈');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'타이탄 타이거즈');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/cm-name/);
});
test('작성자 표기가 있으면 제목 말머리보다 작성자 구단이 우선',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**바다소년** [오션]','[아렌] 두 구단 이야기')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].club'),'아렌 브루인스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'오션 샤크스');
 assert.equal(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0]).includes("cm-op")'),true);
});
test('이미 구단이 있는 인물은 제목 말머리로 덮지 않음',()=>{
 const f=fixture();
 f.run('cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:{},nick:"오션팬",person:"text:ocean-a",club:"오션 샤크스"}]))');
 f.ctx.blocks=[authorBlock('**오션팬**','[아렌] 새 글','**인물 ID** ocean-a\n')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].author'),'오션팬');
 assert.equal(f.run('cmIdentity.get(W(),"text:ocean-a").club'),'오션 샤크스');
});
test('직접 작성에서 구단을 고르지 않아도 제목 [팀명]이 작성자 색으로',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'[메트로] 직접 쓴 글',n_body:'본문',n_club:'',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].club'),'메트로 드래곤즈');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'메트로 드래곤즈');
});
test('세계관이 아직 없을 때(예시 데이터 생성)에도 구단 표기 때문에 멈추지 않음',()=>{
 const f=fixture();
 f.ctx.b='@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[아렌] 글\n작성자 | **아렌팬** [오션]\n본문\n**댓글**\n**오션팬** [오션] 댓글';
 f.run('const keep=S;S=undefined;const p=parse(b);S=keep;window.__p=JSON.stringify([p.bad||"",p.author,p.comments[0].t])');
 assert.deepEqual(JSON.parse(f.run('window.__p')),['','아렌팬 [오션]','[오션] 댓글']);
});
