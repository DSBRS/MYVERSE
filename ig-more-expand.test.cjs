const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 인스타 피드의 '더 보기'는 피드 전체 render()를 부르지 않고 그 게시물의 본문 줄만 펼친다.
// 예전에는 #app.innerHTML을 통째로 갈아끼워 iOS Safari에서 메모리 크래시가 났다.
const LONG='가'.repeat(120);
const POSTS=[
 {id:'p3',platform:'ig',author:'a1',body:LONG,time:600,comments:[],imgs:[]},
 {id:'p1',platform:'ig',author:'a1',body:'짧은 본문',time:500,comments:[],imgs:[]}
];
function fixture(){
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{clearComposer(){},focusReply(){},back(){},top(){}},
  document:{getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,ctx);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const run=s=>vm.runInContext(s,ctx);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[{id:'a1',nick:'가',emoji:'⚾',followers:10}],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};
 save=()=>{};__r=0;render=()=>{__r++};ui.tab='ig';ui.view=null;ui.ed=null;ui.ex=null;ui.sc=0;`);
 return {run,ctx};
}
// '.ig-body-line' 안의 '.ig-body'(c2로 접힌 상태)와 '.ig-more'(보이는 상태)를 흉내 낸다.
function mockLine({className='pw ig-body c2',moreHidden=false}={}){
 const span={className};
 const more={hidden:moreHidden};
 const line={querySelector:sel=>sel==='.ig-body'?span:sel==='.ig-more'?more:null};
 const el={closest:sel=>sel==='.ig-body-line'?line:null};
 return {el,line,span,more};
}
const renders=run=>run('__r');
test('피드 본문 줄의 더 보기는 igExpand(this, id)를 부른다(전체 render() 없이)',()=>{
 const {run}=fixture();
 const line=run(`igBodyLine(W(),FP('p3'),acc(W(),'a1'),{truncate:true})`);
 assert.match(line,/class="pw ig-body c2"/,'긴 본문은 접힌 채로 그려진다');
 assert.match(line,/<span class="mut ig-more" onclick="igExpand\(this,'p3'\)"> 더 보기<\/span>/);
 assert.doesNotMatch(line,/render\(\)/,'더 보기에 전체 render()가 남아 있지 않다');
 // 피드 화면에 실제로 그려질 때도 같은 연결이 쓰인다.
 const feed=run('igView(W())');
 assert.match(feed,/igExpand\(this,'p3'\)/);
 assert.doesNotMatch(html,/ui\.ex='\$\{eventString\(p\.id\)\}';render\(\)'/,'옛 onclick 문자열은 사라졌다');
});
test('더 보기를 누르면 c2만 지우고 .ig-more를 숨기며 ui.ex를 세운다(render 없음)',()=>{
 const {run}=fixture();
 run('__m=(function(){const span={className:"pw ig-body c2"};const more={hidden:false};'
  +'const line={querySelector:s=>s===".ig-body"?span:s===".ig-more"?more:null};'
  +'return {span,more,el:{closest:s=>s===".ig-body-line"?line:null}}})()');
 run(`igExpand(__m.el,'p3')`);
 assert.equal(run('__m.span.className'),'pw ig-body','c2만 떨어지고 나머지 클래스는 그대로');
 assert.equal(run('__m.more.hidden'),true);
 assert.equal(run('ui.ex'),'p3');
 assert.equal(renders(run),0,'더 보기는 피드 전체를 다시 그리지 않는다');
 // 이미 펼친 줄을 다시 눌러도 클래스가 망가지지 않고 render도 돌지 않는다.
 run(`igExpand(__m.el,'p3')`);
 assert.equal(run('__m.span.className'),'pw ig-body');
 assert.equal(run('ui.ex'),'p3');
 assert.equal(renders(run),0);
});
test('다른 클래스가 섞인 .ig-body에서도 c2만 정확히 지운다',()=>{
 const {ctx}=fixture();
 const m=mockLine({className:'pw  ig-body c2  c2x'});
 ctx.__m=m;
 vm.runInContext(`igExpand(__m.el,'p3')`,ctx);
 assert.equal(m.span.className,'pw ig-body c2x','c2x 같은 다른 클래스는 지우지 않는다');
 assert.equal(m.more.hidden,true);
 assert.equal(vm.runInContext('ui.ex',ctx),'p3');
});
test('펼친 뒤 다른 이유로 render()가 돌아도 ui.ex 덕분에 펼친 상태로 그려진다',()=>{
 const {ctx}=fixture();
 ctx.__m=mockLine();
 vm.runInContext(`igExpand(__m.el,'p3')`,ctx);
 const folded=vm.runInContext(`igBodyLine(W(),FP('p3'),acc(W(),'a1'),{truncate:true,expanded:ui.ex=='p3'})`,ctx);
 assert.match(folded,/<span class="pw ig-body">/,'펼친 뒤에는 c2가 붙지 않는다');
 assert.doesNotMatch(folded,/class="pw ig-body c2"/);
 assert.match(folded,/<span class="mut ig-more" onclick="igExpand\(this,'p3'\)" hidden> 더 보기<\/span>/,'더 보기는 숨은 채로 남는다');
 // 다른 게시물은 여전히 접힌 채로 그려진다.
 const other=vm.runInContext(`igBodyLine(W(),FP('p1'),acc(W(),'a1'),{truncate:true,expanded:ui.ex=='p1'})`,ctx);
 assert.doesNotMatch(other,/ ig-body c2/,'짧은 본문은 원래 접히지 않는다');
 const long=vm.runInContext(`igBodyLine(W(),{id:'p9',author:'a1',body:'나'.repeat(120),imgs:[]},acc(W(),'a1'),{truncate:true,expanded:ui.ex=='p9'})`,ctx);
 assert.match(long,/class="pw ig-body c2"/,'펼치지 않은 다른 게시물은 그대로 접힌다');
});
test('본문 줄을 못 찾으면(마크업이 바뀐 경우) 예전처럼 render()로 되돌아간다',()=>{
 const {ctx}=fixture();
 ctx.__m={closest:()=>null};
 vm.runInContext(`igExpand(__m,'p3')`,ctx);
 assert.equal(vm.runInContext('__r',ctx),1,'줄을 못 찾았을 때만 전체 render()');
 assert.equal(vm.runInContext('ui.ex',ctx),'p3','펼침 상태는 그래도 기억한다');
 ctx.__m=null;
 vm.runInContext(`igExpand(__m,'p3')`,ctx);
 assert.equal(vm.runInContext('__r',ctx),2,'el이 없어도 터지지 않고 render()로 폴백');
});
