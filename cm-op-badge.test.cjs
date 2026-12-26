const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={},alerts=[];
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{clearComposer(){},focusReply(){},back(){}},alert:m=>alerts.push(m),document:{getElementById:id=>elements[id]||null,querySelectorAll:()=>[]}});
 vm.runInContext(app,ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=code=>vm.runInContext(code,ctx);
 run(`const w=mkWorld('test');w.id='world-a';S={cur:w.id,worlds:[w]};save=()=>{};render=()=>{};`);
 const field=(id,value)=>(elements[id]={value,checked:false,setCustomValidity(){},reportValidity(){}});
 return {run,ctx,elements,alerts,field};
}
// 사용자 스크린샷: 원글 곰이좋아, 댓글 곰이좋아 "글쓴이 일단 스핀 보내봐야겠다"
function screenshotPost(f){
 f.run(`W().clubs=[];W().posts=[{id:'gom',platform:'cm',author:'곰이좋아',title:'[아렌] 이도하 홈런 치고 우리가 이기는 게 제일 좋다는 도리',body:'본문',time:1776000000000,comments:[{a:'곰이좋아',t:'글쓴이 일단 스핀 보내봐야겠다',re:-1,time:1776000600000}],imgs:[]}];cmIdentity.prepare(W());`);
}
test('스크린샷 그대로의 기존 댓글: 원글 작성자 곰이좋아 + 글쓴이 접두사 → 작성자 배지가 붙고 본문에서 접두사를 떼어 보여 줌',()=>{
 const f=fixture();screenshotPost(f);
 assert.match(f.run('cmIdentity.name(W(),"곰이좋아",W().posts[0].comments[0],W().posts[0])'),/<span class=cm-op>작성자<\/span>/);
 const html=f.run('cmc(W().posts[0],W())');
 assert.match(html,/곰이좋아<\/b>\s*<span class=cm-op>작성자<\/span>/);
 assert.match(html,/일단 스핀 보내봐야겠다/);
 assert.doesNotMatch(html,/글쓴이 일단 스핀/);
 // 저장된 데이터는 그대로다(표시에서만 떼어 냄).
 assert.equal(f.run('W().posts[0].comments[0].t'),'글쓴이 일단 스핀 보내봐야겠다');
});
test('다른 댓글 작성자가 같은 "글쓴이 ..." 문장을 써도 작성자 배지 없이 본문이 그대로 남음',()=>{
 const f=fixture();
 f.run(`W().clubs=[];W().posts=[{id:'gom',platform:'cm',author:'곰이좋아',title:'도리',body:'본문',time:1,comments:[{a:'네이비곰',t:'글쓴이 일단 스핀 보내봐야겠다',re:-1,time:2}],imgs:[]}];cmIdentity.prepare(W());`);
 assert.equal(f.run('cmIdentity.isOp(W().posts[0],W().posts[0].comments[0])'),false);
 const html=f.run('cmc(W().posts[0],W())');
 assert.doesNotMatch(html,/cm-op/);
 assert.match(html,/글쓴이 일단 스핀 보내봐야겠다/);
});
test('같은 닉네임이어도 글쓴이·[인물]·op 표시가 없으면 작성자 배지를 달지 않음(기존 불변식 유지)',()=>{
 const f=fixture();
 f.run(`W().clubs=[];W().posts=[{id:'gom',platform:'cm',author:'곰이좋아',title:'도리',body:'본문',time:1,comments:[{a:'곰이좋아',t:'일단 스핀 보내봐야겠다',re:-1,time:2}],imgs:[]}];cmIdentity.prepare(W());`);
 assert.notEqual(f.run('W().posts[0].comments[0].cmPerson'),f.run('W().posts[0].cmPerson'));
 assert.equal(f.run('cmIdentity.isOp(W().posts[0],W().posts[0].comments[0])'),false);
 assert.doesNotMatch(f.run('cmc(W().posts[0],W())'),/cm-op/);
});
test('문장 중간의 글쓴이는 표시를 떼지 않고 배지도 달지 않음',()=>{
 const f=fixture();
 f.run(`W().clubs=[];W().posts=[{id:'gom',platform:'cm',author:'곰이좋아',title:'도리',body:'본문',time:1,comments:[{a:'곰이좋아',t:'그 사람은 글쓴이 말이 맞다고 했다',re:-1,time:2}],imgs:[]}];cmIdentity.prepare(W());`);
 const html=f.run('cmc(W().posts[0],W())');
 assert.doesNotMatch(html,/cm-op/);
 assert.match(html,/그 사람은 글쓴이 말이 맞다고 했다/);
});
test('새 글 일괄 등록: [글쓴이]·(글쓴이)·[작성자]·(작성자) 표기와 **글쓴이** 작성자를 읽어 작성자 배지로 저장',()=>{
 const f=fixture();
 f.run(`W().clubs=[];`);
 f.ctx.blocks=[`@: **커뮤니티**\n**작성일** 2026-12-24 01:00\n**도리**\n작성자 | **곰이좋아**\n본문\n**댓글**\n**곰이좋아** [글쓴이] 첫 댓글\n**곰이좋아** (글쓴이) 둘째 댓글\n**네이비곰** [작성자] 셋째 댓글\n**곰이좋아** (작성자) 넷째 댓글\n**글쓴이** 다섯째 댓글`];
 assert.equal(f.run('reg(W(),blocks,postNow(),"test").errors'),undefined);
 const p=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 assert.deepEqual(p.comments.map(c=>c.t),['첫 댓글','둘째 댓글','셋째 댓글','넷째 댓글','다섯째 댓글']);
 assert.deepEqual(p.comments.map(c=>c.op), [true,true,true,true,true]);
 assert.equal(p.comments[4].a,'곰이좋아');
 assert.equal(p.comments.every(c=>c.cmPerson===p.cmPerson),true);
 const html=f.run('cmc(W().posts[0],W())');
 assert.equal((html.match(/<span class=cm-op>작성자<\/span>/g)||[]).length,5);
 assert.doesNotMatch(html,/\[글쓴이\]|\(글쓴이\)|\[작성자\]|\(작성자\)|글쓴이 다섯째/);
});
test('기존 글에 댓글 추가(@: 댓글 추가 | 커뮤니티)로도 표기를 지우고 c.op·원글 인물을 연결',()=>{
 const f=fixture();
 f.run(`W().clubs=[];`);
 f.ctx.blocks=[`@: **커뮤니티**\n**작성일** 2026-12-24 01:00\n**도리**\n작성자 | **곰이좋아**\n본문`,
  `@: 댓글 추가 | 커뮤니티 | 도리\n**곰이좋아** [글쓴이] 추가 댓글\n**네이비곰** (작성자) 다른 사람 표기\n**글쓴이** 이름으로 단 댓글`];
 const res=f.run('reg(W(),blocks,postNow(),"test")');
 assert.equal(res.errors,undefined);
 const p=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 assert.equal(p.comments.length,3);
 assert.deepEqual(p.comments.map(c=>c.t),['추가 댓글','다른 사람 표기','이름으로 단 댓글']);
 assert.deepEqual(p.comments.map(c=>!!c.op),[true,true,true]);
 assert.equal(p.comments[2].a,'곰이좋아');
 assert.equal(p.comments.every(c=>c.cmPerson===p.cmPerson),true);
});
test('댓글 일괄 추가 화면(bcAdd)에서도 [작성자]·(글쓴이)·**글쓴이**를 읽어 c.op로 저장',()=>{
 const f=fixture();
 f.run(`W().clubs=[];W().posts=[{id:'gom',platform:'cm',author:'곰이좋아',title:'도리',body:'본문',time:1776000000000,views:0,up:0,comments:[],imgs:[]}];cmIdentity.prepare(W());`);
 f.field('bc_t',`**곰이좋아** [작성자] 일괄 댓글\nㄴ **글쓴이** 대댓글\n**네이비곰** (글쓴이) 다른 표기`);
 f.run(`ui.bc={pid:'gom',text:'',error:'',rt:-1,reply:false};bcAdd()`);
 const p=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 assert.deepEqual(p.comments.map(c=>c.t),['일괄 댓글','대댓글','다른 표기']);
 assert.deepEqual(p.comments.map(c=>!!c.op),[true,true,true]);
 assert.equal(p.comments.map(c=>c.re).join(','),'-1,0,-1');
 assert.equal(p.comments[1].a,'곰이좋아');
 assert.equal(p.comments.every(c=>c.cmPerson===p.cmPerson),true);
 const html=f.run('cmc(W().posts[0],W())');
 assert.equal((html.match(/<span class=cm-op>작성자<\/span>/g)||[]).length,3);
 assert.doesNotMatch(html,/\[작성자\]|\(글쓴이\)|글쓴이 대댓글/);
});
test('커뮤니티 수정 화면에 작성자 배지 체크박스(ec_op_i)가 있고 appEd에서 c.op를 켜고 끈다',()=>{
 const f=fixture();
 f.run(`W().clubs=[];W().posts=[{id:'p',platform:'cm',author:'곰이좋아',title:'도리',body:'본문',time:1776000000000,views:5,up:2,comments:[{a:'네이비곰',t:'첫 댓글',re:-1,time:1776000100000},{a:'곰이좋아',t:'글쓴이 둘째 댓글',re:-1,time:1776000200000}],imgs:[]}];cmIdentity.prepare(W());ui.ed='p';`);
 const html=f.run('edHtml(W())');
 assert.match(html,/id=ec_op_0/);
 assert.match(html,/id=ec_op_1 checked/);
 assert.match(html,/작성자 배지/);
 const post=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 const tm=f.run('msDateField(W().posts[0].time)');
 for(const [id,value] of Object.entries({e_tm:tm,e_a:'곰이좋아',e_b:'본문',e_t:'도리',e_l:'2',e_v:'5',e_person:post.cmPerson,e_ca0:'네이비곰',e_ct0:'첫 댓글',ec_0_person:post.comments[0].cmPerson,e_ca1:'곰이좋아',e_ct1:'둘째 댓글',ec_1_person:post.comments[1].cmPerson}))f.field(id,value);
 f.field('ec_op_0','').checked=true;   // 켜기
 f.field('ec_op_1','').checked=false; // 끄기(글쓴이 접두사도 함께 정리)
 f.run('saveEd()');
 assert.equal(f.run('W().posts[0].comments[0].op'),true);
 assert.equal(f.run('W().posts[0].comments[1].op'),undefined);
 assert.equal(f.run('W().posts[0].comments[1].t'),'둘째 댓글');
 let out=f.run('cmc(W().posts[0],W())');
 assert.equal((out.match(/<span class=cm-op>작성자<\/span>/g)||[]).length,1);
 assert.match(out,/네이비곰<\/b>\s*<span class=cm-op>작성자<\/span>/);
 assert.match(out,/곰이좋아/);
 // 다시 수정 화면에서 첫 댓글 배지를 끄면 c.op가 사라지고 배지도 없어진다.
 f.run(`ui.ed='p'`);
 const post2=JSON.parse(f.run('JSON.stringify(W().posts[0])'));
 for(const [id,value] of Object.entries({e_tm:tm,e_a:'곰이좋아',e_b:'본문',e_t:'도리',e_l:'2',e_v:'5',e_person:post2.cmPerson,e_ca0:'네이비곰',e_ct0:'첫 댓글',ec_0_person:post2.comments[0].cmPerson,e_ca1:'곰이좋아',e_ct1:'둘째 댓글',ec_1_person:post2.comments[1].cmPerson}))f.field(id,value);
 f.field('ec_op_0','').checked=false; f.field('ec_op_1','').checked=false;
 f.run('saveEd()');
 assert.equal(f.run('W().posts[0].comments[0].op'),undefined);
 assert.doesNotMatch(f.run('cmc(W().posts[0],W())'),/cm-op/);
});
test('커뮤니티 도움말과 전체 양식(v70)에 작성자 배지 표기가 안내됨',()=>{
 const f=fixture();
 const form=f.run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v83 기준\)\]/);
 for(const s of ['[글쓴이]','(글쓴이)','[작성자]','(작성자)','**글쓴이** 내용','작성자 배지'])assert.ok(form.includes(s),s);
 const view=f.run('adminView(W())');
 assert.ok(view.includes('작성자 배지'));
 assert.ok(view.includes('[글쓴이]'));
 const bc=f.run(`ui.bc={pid:'x',text:'',error:'',rt:-1,reply:false};W().posts=[{id:'x',platform:'cm',author:'곰이좋아',title:'도리',comments:[]}];bcHtml(W())`);
 assert.ok(bc.includes('[글쓴이]'));
});
