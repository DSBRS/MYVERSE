const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const BLOCK='@: **커뮤니티**\n\n**첫 글**\n\n작성자 | **아렌팬**\n\n본문입니다.';
function fixture({viewState='real',scrollTo=true}={}){
 const store=new Map(),order=[];
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const win={};
 if(scrollTo)win.scrollTo=arg=>{order.push('scrollTo:'+JSON.stringify(arg))};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:win,localStorage,alert(){},navigator:{},order,document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 // view-state.js는 index.html 뒤에 로드된다: 같은 이름의 전역을 실제 로드 전후로 흉내 낸다.
 if(viewState==='real')vm.runInContext(`const viewState={top(){order.push('top')}};`,context);
 if(viewState==='broken')vm.runInContext(`const viewState={};`,context);
 const run=s=>vm.runInContext(s,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};save=async()=>{};render=()=>{order.push('render')};ui.arm='';ui.msg='';ui.pv={blocks:[${JSON.stringify(BLOCK)}]};`);
 return {run,order,win};
}
test('전체 등록은 render()로 결과를 그린 뒤 맨 위로 올린다',()=>{
 const {run,order}=fixture();
 run('doReg()');
 assert.equal(run('W().posts.length'),1);
 assert.deepEqual(order,['render','top']);
});
test('viewState의 top이 없으면 window.scrollTo로 맨 위',()=>{
 const {run,order}=fixture({viewState:'broken'});
 run('doReg()');
 assert.deepEqual(order,['render','scrollTo:{"top":0,"left":0,"behavior":"instant"}']);
});
test('viewState도 scrollTo도 없어도 등록은 실패하지 않는다',()=>{
 const {run,order}=fixture({viewState:'none',scrollTo:false});
 assert.doesNotThrow(()=>run('doReg()'));
 assert.deepEqual(order,['render']);
 assert.equal(run('W().posts.length'),1);
});
