const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map(),elements={};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{clearComposer(){},focusReply(){},back(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[
  {id:'ms1',platform:'ms',msKey:'bruins-opening',outlet:'브루인스 스포츠',author:'정하늘',title:'아렌 브루인스, 홈 개막전 승리',body:'연장 끝에 승리했다. [이미지 1: 관중석]',views:120,comments:[{a:'브루인스팬',t:'좋다',re:-1}],time:5},
  {id:'ms2',platform:'ms',msKey:'luna-trade',outlet:'루나 타임스',author:'서윤',title:'루나 래빗츠, 마무리 투수 영입',body:'계약 기간은 2년이다.',views:40,comments:[],time:6},
  {id:'eta1',platform:'eta',author:'익명',title:'중간고사 기간 도서관 자리',board:'자유게시판',body:'오늘도 만석이다.',likes:12,scrap:3,imgs:[],comments:[],time:3}
 ],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[],dms:[],msPress:[],last:{}}]};
 save=async()=>{};render=()=>{};ui.tab='eta';ui.view=null;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,elements,field};
}
const ETA_HEAD='@: 에타 | 자유게시판\n\n**개막전 다녀왔습니다**\n\n작성자 | **익명**\n\n';

test('에타 글의 `기사 | ID` 줄을 파싱해 본문에서 빼고 msRefs에 담는다',()=>{
 const {run}=fixture();
 const src=ETA_HEAD+'연장까지 갔네요.\n기사 | bruins-opening\n\n**공감** 3';
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'eta');
 assert.deepEqual(p.msRefs,['bruins-opening']);
 assert.equal(p.title,'개막전 다녀왔습니다');
 assert.equal(p.body,'연장까지 갔네요.');
 assert.doesNotMatch(p.body,/기사/);
});

test('에타 글의 `기사 | ID` 줄은 여러 번 적어도 중복 없이 쌓인다',()=>{
 const {run}=fixture();
 const src=ETA_HEAD+'본문\n기사 | bruins-opening\n기사 | luna-trade\n기사 | bruins-opening';
 const p=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}))`));
 assert.deepEqual(p.msRefs,['bruins-opening','luna-trade']);
});

test('에타 상세 화면에 M스포츠 기사 바로가기 카드가 본문 아래에 뜨고 누르면 기사로 이동',()=>{
 const {run}=fixture();
 run(`FP('eta1').msRefs=['bruins-opening'];ui.view={t:'eta',id:'eta1'}`);
 const html=run(`etaPostView(W(),FP('eta1'))`);
 assert.match(html,/class=ms-ref/);
 assert.match(html,/M스포츠 · 브루인스 스포츠/);
 assert.match(html,/아렌 브루인스, 홈 개막전 승리/);
 assert.match(html,/msOpen\('ms1',true\)/);
 assert.ok(html.indexOf('오늘도 만석이다.')<html.indexOf('class=ms-ref'),html);
 assert.ok(html.indexOf('class=ms-ref')<html.indexOf('eta-acts'),html);
});

test('에타 글에 붙인 기사 ID가 세계관에 없으면 카드가 열람 불가로 남는다',()=>{
 const {run}=fixture();
 run(`FP('eta1').msRefs=['no-such-article']`);
 const html=run(`etaPostView(W(),FP('eta1'))`);
 assert.match(html,/기사 열람 불가/);
 assert.match(html,/no-such-article/);
});

test('에타 글의 형식이 틀린 `기사 |` 줄은 양식 경고로 알려 준다',()=>{
 const {run}=fixture();
 const src=ETA_HEAD+'본문\n기사 | Bruins Opening';
 const warns=JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(src)}).warns||[])`));
 assert.ok(warns.some(x=>x.includes('기사')&&x.includes('줄을 읽지 못했어요')),warns.join(' / '));
});

test('미리보기에서 에타 글에 붙인 기사 ID가 연결되지 않으면 경고하고, 연결되면 경고하지 않는다',()=>{
 const {run}=fixture();
 const warned=(key)=>{
  run(`globalThis.__p=parse(${JSON.stringify(ETA_HEAD+'본문\n기사 | '+key)})`);
  return JSON.parse(run(`JSON.stringify(pvWarns(W(),globalThis.__p,W(),[]))`));
 };
 const miss=warned('no-such-article');
 assert.ok(miss.length===1&&miss[0].includes('no-such-article'),miss.join(' / '));
 assert.deepEqual(warned('bruins-opening'),[]);
});

test('에타 새 글 작성에서도 M스포츠 기사 첨부(msShare)가 글에 붙는다',()=>{
 const {run,field}=fixture();
 field('n_pl','eta');field('n_body','연장까지 갔네요.');field('n_title','개막전 다녀왔습니다');
 field('n_enick','익명');field('n_eboard','자유게시판');field('n_new','');field('n_acc','');field('n_q','');
 field('n_tm',run('msDateField(postNow(W()))'));
 run(`ui.np={pl:'eta',msShare:'bruins-opening',title:'아렌 브루인스, 홈 개막전 승리'};npSave()`);
 const p=JSON.parse(run(`JSON.stringify(W().posts.filter(x=>x.platform==='eta').slice(-1)[0])`));
 assert.deepEqual(p.msRefs,['bruins-opening']);
 assert.equal(p.title,'개막전 다녀왔습니다');
 assert.equal(p.body,'연장까지 갔네요.');
 assert.equal(p.board,'자유게시판');
 assert.equal(run(`msRefs(W(),FP('${p.id}')).includes('msOpen(\\'ms1\\',true)')`),true);
});

test('에타 글 수정에서 본문을 고쳐도 붙여 둔 M스포츠 기사는 그대로 남는다',()=>{
 const {run,field}=fixture();
 run(`FP('eta1').msRefs=['bruins-opening']`);
 field('e_t','중간고사 기간 도서관 자리');field('e_a','익명');field('e_b','오늘도 만석이다. 자리 없다.');
 field('e_board','자유게시판');field('e_board_new','');field('e_l','12');field('e_s','3');field('e_v','7');
 field('e_tm',run(`msDateField(FP('eta1').time)`));
 run(`ui.ed='eta1';saveEd()`);
 const p=JSON.parse(run(`JSON.stringify(FP('eta1'))`));
 assert.deepEqual(p.msRefs,['bruins-opening']);
 assert.equal(p.body,'오늘도 만석이다. 자리 없다.');
 assert.equal(p.title,'중간고사 기간 도서관 자리');
});

test('M스포츠 기사에서 에타로 인용하면 에타 작성 화면에 기사가 첨부된 채 열린다',()=>{
 const {run}=fixture();
 run(`ui.view={t:'ms',id:'ms1'};msShare('eta')`);
 assert.equal(run('ui.np.pl'),'eta');
 assert.equal(run('ui.np.msShare'),'bruins-opening');
 const html=run(`npHtml(W())`);
 assert.match(html,/M스포츠 기사 첨부/);
 assert.match(html,/아렌 브루인스, 홈 개막전 승리/);
});

test('에타 본문의 [기사: 제목]·[M스포츠: ID] 태그가 M스포츠 기사 카드로 연결된다',()=>{
 const {run}=fixture();
 const htmlFor=body=>{
  run(`globalThis.__p={id:'p1',platform:'eta',author:'익명',title:'t',body:${JSON.stringify(body)},imgs:[],comments:[],time:1}`);
  return run('cmb(globalThis.__p)');
 };
 const byTitle=htmlFor('어제 기사 봤어.\n[기사: 아렌 브루인스, 홈 개막전 승리]\n난 못 갔다.');
 assert.equal((byTitle.match(/class=ep-card /g)||[]).length,1,byTitle);
 assert.match(byTitle,/M스포츠 · 브루인스 스포츠/);
 assert.match(byTitle,/epGoMs\('ms1'\)/);
 assert.doesNotMatch(byTitle,/\[기사:/);
 assert.doesNotMatch(byTitle,/\{\{ms:/);
 assert.ok(byTitle.indexOf('어제 기사 봤어.')<byTitle.indexOf('class=ep-card '),byTitle);
 const byId=htmlFor('[M스포츠: bruins-opening]');
 assert.match(byId,/epGoMs\('ms1'\)/);
 const msShort=htmlFor('[M스포츠: 루나 래빗츠, 마무리 투수 영입]');
 assert.match(msShort,/epGoMs\('ms2'\)/);
});

test('이야기 본문의 [기사: …] 태그는 {{ms:ID}} 토큰이 되고, 없는 기사는 원문 그대로 남는다',()=>{
 const {run}=fixture();
 const body='[기사: 아렌 브루인스, 홈 개막전 승리]\n[M스포츠: 없는 기사]\n[기사: luna-trade]';
 const out=run(`resolveEpTags(W(),${JSON.stringify(body)})`);
 const lines=out.split('\n');
 assert.equal(lines[0],'{{ms:ms1}}');
 assert.equal(lines[1],'[M스포츠: 없는 기사]');
 assert.equal(lines[2],'{{ms:ms2}}');
 assert.equal(run(`!!epTokenMatch(${JSON.stringify(lines[0])})`),true);
});

test('이야기 카드: M스포츠 기사는 제호·기자·조회·댓글과 기사 보러 가기를 보여 준다',()=>{
 const {run}=fixture();
 const card=run(`epCard(W(),'ms1',false,'ms')`);
 assert.match(card,/M스포츠 · 브루인스 스포츠/);
 assert.match(card,/아렌 브루인스, 홈 개막전 승리/);
 assert.match(card,/정하늘 기자/);
 assert.match(card,/조회 120/);
 assert.match(card,/기사 보러 가기/);
 assert.match(card,/epGoMs\('ms1'\)/);
 assert.doesNotMatch(card,/\[이미지 1:/);
});

test('이야기 카드: 사라진 M스포츠 기사는 삭제 안내 카드가 된다',()=>{
 const {run}=fixture();
 const card=run(`epCard(W(),'gone-ms',false,'ms')`);
 assert.match(card,/ep-card-gone/);
 assert.match(card,/삭제된 M스포츠 기사입니다/);
 assert.doesNotMatch(card,/epGoMs/);
});

test('이야기 삽입 목록에 M스포츠 탭과 기사가 뜨고 토큰으로 들어간다',()=>{
 const {run}=fixture();
 assert.match(run('epPickTabs()'),/M스포츠/);
 const pool=JSON.parse(run(`JSON.stringify(epPickPool(W(),'ms').map(p=>p.id))`));
 assert.deepEqual(pool,['ms2','ms1']);
 assert.match(run(`epPickItem(FP('ms1'))`),/epInsertCard\('ms1','ms'\)/);
 assert.equal(run(`epTokenOf('ms1','ms')`),'{{ms:ms1}}');
});

test('카드에서 기사로 이동하면 M스포츠 탭의 기사 상세가 열리고 뒤로 가면 에타 글로 돌아온다',()=>{
 const {run}=fixture();
 run(`ui.tab='eta';ui.view={t:'eta',id:'eta1'};epGoMs('ms1')`);
 assert.equal(run('ui.tab'),'ms');
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.view)')),{t:'ms',id:'ms1'});
 assert.deepEqual(JSON.parse(run('JSON.stringify(ui.msBack)')),{tab:'eta',view:{t:'eta',id:'eta1'}});
});

test('커뮤니티·X의 기존 `기사 | ID` 파싱은 그대로 동작한다',()=>{
 const {run}=fixture();
 const cm=JSON.parse(run(`JSON.stringify(parse('@: **커뮤니티**\\n\\n**제목**\\n\\n작성자 | **닉**\\n\\n본문\\n기사 | bruins-opening'))`));
 assert.equal(cm.platform,'cm');
 assert.deepEqual(cm.msRefs,['bruins-opening']);
 const x=JSON.parse(run(`JSON.stringify(parse('@: **Twitter | @fan**\\n\\n본문\\n기사 | bruins-opening'))`));
 assert.equal(x.platform,'x');
 assert.deepEqual(x.msRefs,['bruins-opening']);
});
