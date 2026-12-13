const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 인스타 게시물: 사진 세 장(설명 있음·있음·사진 없는 슬롯), 한 장(설명 있음), 한 장(설명 없음).
const POSTS=[
 {id:'p3',platform:'ig',author:'a1',body:'세 장 게시물',time:600,comments:[],imgs:[
  {n:1,desc:'첫 장면',img:'i1'},
  {n:2,desc:'두 번째 장면',img:'i2'},
  {n:3,desc:'아직 사진 없음',img:null}
 ]},
 {id:'p1',platform:'ig',author:'a1',body:'한 장 게시물',time:500,comments:[],imgs:[{n:1,desc:'한 장짜리 코멘트',img:'i1'}]},
 {id:'p0',platform:'ig',author:'a1',body:'설명 없는 게시물',time:400,comments:[],imgs:[{n:1,desc:'',img:'i2'}]},
 {id:'pe',platform:'ig',author:'a1',body:'빈 슬롯만 있는 게시물',time:300,comments:[],imgs:[{n:1,desc:'빈 슬롯 설명',img:null}]},
 {id:'px',platform:'ig',author:'a1',body:'특수문자',time:200,comments:[],imgs:[{n:1,desc:'<b>굵게</b> & @a1',img:'i1'}]}
];
function fixture(){
 const elements={};
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const ctx=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},
  viewState:{clearComposer(){},focusReply(){},back(){},top(){}},
  document:{getElementById:id=>elements[id]||null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,ctx);
 for(const f of ['cm-identity.js','reply-tools.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const run=s=>vm.runInContext(s,ctx);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[{id:'a1',nick:'가',emoji:'⚾',followers:10}],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};
IMG.i1='data:image/png;base64,AAA';IMG.i2='data:image/png;base64,BBB';
mv={writeState:async()=>{},writeImage:async()=>{}};
save=()=>{};render=()=>{};ui.tab='ig';ui.view=null;ui.ed=null;ui.ex=null;ui.sc=0;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,field};
}
// 슬라이드 트랙·캐러셀 흉내: syncIgSlide/moveIgSlide가 건드리는 부분만 갖춘다.
function mockCarousel(descs,{hasImg=[],index=0,width=300}={}){
 const children=descs.map((desc,k)=>({dataset:{cap:desc},querySelector:sel=>sel==='img'?(hasImg[k]===false?null:{tag:'img'}):null}));
 const dots=descs.map(()=>({current:false,removeAttribute(){this.current=false},setAttribute(k,v){this.current=v==='true'}}));
 const capBox={innerHTML:'',hidden:true};
 const cnt={textContent:''},prevBtn={disabled:false},nextBtn={disabled:false};
 let track=null;
 const carousel={dataset:{index:String(index),carousel:'["w","p3"]'},querySelector(sel){
  if(sel==='.sl')return track;
  if(sel==='.cnt')return cnt;
  if(sel==='[data-step="-1"]')return prevBtn;
  if(sel==='[data-step="1"]')return nextBtn;
  if(sel==='.ig-dots')return {children:dots};
  if(sel==='.ig-cap')return capBox;
  return null;
 }};
 track={children,scrollLeft:index*width,closest:sel=>sel==='.igm'?carousel:null,getBoundingClientRect:()=>({width})};
 const button={closest:sel=>sel==='.igm'?carousel:null};
 return {track,carousel,button,capBox,cnt,dots,prevBtn,nextBtn};
}
const capsOf=box=>box.match(/<div class="ig-cap pw">[\s\S]*?<\/div>/g)||[];
test('여러 장 게시물: 첫 사진 아래에 그 사진의 코멘트가 뜨고 다른 사진 코멘트는 슬라이드에 들고 있다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p3'))`);
 assert.match(box,/data-cap="두 번째 장면"/);
 assert.match(box,/data-cap="아직 사진 없음"/);
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/첫 장면/); // 처음 보이는 사진(0번)의 코멘트
 assert.ok(box.indexOf('ig-dots')<box.indexOf('class="ig-cap pw"'),'점 아래에서 코멘트가 이어진다');
 assert.equal((box.match(/두 번째 장면/g)||[]).length,1,'지금 보이지 않는 사진의 코멘트는 화면에 쓰지 않는다');
});
test('한 장짜리 게시물도 사진 아래 코멘트를 보여 준다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p1'))`);
 assert.match(box,/<div class=igm><div class=sl>/);
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/한 장짜리 코멘트/);
 assert.ok(box.trimEnd().endsWith('</div>'));
});
test('사진이 아직 없는 슬롯은 .ph가 이미 설명을 띄우므로 아래에 겹쳐 띄우지 않는다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('pe'))`);
 assert.match(box,/<div class=ph>/);
 assert.match(box,/빈 슬롯 설명/);
 assert.equal(capsOf(box).length,0,box);
 // 여러 장 게시물에서 사진 없는 슬롯이 지금 보이는 차례이면 코멘트 영역은 숨는다.
 run('igSlides.clear();igSlides.set(JSON.stringify(["w","p3"]),2)');
 const third=run(`igm(W(),FP('p3'))`);
 assert.match(third,/<div class=ig-cap hidden><\/div>/);
 assert.equal(capsOf(third).length,0,third);
 assert.match(third,/<div class=ph>[\s\S]*?아직 사진 없음/); // 사진 없는 슬롯은 .ph에서 한 번만 보인다
 assert.equal((third.match(/아직 사진 없음/g)||[]).length,2,'.ph와 data-cap 두 곳뿐(아래 코멘트로 또 쓰지 않는다)');
});
test('사진은 있지만 설명이 비어 있으면 코멘트 영역을 띄우지 않는다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p0'))`);
 assert.match(box,/<img src="data:image\/png;base64,BBB">/);
 assert.equal(capsOf(box).length,0,box);
 assert.doesNotMatch(box,/ig-cap/);
});
test('코멘트는 본문과 같은 방식으로 이스케이프하고 @멘션을 살린다',()=>{
 const {run}=fixture();
 const caps=capsOf(run(`igm(W(),FP('px'))`));
 assert.equal(caps.length,1);
 assert.match(caps[0],/&lt;b&gt;굵게&lt;\/b&gt; &amp; /);
 assert.doesNotMatch(caps[0],/<b>굵게/);
 assert.match(caps[0],/class=mn/); // @a1은 인물 링크
});
test('좌우로 넘기면 점·숫자와 함께 아래 코멘트도 지금 사진의 것으로 바뀐다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['첫 장면','두 번째 장면','아직 사진 없음'],{hasImg:[true,true,false]});
 ctx.__t=m.track;
 run('syncIgSlide(__t)'); // 첫 호출은 폭만 기억한다
 assert.equal(m.capBox.innerHTML,'');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/두 번째 장면/);
 m.track.scrollLeft=600;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'3/3');
 assert.equal(m.capBox.hidden,true,'사진 없는 슬롯에서는 숨는다');
 assert.equal(m.capBox.innerHTML,'');
 m.track.scrollLeft=0;
 run('syncIgSlide(__t)');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/첫 장면/);
});
test('화살표 버튼(moveIgSlide)으로 넘겨도 코멘트가 그 사진의 것으로 바뀐다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['첫 장면','두 번째 장면','아직 사진 없음'],{hasImg:[true,true,false]});
 ctx.__b=m.button;ctx.__t=m.track;
 run('fitIgSlide(__t)'); // 폭을 먼저 기억시켜 둔다
 run('moveIgSlide(__b,1)');
 assert.equal(m.track.scrollLeft,300);
 assert.equal(m.cnt.textContent,'2/3');
 assert.match(m.capBox.innerHTML,/두 번째 장면/);
 run('moveIgSlide(__b,2)'); // 사진 없는 슬롯
 assert.equal(m.capBox.hidden,true);
 run('moveIgSlide(__b,-1,true)'); // 상대 이동으로 한 장 뒤로
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/두 번째 장면/);
});
test('수정 화면: 이미지 슬롯마다 코멘트 입력 칸이 현재 설명과 함께 있다',()=>{
 const {run}=fixture();
 run(`ui.ed='p3'`);
 const box=run('edHtml(W())');
 assert.match(box,/<input id=e_id0 value="첫 장면" placeholder="사진 코멘트\(선택\)"/);
 assert.match(box,/<input id=e_id1 value="두 번째 장면" placeholder="사진 코멘트\(선택\)"/);
 assert.match(box,/<input id=e_id2 value="아직 사진 없음" placeholder="사진 코멘트\(선택\)"/);
});
test('저장하면 슬롯별 코멘트가 앞뒤 공백을 지운 값으로 들어가고, 비우면 빈 설명이 된다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p3'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p3").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'세 장 게시물',e_l:'0',e_v:'0',e_tm:tm,e_id0:'  고친 첫 장면  ',e_id1:'',e_id2:' 새 코멘트\n'}))field(id,value);
 run('saveEd()');
 assert.equal(run('FP("p3").imgs[0].desc'),'고친 첫 장면');
 assert.equal(run('FP("p3").imgs[1].desc'),'');
 assert.equal(run('FP("p3").imgs[2].desc'),'새 코멘트');
 assert.equal(run('ui.ed'),null);
 // 저장한 코멘트가 피드·상세에 바로 반영된다.
 assert.match(run(`igm(W(),FP('p3'))`),/고친 첫 장면/);
});
test('사진 추가·교체·삭제 전에 작성 중인 코멘트도 먼저 저장된다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p1'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p1").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'한 장 게시물',e_l:'0',e_v:'0',e_tm:tm,e_id0:'작성 중인 코멘트'}))field(id,value);
 run(`addSlot('p1')`);
 assert.equal(run('FP("p1").imgs[0].desc'),'작성 중인 코멘트');
 assert.equal(run('FP("p1").imgs.length'),2);
 assert.equal(run('ui.ed'),'p1','슬롯을 더해도 수정 화면은 그대로');
});
test('코멘트 스타일은 인스타 캡션처럼 은은하고 줄바꿈을 살린다',()=>{
 assert.match(html,/\.ig-cap\{padding:6px 16px 0;font-size:13px;line-height:1\.45;color:var\(--mut\)\}/);
 assert.match(html,/\.ig-cap\[hidden\]\{display:none\}/);
 const {run}=fixture();
 run(`FP('p1').imgs[0].desc='첫 줄\\n둘째 줄'`);
 const caps=capsOf(run(`igm(W(),FP('p1'))`));
 assert.equal(caps.length,1);
 assert.match(caps[0],/class="ig-cap pw"/); // .pw가 pre-wrap으로 줄바꿈을 살린다
 assert.match(caps[0],/첫 줄\n둘째 줄/);
});
