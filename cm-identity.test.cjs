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
 run(`const w=mkWorld('test');w.id='world-a';S={cur:w.id,worlds:[w]};w.accounts=[{id:'alice',nick:'루나팬'},{id:'bob',nick:'루나팬'}];save=()=>{};render=()=>{};`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,alerts,field};
}
const block=(person='',ip='',comments='')=>`@: **KBO 공식 팬 커뮤니티**\n${person?'**인물 ID** '+person+'\n':''}${ip?'**가상 IP** '+ip+'\n':''}**작성일** 2023-05-15 14:30\n**제목**\n작성자 | **루나팬**\n본문\n[이미지 1: 사진]\n**댓글**\n${comments}`;
function legacy(f){f.run(`W().posts=[{id:'old',platform:'cm',author:'루나팬',title:'기존글',body:'본문',time:12345,seq:7,likes:8,views:9,imgs:[{n:1,img:'photo',desc:'사진'}],comments:[{a:'루나팬',t:'댓글',re:-1,time:13000},{a:'루나팬',t:'답글',re:0,time:14000}]}];`)}
test('같은 닉네임의 기존 게시자·댓글 작성자는 임의로 연결하지 않음',()=>{
 const f=fixture();legacy(f);const before=JSON.parse(f.run('JSON.stringify(W().posts)'));
 f.run('cmIdentity.prepare(W())');
 assert.equal(f.run('new Set([W().posts[0].cmPerson,...W().posts[0].comments.map(c=>c.cmPerson)]).size'),3);
 assert.equal(f.run('new Set([cmIdentity.ip(W(),W().posts[0]),...W().posts[0].comments.map(c=>cmIdentity.ip(W(),c))]).size'),3);
 assert.equal(f.run('cmIdentity.name(W(),"루나팬",W().posts[0].comments[0],W().posts[0]).includes("cm-op")'),false);
 const after=JSON.parse(f.run('JSON.stringify(W().posts)'));for(const p of after){delete p.cmPerson;p.comments.forEach(c=>delete c.cmPerson)}assert.deepEqual(after,before);
 const stable=f.run('JSON.stringify(W())');f.run('cmIdentity.prepare(W())');assert.equal(f.run('JSON.stringify(W())'),stable);
});
test('기존 댓글 삭제로 배열 위치가 바뀌어도 남은 사람의 IP 고정',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');const ip=f.run('cmIdentity.ip(W(),W().posts[0].comments[1])');
 f.run('W().posts[0].comments.shift();cmIdentity.prepare(W())');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),ip);
});
test('가상 IP 자동 생성과 충돌 회피',()=>{
 const f=fixture();f.ctx.blocks=Array.from({length:80},(_,i)=>block('person-'+i,'',`**루나팬** 댓글 ${i}`));f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('new Set(Object.values(W().cmPeople).map(p=>p.ip)).size'),160);
 assert.equal(f.run('Object.values(W().cmPeople).every(p=>cmIdentity.validIp(p.ip))'),true);
});
test('명시한 동일 인물 ID는 게시글·댓글·다른 게시글에서도 같은 IP·작성자 표시',()=>{
 const f=fixture();f.ctx.blocks=[block('fan-a','223.38','**루나팬** [인물: fan-a] 작성자 댓글\nㄴ **루나팬** [인물: fan-b] [IP: 118.235] 다른 사람'),block('fan-a','','**별명** [인물: fan-a] 같은 사람')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts.length'),2);
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');assert.equal(f.run('cmIdentity.ip(W(),W().posts[1])'),'223.38');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[1])'),'118.235');
 assert.equal(f.run('cmIdentity.name(W(),"루나팬",W().posts[0].comments[0],W().posts[0]).includes("cm-op")'),true);
 assert.equal(f.run('cmIdentity.name(W(),"루나팬",W().posts[0].comments[1],W().posts[0]).includes("cm-op")'),false);
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].comments[0].t'),'작성자 댓글');assert.equal(f.run('W().posts[0].title'),'제목');
});
test('IP만 같다고 자동으로 인물을 합치지 않음, 실패 시 기존 데이터 보존',()=>{
 const f=fixture();f.ctx.b=block('fan-a','223.38');f.run('reg(W(),[b],postNow(),"one")');const before=f.run('JSON.stringify(W().posts)');
 f.ctx.b=block('fan-b','223.38');assert.equal(f.run('reg(W(),[b],postNow(),"two").errors.length'),1);
 assert.equal(f.run('JSON.stringify(W().posts)'),before);assert.equal(f.run('Object.values(W().cmPeople).length'),1);
});
test('형식 오류·동일 인물의 상충하는 IP는 전체 블록을 거부',()=>{
 const f=fixture();for(const value of ['256.1','1.300','223.038','1.2.3.4','<script>']){f.ctx.b=block('fan',value);assert.ok(f.run('parse(b).bad'))}
 f.ctx.b=block('fan-a','223.38','**루나팬** [인물: fan-a] [IP: 118.235] 충돌');assert.equal(f.run('reg(W(),[b],postNow(),"bad").ids.length'),0);assert.equal(f.run('W().posts.length'),0);
});
test('직접 작성한 글의 작성자를 댓글 인물로 선택하면 동일 IP',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'루나팬',n_title:'직접 작성',n_body:'본문',n_club:'',n_tm:'2023-05-15T14:30',n_person:'account:alice',n_ip:'223.38'}))f.field(id,value);
 f.run('ui.np={};npSave()');const person=f.run('W().posts[0].cmPerson');assert.equal(person,'account:alice');
 for(const [id,value] of Object.entries({cx_t:'글쓴이 댓글',cx_nick:'루나팬',cx_club:'',cx_person:person,cx_ip:'223.38'}))f.field(id,value);
 f.run('sendCm(W().posts[0].id,"cm")');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),'223.38');
 assert.match(f.run('cmc(W().posts[0],W())'),/cm-op>작성자/);assert.equal(f.run('W().posts[0].time'),new Date('2023-05-15T14:30').getTime());
});
test('같은 구단·닉네임이어도 다른 계정 선택 시 IP 분리',()=>{
 const f=fixture();f.run('const a={},b={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:a,nick:"루나팬",person:"account:alice"},{record:b,nick:"루나팬",person:"account:bob"}]));');
 assert.notEqual(f.run('cmIdentity.get(W(),"account:alice").ip'),f.run('cmIdentity.get(W(),"account:bob").ip'));
});
test('기존 게시자·댓글 인물 연결과 IP 수정: 날짜·계층·이미지·좋아요 유지',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 const post=JSON.parse(f.run('JSON.stringify(W().posts[0])')),person=post.cmPerson;
 for(const [id,value] of Object.entries({e_tm: f.run('msDateField(W().posts[0].time)'),e_a:'루나팬',e_b:'본문',e_t:'기존글',e_l:'8',e_v:'9',e_person:person,e_ip:'223.38',e_ca0:'루나팬',e_ct0:'댓글',ec_0_person:person,ec_0_ip:'223.38',e_ca1:'루나팬',e_ct1:'답글',ec_1_person:post.comments[1].cmPerson,ec_1_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[1])')}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');assert.equal(f.run('W().posts[0].comments[0].cmPerson'),person);
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');assert.equal(f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),'223.38');
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].time'),12345);assert.equal(f.run('W().posts[0].comments[1].time'),14000);
 assert.equal(f.run('W().posts[0].imgs[0].img'),'photo');assert.equal(f.run('W().posts[0].up'),8);assert.equal(f.run('W().posts[0].seq'),7);
});
test('인물 선택 시 닉네임을 채우고 IP 입력칸은 만들지 않는다',()=>{
 const f=fixture();f.run('const r={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:"루나팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_nick','');f.run('cmIdentity.select("cx","account:alice")');assert.equal(f.elements.cx_nick.value,'루나팬');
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
 const f=fixture();f.run('const record={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"루나팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_person','account:alice');
 assert.equal(f.run('cmIdentity.refreshComposers(),true'),true);
 assert.equal(f.elements.cx_ip,undefined);assert.equal(f.run('cmIdentity.get(W(),"account:alice").ip'),'223.38');
 f.run('cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"루나팬",person:"account:alice",ip:"118.235"}],true));cmIdentity.refreshComposers()');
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
 const f=fixture();f.run(`const r={id:'r1',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'루멘 폭시스'}]))`);
 const person=JSON.parse(f.run('JSON.stringify(cmIdentity.get(W(),r.cmPerson))'));
 assert.equal(person.nick,'바다소년');assert.equal(person.club,'루멘 폭시스');
 assert.equal(f.run('W().posts.length'),0);
});
test('닉네임 색은 닉네임이 아니라 선택한 구단을 따른다',()=>{
 const f=fixture();
 const ocean=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"루멘 폭시스").color))'));
 f.run(`const r={id:'r2',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'루나팬',club:'루멘 폭시스'}]))`);
 const html=f.run('cmIdentity.name(W(),"루나팬",r,r)');
 assert.match(html,/class=cm-name/);assert.match(html,new RegExp(ocean.light));assert.match(html,new RegExp(ocean.dark));
 assert.doesNotMatch(html,/d68fa5/i);
});
test('구단을 고르지 않으면 기본 글자색을 쓴다',()=>{
 const f=fixture();f.run(`const r={id:'r3',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'루나팬',club:''}]))`);
 const html=f.run('cmIdentity.name(W(),"루나팬",r,r)');
 assert.equal(html.startsWith('<b>루나팬</b>'),true);assert.doesNotMatch(html,/cm-name|color:/);
});
test('구단을 바꾸면 같은 인물의 글자색이 즉시 바뀐다',()=>{
 const f=fixture();f.run(`const r={id:'r4',platform:'cm'};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'루나 래빗츠'}]))`);
 const before=f.run('cmIdentity.name(W(),"바다소년",r,r)'),aren=f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"루나 래빗츠").color))');
 assert.match(before,new RegExp(JSON.parse(aren).light));
 f.run(`cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:'바다소년',club:'버텍스 팬서스'}],true))`);
 const after=f.run('cmIdentity.name(W(),"바다소년",r,r)'),titan=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"버텍스 팬서스").color))'));
 assert.match(after,new RegExp(titan.light));assert.doesNotMatch(after,new RegExp(JSON.parse(aren).light));
});
test('한 게시글에서 타 구단 팬들이 서로 다른 색으로 섞여 대화한다',()=>{
 const f=fixture();f.run(`W().posts=[{id:'mix',platform:'cm',author:'바다소년',title:'글',body:'본문',time:1,comments:[{a:'바다소년',t:'댓글',re:-1},{a:'숲지기',t:'답글',re:0}],imgs:[]}];`);
 f.run(`cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:W().posts[0],nick:'바다소년',club:'루멘 폭시스'},{record:W().posts[0].comments[0],nick:'바다소년',club:'루멘 폭시스'},{record:W().posts[0].comments[1],nick:'숲지기',club:'마린 돌핀스'}]))`);
 const html=f.run('cmc(W().posts[0],W())');
 const ocean=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"루멘 폭시스").color))'));
 const metro=JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"마린 돌핀스").color))'));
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
 const legacyHtml=f.run('cmIdentity.name(W(),"루나팬",W().posts[0],W().posts[0])');
 assert.match(legacyHtml,/<b class=cm-name style="--cm-light:#d68fa5;--cm-dark:#/);
});
test('댓글 작성창에서 구단을 골라도 닉네임을 바꾸지 않는다',()=>{
 const f=fixture();
 const el={value:'내가쓴닉네임',style:{props:{},setProperty(k,v){this.props[k]=v},removeProperty(k){delete this.props[k]}},classList:{list:[],add(c){if(!this.list.includes(c))this.list.push(c)}}};
 f.elements.cx_nick=el;
 f.run(`cxClub({value:'루나 래빗츠'})`);
 assert.equal(el.value,'내가쓴닉네임');
 assert.equal(el.classList.list.includes('cm-name'),true);
 assert.equal(el.style.props['--cm-light'],JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"루나 래빗츠").color))')).light);
 f.run(`cxClub({value:''})`);assert.equal(el.value,'내가쓴닉네임');assert.equal(el.style.props['--cm-light'],undefined);
});
test('새 게시물 작성 시 고른 구단이 게시판 구단과 작성자 색으로 저장',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'직접 작성',n_body:'본문',n_club:'루멘 폭시스',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].author'),'바다소년');
 assert.equal(f.run('W().posts[0].club'),'루멘 폭시스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루멘 폭시스');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/class=cm-name/);
});
test('수정 화면에서 작성자·댓글 작성자의 구단을 각각 바꾼다',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 f.run('ui.ed="old"');
 assert.match(f.run('edHtml(W())'),/id="?e_club"?/);
 assert.match(f.run('edHtml(W())'),/id="?ec_0_club"?/);
 for(const [id,value] of Object.entries({e_tm:f.run('msDateField(W().posts[0].time)'),e_a:'바다소년',e_b:'본문',e_t:'기존글',e_l:'8',e_v:'9',e_person:f.run('W().posts[0].cmPerson'),e_ip:'223.38',e_club:'루멘 폭시스',e_ca0:'바다소년',e_ct0:'댓글',ec_0_person:f.run('W().posts[0].comments[0].cmPerson'),ec_0_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[0])'),ec_0_club:'버텍스 팬서스',e_ca1:'루나팬',e_ct1:'답글',ec_1_person:f.run('W().posts[0].comments[1].cmPerson'),ec_1_ip:f.run('cmIdentity.ip(W(),W().posts[0].comments[1])'),ec_1_club:''}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');
 assert.equal(f.run('W().posts[0].comments[0].cmPerson'),'legacy_c_old_0');
 assert.equal(f.run('W().posts[0].comments[1].cmPerson'),'legacy_c_old_1');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루멘 폭시스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].comments[0].cmPerson).club'),'버텍스 팬서스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].comments[1].cmPerson).club'),'');
 const html=f.run('cmc(W().posts[0],W())');
 assert.match(html,new RegExp(JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"버텍스 팬서스").color))')).light));
});
test('구단 정보가 없는 기존 동기화 데이터도 그대로 읽고 쓴다',async()=>{
 const {encode,decode,fragments,join}=await import('./codec.mjs');const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');
 const state=JSON.parse(f.run('JSON.stringify(S)'));
 assert.deepEqual(decode(join(fragments(encode(state,new Map())))).state,state);
});

/* ---------- 가상 IP 화면 비노출 ---------- */
test('글·상세·댓글·대댓글 어디에도 가상 IP를 표시하지 않음',()=>{
 const f=fixture();
 f.ctx.blocks=[block('fan-a','223.38','**루나팬** [인물: fan-a] 작성자 댓글\nㄴ **루나팬** [인물: fan-b] [IP: 118.235] 다른 사람')];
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
 f.run('const r={id:"r1",platform:"cm"};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:"바다소년",club:"루멘 폭시스",known:true,ip:"223.38"}]))');
 const html=f.run('cmIdentity.fields(W(),"n")');
 assert.match(html,/바다소년 · 루멘 폭시스/);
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
 assert.equal(find('[루나] 오늘 경기'),'루나 래빗츠');
 assert.equal(find('[루나 래빗츠] 오늘 경기'),'루나 래빗츠');
 assert.equal(find('[LUNA] 오늘 경기'),'루나 래빗츠');
 assert.equal(find('[ luna   rabbits ] 개막전'),'루나 래빗츠');
 assert.equal(find('[루나래빗] 경기'),'루나 래빗츠');
 assert.equal(find('[루멘] 경기'),'루멘 폭시스');
 assert.equal(find('[오로라 스태그스] 경기'),'오로라 스태그스');
 assert.equal(find('[버텍스]'),'버텍스 팬서스');
 assert.equal(find('[없는팀] 경기'),null);
 assert.equal(find('루나 경기'),null);
 assert.equal(find('[a] 경기'),null);
 assert.equal(find(''),null);
});
test('일괄 업로드 제목의 [팀명]이 그 팀 게시판으로 분류',()=>{
 const f=fixture();
 f.ctx.blocks=['@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[오로라] 오늘 경기\n작성자 | **중립팬**\n본문'];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'[오로라] 오늘 경기');
 assert.equal(f.run('W().posts[0].club'),'오로라 스태그스');
 f.run('ui.cf="오로라 스태그스"');assert.match(f.run('cmView(W())'),/\[오로라\] 오늘 경기/);
 f.run('ui.cf="루멘 폭시스"');assert.doesNotMatch(f.run('cmView(W())'),/\[오로라\]/);
});
test('제목에 [팀명]이 없으면 기존처럼 작성자·고른 구단을 따른다',()=>{
 const f=fixture();
 f.ctx.blocks=['@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n말머리 없는 글\n작성자 | **루나팬**\n본문'];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'말머리 없는 글');
 assert.equal(f.run('W().posts[0].club'),'루나 래빗츠');
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'말머리 없는 직접 글',n_body:'본문',n_club:'마린 돌핀스',n_tm:'2023-05-16T10:00',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[1].title'),'말머리 없는 직접 글');
 assert.equal(f.run('W().posts[1].club'),'마린 돌핀스');
});
test('직접 작성 제목의 [팀명]이 작성자 구단보다 우선',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'[루멘 폭시스] 직접 작성',n_body:'본문',n_club:'루나 래빗츠',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].title'),'[루멘 폭시스] 직접 작성');
 assert.equal(f.run('W().posts[0].club'),'루멘 폭시스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루나 래빗츠');
 f.run('ui.cf="루멘 폭시스"');assert.match(f.run('cmView(W())'),/\[루멘 폭시스\] 직접 작성/);
});
test('수정에서 제목의 [팀명]을 바꾸면 게시판 분류가 바뀌고 말머리는 남는다',()=>{
 const f=fixture();legacy(f);f.run('cmIdentity.prepare(W())');const p=f.run('JSON.stringify(W().posts[0])'),post=JSON.parse(p);
 for(const [id,value] of Object.entries({e_tm:f.run('msDateField(W().posts[0].time)'),e_a:'루나팬',e_b:'본문',e_t:'[버텍스] 기존글',e_l:'8',e_v:'9',e_person:post.cmPerson,e_ca0:'루나팬',e_ct0:'댓글',ec_0_person:post.comments[0].cmPerson,e_ca1:'루나팬',e_ct1:'답글',ec_1_person:post.comments[1].cmPerson}))f.field(id,value);
 f.run('ui.ed="old";saveEd()');
 assert.equal(f.run('W().posts[0].title'),'[버텍스] 기존글');
 assert.equal(f.run('W().posts[0].club'),'버텍스 팬서스');
 f.run('ui.cf="버텍스 팬서스"');assert.match(f.run('cmView(W())'),/\[버텍스\] 기존글/);
 assert.equal(f.run('W().posts[0].comments[1].re'),0);assert.equal(f.run('W().posts[0].time'),12345);
});
test('제목 [팀명] 분류는 가상 IP를 화면에 되살리지 않고 내부 IP를 보존',()=>{
 const f=fixture();
 f.ctx.blocks=[block('fan-a','223.38','**루나팬** [인물: fan-a] 댓글')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].club'),'루나 래빗츠');
 assert.equal(f.run('cmIdentity.ip(W(),W().posts[0])'),'223.38');
 assert.doesNotMatch(f.run('cmView(W())'),/223\.38|cm-ip/);
});

/* ---------- 새 글 일괄 등록 댓글의 [구단명] ---------- */
const cmBlock=comments=>`@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[루나] 오늘 경기 후기\n작성자 | **루나팬**\n본문\n**댓글**\n${comments}`;
test('새 글 일괄 등록 댓글의 [구단명]을 구단 색으로 읽고 본문에서 지움',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock(['**루멘팬** [루멘] 병원인데 경기 못 봤습니다.',
  '**제니스팬** [인물: royal-c] [루나] 순서가 섞여도 됩니다.',
  '**숲지기** [후기] 병원인데 경기 못 봤어요.',
  '**버텍스팬** [버텍스 팬서스] 긴 이름도 됩니다.'].join('\n'))];
 assert.equal(f.run('reg(W(),blocks,postNow(),"test").errors'),undefined);
 const p=f.run('JSON.stringify(W().posts[0])'),post=JSON.parse(p);
 assert.deepEqual(post.comments.map(c=>c.t),['병원인데 경기 못 봤습니다.','순서가 섞여도 됩니다.','[후기] 병원인데 경기 못 봤어요.','긴 이름도 됩니다.']);
 assert.deepEqual(post.comments.map(c=>f.run(`cmIdentity.clubName(W(),W().posts[0].comments[${post.comments.indexOf(c)}])`)),['루멘 폭시스','루나 래빗츠','','버텍스 팬서스']);
 assert.equal(f.run('cmIdentity.get(W(),"text:royal-c").club'),'루나 래빗츠');
 const html=f.run('cmc(W().posts[0],W())');
 assert.doesNotMatch(html,/\[(루나|루멘|버텍스|인물|IP)\b/);
 assert.match(html,/\[후기\] 병원인데/);
 assert.match(html,new RegExp(JSON.parse(f.run('JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),"루멘 폭시스").color))')).light));
});
test('댓글 [구단명]은 같은 인물의 다른 댓글에서 구단을 지우지 않음',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock('**루멘팬** [인물: ocean-one] [루멘] 첫 댓글\n**루멘팬** [인물: ocean-one] 구단 표기 없는 두 번째')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].comments[0].cmPerson'),f.run('W().posts[0].comments[1].cmPerson'));
 assert.equal(f.run('cmIdentity.get(W(),"text:ocean-one").club'),'루멘 폭시스');
 assert.equal(f.run('W().posts[0].comments[1].t'),'구단 표기 없는 두 번째');
});
test('댓글의 구단이 아닌 [말머리]는 본문에 그대로 남김',()=>{
 const f=fixture();
 f.ctx.blocks=[cmBlock('**중립팬** [질문] 이거 어디서 봐요?\n**중립팬** [루나경기] 붙여 쓴 표기는 구단으로 보지 않음')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.deepEqual(f.run('JSON.stringify(W().posts[0].comments.map(c=>c.t))'),JSON.stringify(['[질문] 이거 어디서 봐요?','[루나경기] 붙여 쓴 표기는 구단으로 보지 않음']));
 assert.equal(f.run('W().posts[0].comments.every(c=>cmIdentity.clubName(W(),c)==="")'),true);
});

/* ---------- 새 글 일괄 등록 작성자의 [구단명] ---------- */
const authorBlock=(author,title='[루나] 오늘 경기 후기',meta='')=>`@: **KBO 공식 팬 커뮤니티**\n${meta}**작성일** 2023-05-15 14:30\n${title}\n작성자 | ${author}\n본문`;
test('작성자 뒤 [구단명]은 이름에서 떨어져 작성자 구단이 되고 제목 말머리는 남는다',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**직관갈래** [루멘]')];
 assert.equal(f.run('reg(W(),blocks,postNow(),"test").errors'),undefined);
 const post=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 assert.equal(post.author,'직관갈래');
 assert.equal(post.title,'[루나] 오늘 경기 후기');
 assert.equal(post.club,'루나 래빗츠');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루멘 폭시스');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/cm-name/);
 f.run('ui.cf="루나 래빗츠"');assert.match(f.run('cmView(W())'),/\[루나\] 오늘 경기 후기/);
 assert.doesNotMatch(f.run('cmView(W())'),/직관갈래\*\*|\[루멘\]/);
});
test('작성자 앞 [구단명]과 구단 아닌 [말머리]도 같은 규칙',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**[루멘 폭시스] 바다소년**'),authorBlock('**중립팬** [잡담]','말머리 없는 글', '')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].author'),'바다소년');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루멘 폭시스');
 // 구단이 아닌 [잡담]은 닉네임에 남고, 제목 말머리도 없어 작성자 구단은 지정되지 않는다.
 assert.equal(f.run('W().posts[1].author'),'중립팬 [잡담]');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[1].cmPerson).club'),undefined);
});
test('작성자 구단 표기가 없으면 제목 [팀명]을 작성자 색으로 빌린다',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**중립팬**','[버텍스] 어제 경기 어땠나요')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].title'),'[버텍스] 어제 경기 어땠나요');
 assert.equal(f.run('W().posts[0].club'),'버텍스 팬서스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'버텍스 팬서스');
 assert.match(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0])'),/cm-name/);
});
test('작성자 표기가 있으면 제목 말머리보다 작성자 구단이 우선',()=>{
 const f=fixture();
 f.ctx.blocks=[authorBlock('**바다소년** [루멘]','[루나] 두 구단 이야기')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].club'),'루나 래빗츠');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'루멘 폭시스');
 assert.equal(f.run('cmIdentity.name(W(),W().posts[0].author,W().posts[0],W().posts[0]).includes("cm-op")'),true);
});
test('이미 구단이 있는 인물은 제목 말머리로 덮지 않음',()=>{
 const f=fixture();
 f.run('cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:{},nick:"루멘팬",person:"text:ocean-a",club:"루멘 폭시스"}]))');
 f.ctx.blocks=[authorBlock('**루멘팬**','[루나] 새 글','**인물 ID** ocean-a\n')];
 f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(f.run('W().posts[0].author'),'루멘팬');
 assert.equal(f.run('cmIdentity.get(W(),"text:ocean-a").club'),'루멘 폭시스');
});
test('직접 작성에서 구단을 고르지 않아도 제목 [팀명]이 작성자 색으로',()=>{
 const f=fixture();
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'바다소년',n_title:'[마린] 직접 쓴 글',n_body:'본문',n_club:'',n_tm:'2023-05-15T14:30',n_person:'',n_ip:''}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts[0].club'),'마린 돌핀스');
 assert.equal(f.run('cmIdentity.get(W(),W().posts[0].cmPerson).club'),'마린 돌핀스');
});
test('세계관이 아직 없을 때(예시 데이터 생성)에도 구단 표기 때문에 멈추지 않음',()=>{
 const f=fixture();
 f.ctx.b='@: **KBO 공식 팬 커뮤니티**\n**작성일** 2023-05-15 14:30\n[루나] 글\n작성자 | **루나팬** [루멘]\n본문\n**댓글**\n**루멘팬** [루멘] 댓글';
 f.run('const keep=S;S=undefined;const p=parse(b);S=keep;window.__p=JSON.stringify([p.bad||"",p.author,p.comments[0].t])');
 assert.deepEqual(JSON.parse(f.run('window.__p')),['','루나팬 [루멘]','[루멘] 댓글']);
});

/* ---------- 작성자 줄의 짧은 구단명 + [인물: id] ---------- */
// v76 기본 구단에 '아렌 베어스'(짧은 이름 '아렌')가 생겼으므로, 기존 세계관처럼 아렌 브루인스를 등록한 세계관은 기본 구단에 아렌 베어스가 없다.
const AREnClub=`W().clubs=W().clubs.filter(c=>c.name!=='아렌 베어스');W().clubs.push({name:'아렌 브루인스',short:'아렌',en:'AREN BRUINS',emoji:'⚾',color:'#1F3A5F',sub:'#6f8fb5'})`;
const authorCase=(who,title)=>`@: **커뮤니티**\n**작성일** 2026-11-21 11:23\n**${title}**\n작성자 | ${who}\n본문입니다.`;
test('작성자 줄의 [루나]·[루나 래빗츠]·[아렌 브루인스]는 뒤에 [인물: id]가 붙어도 구단·인물로 읽고 미리보기 경고가 없다',()=>{
 const f=fixture();
 f.run(AREnClub);
 const cases=[
  {who:'**분홍토끼** [루나] [인물: pink_rabbit]',title:'[루나] 이도하 결혼 발표',author:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit'},
  {who:'**분홍토끼** [루나 래빗츠] [인물: pink_rabbit]',title:'[루나] 이도하 결혼 발표',author:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit'},
  {who:'**네이비곰** [아렌 브루인스] [인물: navy_bear]',title:'[아렌] 이도하 예비 신부님 아렌팬이래',author:'네이비곰',club:'아렌 브루인스',person:'text:navy_bear'},
  {who:'**분홍토끼** [인물: pink_rabbit] [루나]',title:'[루나] 이도하 결혼 발표',author:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit'}
 ];
 for(const c of cases){
  const block=authorCase(c.who,c.title);
  const parsed=JSON.parse(f.run(`JSON.stringify(parse(${JSON.stringify(block)}))`));
  assert.equal(parsed.author,c.author,`${c.who} author`);
  assert.equal(parsed.cmAuthorClub,c.club,`${c.who} club`);
  assert.equal(parsed.cmPersonHint,c.person,`${c.who} person`);
  const warns=JSON.parse(f.run(`(()=>{const p=parse(${JSON.stringify(block)});const pw={...W(),posts:[]};return JSON.stringify(pvWarns(W(),p,pw,[]))})()`));
  assert.deepEqual(warns,[],`${c.who} 경고 없음`);
  const pv=f.run(`ui.pv={blocks:[${JSON.stringify(block)}]};pvHtml(W())`);
  assert.doesNotMatch(pv,/양식 확인/,`${c.who} 미리보기 경고 상자 없음`);
  assert.doesNotMatch(pv,/등록된 구단이 아니어서/);
  assert.ok(pv.includes(c.author));
 }
 // 실제 등록 뒤에도 작성자 이름·구단·인물이 깔끔하게 남는다
 const blocks=cases.map(c=>authorCase(c.who,c.title));
 assert.equal(f.run(`reg(W(),${JSON.stringify(blocks)},postNow(),'test').errors`),undefined);
 const posts=JSON.parse(f.run('JSON.stringify(W().posts)'));
 assert.deepEqual(posts.map(p=>p.author),cases.map(c=>c.author));
 assert.deepEqual(posts.map(p=>p.cmPerson),cases.map(c=>c.person));
 assert.deepEqual(posts.map(p=>f.run(`cmIdentity.get(W(),${JSON.stringify(p.cmPerson)}).club`)),cases.map(c=>c.club));
 for(const [i,c] of cases.entries()){
  const tone=JSON.parse(f.run(`JSON.stringify(cmIdentity.tone(cmIdentity.clubOf(W(),${JSON.stringify(c.club)}).color))`));
  const html=f.run(`cmIdentity.name(W(),W().posts[${i}].author,W().posts[${i}],W().posts[${i}])`);
  assert.match(html,/class=cm-name/,c.who);
  assert.match(html,new RegExp(tone.light),c.who);
  assert.doesNotMatch(html,/\[루나|\[아렌|\[인물|pink_rabbit|navy_bear/,c.who);
 }
});
test('작성자 [구단명]·[인물: id]은 앞뒤 어느 순서든 읽고 등록되지 않은 말머리는 남긴다',()=>{
 const f=fixture();
 f.run(AREnClub);
 const who=t=>JSON.parse(f.run(`JSON.stringify(cmIdentity.authorTokens(W(),${JSON.stringify(t)}))`));
 assert.deepEqual(who('분홍토끼 [루나] [인물: pink_rabbit]'),{t:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit',ip:''});
 assert.deepEqual(who('분홍토끼 [루나 래빗츠] [인물: pink_rabbit]'),{t:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit',ip:''});
 assert.deepEqual(who('분홍토끼 [인물: pink_rabbit] [루나]'),{t:'분홍토끼',club:'루나 래빗츠',person:'text:pink_rabbit',ip:''});
 assert.deepEqual(who('[아렌] [인물: navy_bear] 네이비곰'),{t:'네이비곰',club:'아렌 브루인스',person:'text:navy_bear',ip:''});
 assert.deepEqual(who('분홍토끼 [후기]'),{t:'분홍토끼 [후기]',club:'',person:'',ip:''});
 assert.deepEqual(who('[루나]'),{t:'[루나]',club:'',person:'',ip:''});
});
