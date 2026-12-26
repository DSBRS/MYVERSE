const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];

// X·인스타그램 댓글·대댓글 닉네임·아이디 분리 — v59
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{top(){},clearComposer(){},focusReply(){},back(){},reveal(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`saved=[];rendered=[];
S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],last:{},seen:{}}]};
mv={writeState:async s=>{saved.push(s)},writeImage:async()=>{}};
render=()=>{rendered.push(1)};
ui.tab='x';ui.view=null;`);
 const field=(id,value)=>{elements[id]={value,setCustomValidity(){},reportValidity(){}};return elements[id]};
 return {run,field,elements};
}
const P=(run,src)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
const W=(run)=>JSON.parse(run('JSON.stringify(W())'));
const DATE='\n**작성일** 2026-12-23 21:50';

test('일괄 등록에서 X 댓글·대댓글의 **닉네임 (@아이디)** 를 아이디와 닉네임으로 나눠 저장한다',()=>{
 const {run}=fixture();
 const src=`@: X | 피피의당근 (@pipi_carrot)${DATE}\n트윗 본문\n**댓글**\n**달빛 (@dalbit_01)** 아직도 혜택 요구하시나요\nㄴ **피피의당근 (@pipi_carrot)** 요즘은 조금 덜해요`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const w=W(run),p=w.posts[0];
 assert.equal(p.comments.length,2);
 assert.equal(p.comments[0].a,'dalbit_01');
 assert.equal(p.comments[0].t,'아직도 혜택 요구하시나요');
 assert.equal(p.comments[1].a,'pipi_carrot');
 assert.equal(p.comments[1].re,0);
 // 저장된 댓글에는 임시 닉네임 필드가 남지 않는다
 assert.equal(Object.prototype.hasOwnProperty.call(p.comments[0],'accNick'),false);
 assert.equal(w.accounts.length,2);
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 assert.equal(w.accounts.find(a=>a.id==='pipi_carrot').nick,'피피의당근');
 // 댓글 작성 표기 변형도 같은 규칙으로 나뉜다
 const x=P(run,`@: X | pipi_carrot${DATE}\n둘째 트윗\n**댓글**\n**달빛(@dalbit_02)** 붙여쓰기\n**dalbit_03 | 달빛이** 파이프\n**@plain_nick** 골뱅이\n**노을 (@노을)** 한글 아이디`);
 assert.deepEqual(x.comments.map(c=>c.a),['dalbit_02','dalbit_03','plain_nick','노을']);
 assert.deepEqual(x.comments.map(c=>c.accNick),['달빛','달빛이',undefined,'노을']);
 assert.equal(x.comments[2].t,'골뱅이');
});

test('인스타그램 댓글은 아이디와 닉네임을 나눠 저장하고, 화면에는 실제 인스타처럼 아이디만 보여 준다',()=>{
 const {run}=fixture();
 const src=`@: Instagram | 루나 (@luna.archive)${DATE}\n[이미지 1: 사진 | 캡션]\n본문\n**댓글**\n**달빛 (@dalbit_01)** 꽃 예뻐요\nㄴ **루나 (@luna.archive)** 고마워요\n**plain_fan** 닉네임 없는 댓글`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'ig')`);
 const w=W(run),p=w.posts[0];
 assert.equal(p.platform,'ig');
 assert.deepEqual(p.comments.map(c=>c.a),['dalbit_01','luna.archive','plain_fan']);
 assert.equal(p.comments[1].re,0);
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 assert.equal(w.accounts.find(a=>a.id==='plain_fan').nick,'plain_fan');
 const markup=run(`icm(FP(${JSON.stringify(p.id)}),W())`);
 assert.match(markup,/<b>dalbit_01<\/b> <span class=pw>꽃 예뻐요<\/span>/);
 assert.match(markup,/<b>luna\.archive<\/b> <span class=pw>고마워요<\/span>/);
 assert.ok(markup.includes('<b>plain_fan</b>'));
 assert.ok(!markup.includes('@dalbit_01'));
 assert.ok(!markup.includes('달빛'));
 assert.ok(!markup.includes('루나'));
 assert.ok(!markup.includes('@plain_fan'));
});

test('`@: 댓글 추가`와 `댓글 일괄 추가`에서도 X·인스타 댓글 작성자가 나뉜다',()=>{
 const {run,field}=fixture();
 const src=`@: X | 피피의당근 (@pipi_carrot)${DATE}\n트윗 본문\n\n---\n\n@: 댓글 추가 | X | @pipi_carrot | 트윗\n**달빛 (@dalbit_01)** 댓글 추가로 붙인 댓글\nㄴ **피피의당근 (@pipi_carrot)** 답글`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const w=W(run),p=w.posts[0];
 assert.equal(p.comments.length,2);
 assert.equal(p.comments[0].a,'dalbit_01');
 assert.equal(p.comments[1].a,'pipi_carrot');
 assert.equal(p.comments[1].re,0);
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 // 이미 올라간 글에 댓글 일괄 추가(bcAdd)
 run(`ui.bc={pid:${JSON.stringify(p.id)},text:'',error:'',rt:-1,reply:false}`);
 const add=`**달빛 (@dalbit_02)** 일괄 추가 댓글\nㄴ **달빛 (@dalbit_01)** 대댓글`;
 run(`ui.bc.text=${JSON.stringify(add)}`);
 field('bc_t',add);
 run('bcAdd()');
 const w2=W(run),p2=w2.posts[0];
 assert.equal(p2.comments.length,4);
 assert.equal(p2.comments[2].a,'dalbit_02');
 assert.equal(p2.comments[3].a,'dalbit_01');
 assert.equal(p2.comments[3].re,2);
 assert.equal(w2.accounts.find(a=>a.id==='dalbit_02').nick,'달빛');
 // 인스타 댓글 추가 블록도 같다
 const ca=P(run,`@: 댓글 추가 | 인스타 | @luna.archive | 꽃\n**달빛 (@dalbit_03)** 인스타 댓글`);
 assert.equal(ca.platform,'ca');assert.equal(ca.target,'ig');
 assert.equal(ca.comments[0].a,'dalbit_03');assert.equal(ca.comments[0].accNick,'달빛');
});

test('아이디만 적은 댓글은 이미 정한 계정 닉네임을 덮지 않는다',()=>{
 const {run}=fixture();
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: X | 달빛 (@dalbit_01)${DATE}\n트윗 본문\n**댓글**\n**달빛 (@dalbit_01)** 첫 댓글`)}),postNow(W()),'t1')`);
 assert.equal(W(run).accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 run(`reg(W(),splitBlocks(${JSON.stringify(`@: 댓글 추가 | X | @dalbit_01 | 트윗\n**dalbit_01** 아이디만 적은 댓글`)}),postNow(W()),'t2')`);
 const w=W(run),p=w.posts[0];
 assert.equal(p.comments.length,2);
 assert.equal(p.comments[1].a,'dalbit_01');
 assert.equal(w.accounts.length,1);
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 // 처음 나오는 아이디를 아이디만으로 적으면 기본 닉네임은 아이디 그대로다
 const ex=P(run,`@: X | pipi_carrot${DATE}\n새 트윗\n**댓글**\n**new_guest** 처음 댓글`);
 assert.equal(ex.comments[0].a,'new_guest');assert.equal(ex.comments[0].accNick,undefined);
});

test('X·인스타 답글 작성창(cmpz·replyBox)에 닉네임(선택)이 있어 새 댓글 계정을 나눠 만든다',()=>{
 const {run,field}=fixture();
 const src=`@: X | 피피의당근 (@pipi_carrot)${DATE}\n트윗 본문\n**댓글**\n**달빛 (@dalbit_01)** 댓글`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const pid=run(`vis(W(),'x')[0].id`);
 run(`ui.edit=true;ui.view={t:'post',id:${JSON.stringify(pid)}};window.__x=xView(W())`);
 const xv=run('window.__x');
 assert.match(xv,/id=cx_new placeholder="새 아이디\(선택\)"/);
 assert.match(xv,/id=cx_newnick placeholder="닉네임\(선택\)"/);
 assert.ok(xv.indexOf('id=cx_new')<xv.indexOf('id=cx_newnick'));
 // 댓글마다 열리는 답글 작성창에도 함께 붙는다
 run(`ui.rt={pid:${JSON.stringify(pid)},i:0};window.__rb=replyBox(FP(${JSON.stringify(pid)}),W(),0,'x')`);
 const rb=run('window.__rb');
 assert.match(rb,/id=cx_newnick placeholder="닉네임\(선택\)"/);
 assert.match(rb,/<textarea id=cx_t[^>]*>@dalbit_01 <\/textarea>/);
 for(const [id,v] of Object.entries({cx_t:'새 답글',cx_new:'@new_fan',cx_acc:'',cx_newnick:'새 팬'}))field(id,v);
 run(`sendCm(${JSON.stringify(pid)},'x')`);
 let w=W(run),p=w.posts[0];
 assert.equal(p.comments[1].a,'new_fan');
 assert.equal(p.comments[1].t,'새 답글');
 assert.equal(p.comments[1].re,0);
 assert.equal(w.accounts.find(a=>a.id==='new_fan').nick,'새 팬');
 // 인스타그램 댓글 작성창도 같다
 const ig=`@: Instagram | 루나 (@luna.archive)${DATE}\n[이미지 1: 사진 | 캡션]\n본문\n**댓글**\n**달빛 (@dalbit_01)** 꽃 예뻐요`;
 run(`reg(W(),splitBlocks(${JSON.stringify(ig)}),postNow(W()),'ig')`);
 const ipid=run(`vis(W(),'ig')[0].id`);
 const ic=run(`cmpz(FP(${JSON.stringify(ipid)}),W(),'ig')`);
 assert.match(ic,/id=cx_newnick placeholder="닉네임\(선택\)"/);
 for(const [id,v] of Object.entries({cx_t:'인스타 댓글',cx_new:'ig_fan',cx_acc:'',cx_newnick:'인스타 팬'}))field(id,v);
 run(`sendCm(${JSON.stringify(ipid)},'ig')`);
 w=W(run);
 const ip=w.posts.find(x=>x.id===ipid);
 assert.equal(ip.comments[1].a,'ig_fan');
 assert.equal(ip.comments[1].t,'인스타 댓글');
 assert.equal(w.accounts.find(a=>a.id==='ig_fan').nick,'인스타 팬');
});

test('이미 올린 X 댓글을 편집 모드 연필로 아이디·닉네임 나눠 고치면 답글 멘션도 새 아이디로 바뀐다',()=>{
 const {run,field}=fixture();
 const src=`@: X | 피피의당근 (@pipi_carrot)${DATE}\n트윗 본문\n**댓글**\n**달빛** 요즘은 조금 덜해요\nㄴ **피피의당근 (@pipi_carrot)** 아직도 혜택 요구하시나요`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const pid=run(`vis(W(),'x')[0].id`);
 let p=W(run).posts[0];
 assert.equal(p.comments[0].a,'달빛');
 // 지금 화면: 달빛 @달빛, 답글 멘션도 @달빛
 let rows=run(`xrep(FP(${JSON.stringify(pid)}),W())`);
 assert.match(rows,/<b>달빛<\/b>[\s\S]{0,80}<span class=mut>@달빛 · /);
 assert.ok(rows.includes('@달빛</span> 님에게 보내는 답글'));
 assert.doesNotMatch(rows,/aria-label="댓글 수정"/);
 // 편집 모드에서만 댓글 수정 연필이 보인다
 run(`ui.edit=true;window.__r1=xrep(FP(${JSON.stringify(pid)}),W())`);
 assert.match(run('window.__r1'),/aria-label="댓글 수정"/);
 // 인라인 편집기에는 아이디 (@ 없이)·닉네임·내용이 따로 있다
 run(`ui.ce={pid:${JSON.stringify(pid)},i:0};window.__ed1=xrep(FP(${JSON.stringify(pid)}),W())`);
 const ed=run('window.__ed1');
 assert.match(ed,/id=ce_id value="달빛"/);
 assert.match(ed,/id=ce_nick value="달빛"/);
 assert.match(ed,/아이디 \(@ 없이\)/);
 for(const [id,v] of Object.entries({ce_id:'@dalbit_01',ce_nick:'달빛',ce_t:'요즘은 조금 덜해요'}))field(id,v);
 run('ceSave()');
 const w=W(run);
 p=w.posts[0];
 assert.equal(p.comments[0].a,'dalbit_01');
 assert.equal(p.comments[0].t,'요즘은 조금 덜해요');
 // 다른 댓글과 원래 계정은 그대로 남는다
 assert.equal(p.comments[1].a,'pipi_carrot');
 assert.equal(p.comments[1].re,0);
 assert.equal(w.comments,undefined);
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 assert.ok(w.accounts.find(a=>a.id==='달빛'));
 // 화면에 달빛 @dalbit_01, 답글 멘션은 부모 댓글 아이디를 따라 @dalbit_01로 바뀐다
 run('ui.ce=null');
 const after=run(`xrep(FP(${JSON.stringify(pid)}),W())`);
 assert.match(after,/<b>달빛<\/b>[\s\S]{0,80}<span class=mut>@dalbit_01 · /);
 assert.ok(after.includes('@dalbit_01</span> 님에게 보내는 답글'));
 assert.ok(!after.includes('@달빛</span> 님에게 보내는 답글'));
});

test('게시물 수정 화면의 X·인스타 댓글도 아이디 (@ 없이)·닉네임 두 칸으로 고친다',()=>{
 const {run,field}=fixture();
 const src=`@: X | 피피의당근 (@pipi_carrot)${DATE}\n수정할 트윗\n**댓글**\n**달빛** 고칠 댓글`;
 run(`reg(W(),splitBlocks(${JSON.stringify(src)}),postNow(W()),'t')`);
 const pid=run(`vis(W(),'x')[0].id`);
 run(`ui.ed=${JSON.stringify(pid)};window.__ed=edHtml(W())`);
 const ed=run('window.__ed');
 assert.match(ed,/id=e_cai0 value="달빛"/);
 assert.match(ed,/id=e_cni0 value="달빛"/);
 assert.match(ed,/댓글도 아이디와 닉네임을 나눠 고칠 수 있어요/);
 assert.doesNotMatch(ed,/id=e_ca0 value=/);
 const p0=W(run).posts[0];
 const vals=Object.assign({e_a:p0.author,e_nick:'피피의당근',e_b:p0.body,e_tm:run(`msDateField(FP(${JSON.stringify(pid)}).time)`),e_l:'0',e_v:'0',e_r:'0',e_xqk:'',e_xqb:'',e_xqq:'',e_xqa:'',e_xqr:'',e_q:'',e_cai0:'dalbit_01',e_cni0:'달빛',e_ct0:'고쳐 쓴 댓글'});
 for(const [k,v] of Object.entries(vals))field(k,v);
 run(`ui.ed=${JSON.stringify(pid)};saveEd()`);
 const w=W(run),p=w.posts[0];
 assert.equal(p.comments[0].a,'dalbit_01');
 assert.equal(p.comments[0].t,'고쳐 쓴 댓글');
 assert.equal(w.accounts.find(a=>a.id==='dalbit_01').nick,'달빛');
 assert.equal(w.accounts.find(a=>a.id==='pipi_carrot').nick,'피피의당근');
 // 인스타그램 댓글도 인라인 편집기로 나눠 고칠 수 있다
 const ig=`@: Instagram | 루나 (@luna.archive)${DATE}\n[이미지 1: 사진 | 캡션]\n본문\n**댓글**\n**달빛** 인스타 댓글`;
 run(`reg(W(),splitBlocks(${JSON.stringify(ig)}),postNow(W()),'ig')`);
 const ipid=run(`vis(W(),'ig')[0].id`);
 run(`ui.edit=true;window.__ic=icm(FP(${JSON.stringify(ipid)}),W())`);
 assert.match(run('window.__ic'),/댓글 수정/);
 run(`ui.ce={pid:${JSON.stringify(ipid)},i:0};window.__ic2=icm(FP(${JSON.stringify(ipid)}),W())`);
 const ic2=run('window.__ic2');
 assert.match(ic2,/id=ce_id value="달빛"/);
 assert.match(ic2,/id=ce_nick value="달빛"/);
 for(const [id,v] of Object.entries({ce_id:'dalbit_09',ce_nick:'달빛',ce_t:'인스타 댓글 고침'}))field(id,v);
 run('ceSave()');
 const w2=W(run),ip=w2.posts.find(x=>x.id===ipid);
 assert.equal(ip.comments[0].a,'dalbit_09');
 assert.equal(w2.accounts.find(a=>a.id==='dalbit_09').nick,'달빛');
 assert.match(run(`icm(FP(${JSON.stringify(ipid)}),W())`),/<b>dalbit_09<\/b> <span class=pw>인스타 댓글 고침<\/span>/);
 assert.ok(!run(`icm(FP(${JSON.stringify(ipid)}),W())`).includes('@dalbit_09'));
});

test('FULL_FORM_TEXT(v70)와 관리 탭 도움말에 댓글·대댓글 닉네임·아이디 분리 안내가 있다',()=>{
 const {run}=fixture();
 const form=run('FULL_FORM_TEXT');
 assert.match(form,/\[MYVERSE 일괄 등록 전체 양식 \(v83 기준\)\]/);
 assert.ok(form.includes('**피피의당근 (@pipi_carrot)**'));
 assert.ok(form.includes('ㄴ **달빛 (@dalbit_01)**'));
 assert.ok(form.includes('댓글·대댓글도 **닉네임 (@아이디)**'));
 const admin=run('adminView(W())');
 assert.match(admin,/계정 닉네임·아이디 분리 \(X·인스타그램·인스타 스토리·댓글\)/);
 assert.ok(admin.includes('**닉네임 (@아이디)**'));
 assert.ok(admin.includes('답글 작성창의 <code>닉네임(선택)</code>'));
 // 안내한 예시가 그대로 나뉘어 파싱된다
 const ex=P(run,`@: X | 피피의당근 (@pipi_carrot)${DATE}\n트윗 본문\n**댓글**\n**피피의당근 (@pipi_carrot)** 아직도 혜택 요구하시나요\nㄴ **달빛 (@dalbit_01)** 요즘은 조금 덜해요`);
 assert.equal(ex.comments[0].a,'pipi_carrot');assert.equal(ex.comments[0].accNick,'피피의당근');
 assert.equal(ex.comments[1].a,'dalbit_01');assert.equal(ex.comments[1].accNick,'달빛');
});
