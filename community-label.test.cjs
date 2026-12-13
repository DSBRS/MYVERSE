const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const elements={};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},viewState:{clearComposer(){},focusReply(){},back(){}},alert(){},document:{getElementById:id=>elements[id]||null}});
 vm.runInContext(app,ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),ctx);
 const run=c=>vm.runInContext(c,ctx);
 run(`const w=mkWorld('test');w.id='world-a';S={cur:w.id,worlds:[w]};w.accounts=[{id:'alice',nick:'하늘'}];save=()=>{};render=()=>{};`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,field};
}
const post=`@: **커뮤니티**\n\n**일반 세계관 글**\n\n작성자 | **하늘**\n\n오늘 있었던 일.`;
test('새 기본 헤더 @: **커뮤니티** 와 예전 헤더가 모두 같은 커뮤니티 글로 읽힘',()=>{
 const {run}=fixture();
 for(const head of ['**커뮤니티**','커뮤니티','**KBO 공식 팬 커뮤니티**','**야구 커뮤니티**','**전체 구단 게시판**']){
  const p=JSON.parse(run(`JSON.stringify(parse("@: ${head}\\n\\n**새 소식**\\n\\n작성자 | **하늘**\\n\\n본문입니다."))`));
  assert.equal(p.bad,undefined,head);
  assert.equal(p.platform,'cm',head);
  assert.equal(p.title,'새 소식',head);
  assert.equal(p.author,'하늘',head);
  assert.equal(p.body,'본문입니다.',head);
 }
});
test('커뮤니티 탭 제목은 커뮤니티, 구단이 없으면 구단 칩 줄을 띄우지 않음',()=>{
 const f=fixture();
 f.run(`reg(W(),[${JSON.stringify(post)}],postNow(W()),'test')`);
 const withClubs=f.run('cmView(W())');
 assert.match(withClubs,/<span class=g>커뮤니티<\/span>/);
 assert.match(withClubs,/class=chips/);
 assert.doesNotMatch(withClubs,/KBO|야구 커뮤니티/);
 f.run('W().clubs=[]');
 const solo=f.run('cmView(W())');
 assert.match(solo,/<span class=g>커뮤니티<\/span>/);
 assert.doesNotMatch(solo,/class=chips/);
});
test('글 상세 상단은 소속 구단이 있으면 그 이름, 없으면 커뮤니티',()=>{
 const f=fixture();
 f.run(`reg(W(),[${JSON.stringify(post)}],postNow(W()),'test')`);
 f.run('ui.view={id:W().posts[0].id}');
 f.run(`W().posts[0].club=''`);
 assert.match(f.run('cmView(W())'),/<span class=g>커뮤니티<\/span>/);
 f.run(`W().posts[0].club='오션 샤크스'`);
 assert.match(f.run('cmView(W())'),/<span class=g>오션 샤크스<\/span>/);
});
test('이야기 카드·삽입 피커의 기본 부제는 커뮤니티이고 소속이 있으면 함께 표시',()=>{
 const f=fixture();
 f.run(`reg(W(),[${JSON.stringify(post)}],postNow(W()),'test')`);
 f.run(`W().posts[0].club=''`);
 assert.match(f.run('epCard(W(),W().posts[0].id,false)'),/ep-card-kicker>커뮤니티</);
 assert.doesNotMatch(f.run('epCard(W(),W().posts[0].id,false)'),/KBO/);
 assert.match(f.run('epPickItem(W().posts[0])'),/커뮤니티 · 하늘/);
 f.run(`W().posts[0].club='오션 샤크스'`);
 assert.match(f.run('epCard(W(),W().posts[0].id,false)'),/커뮤니티 · 오션 샤크스/);
 assert.match(f.run('epPickItem(W().posts[0])'),/오션 샤크스 · 하늘/);
});
test('새 게시물 작성은 @: **커뮤니티** 헤더로 저장하고 예전 글은 그대로 둠',()=>{
 const f=fixture();
 f.run(`reg(W(),['@: **KBO 공식 팬 커뮤니티**\\n\\n**예전 글**\\n\\n작성자 | **하늘**\\n\\n본문'],postNow(W())-36e5,'old')`);
 const before=f.run('JSON.stringify(W().posts[0])');
 for(const [id,value] of Object.entries({n_pl:'cm',n_nick:'하늘',n_title:'새 글',n_body:'본문',n_club:'',n_tm:'2023-05-15T14:30'}))f.field(id,value);
 f.run('ui.np={};npSave()');
 assert.equal(f.run('W().posts.length'),2);
 assert.equal(f.run('W().posts[1].platform'),'cm');
 assert.equal(f.run('W().posts[1].title'),'새 글');
 assert.match(f.run('W().uploads[0].code'),/^@: \*\*커뮤니티\*\*/);
 assert.equal(f.run('JSON.stringify(W().posts[0])'),before);
});
