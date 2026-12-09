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
test('인물 선택 시 닉네임과 IP 자동 입력, 세계관별 등록부 독립',()=>{
 const f=fixture();f.run('const r={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record:r,nick:"아렌팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_ip','');f.field('cx_nick','');f.run('cmIdentity.select("cx","account:alice")');assert.equal(f.elements.cx_ip.value,'223.38');assert.equal(f.elements.cx_nick.value,'아렌팬');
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

test('기존 인물 IP를 바꾼 후 댓글 입력창에 이전 IP가 남지 않음',()=>{
 const f=fixture();f.run('const record={};cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"아렌팬",person:"account:alice",ip:"223.38"}]))');
 f.field('cx_person','account:alice');f.field('cx_ip','223.38');
 f.run('cmIdentity.commit(W(),cmIdentity.plan(W(),[{record,nick:"아렌팬",person:"account:alice",ip:"118.235"}],true));cmIdentity.refreshComposers()');
 assert.equal(f.elements.cx_ip.value,'118.235');assert.equal(f.elements.cx_ip.readOnly,true);
 f.elements.cx_person.value='';f.elements.cx_ip.value='1.2';f.run('cmIdentity.refreshComposers()');assert.equal(f.elements.cx_ip.readOnly,false);assert.equal(f.elements.cx_ip.value,'1.2');
});

test('미래 글에 지금 댓글을 달아도 댓글 날짜는 게시일보다 이르지 않음',()=>{
 const f=fixture();legacy(f);f.run('W().posts[0].time=new Date("2099-01-01T00:00").getTime();cmIdentity.prepare(W())');
 for(const [id,value] of Object.entries({cx_t:'미래 글 댓글',cx_nick:'새 인물',cx_club:'',cx_person:'',cx_ip:''}))f.field(id,value);
 f.run('sendCm("old","cm")');assert.equal(f.run('W().posts[0].comments[2].time'),new Date('2099-01-01T00:00').getTime());
});
