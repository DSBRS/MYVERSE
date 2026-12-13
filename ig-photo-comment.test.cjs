const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 인스타 게시물: 사진 세 장(캡션 있음·있음·사진 없는 슬롯에 캡션), 한 장(캡션 있음), 한 장(묘사만), 빈 슬롯(묘사+캡션),
// 특수문자 캡션, 그리고 비교용 X 글(캡션 칸이 없어야 한다).
const POSTS=[
 {id:'p3',platform:'ig',author:'a1',body:'세 장 게시물',time:600,comments:[],imgs:[
  {n:1,desc:'실내 훈련장 선수들',cap:'오늘도 훈련 파이팅',img:'i1'},
  {n:2,desc:'불펜에서 공을 던지는 투수',cap:'두 번째 사진 캡션',img:'i2'},
  {n:3,desc:'아직 사진 없음 묘사',cap:'사진 없이도 뜨는 캡션',img:null}
 ]},
 {id:'p1',platform:'ig',author:'a1',body:'한 장 게시물',time:500,comments:[],imgs:[{n:1,desc:'한 장 묘사',cap:'한 장짜리 캡션',img:'i1'}]},
 {id:'p0',platform:'ig',author:'a1',body:'캡션 없는 게시물',time:400,comments:[],imgs:[{n:1,desc:'묘사만 있는 사진',cap:'',img:'i2'}]},
 {id:'pe',platform:'ig',author:'a1',body:'빈 슬롯만 있는 게시물',time:300,comments:[],imgs:[{n:1,desc:'빈 슬롯 묘사',cap:'빈 슬롯 캡션',img:null}]},
 {id:'px',platform:'ig',author:'a1',body:'특수문자',time:200,comments:[],imgs:[{n:1,desc:'묘사 & 장면',cap:'<b>굵게</b> & @a1',img:'i1'}]},
 {id:'xc',platform:'x',author:'a1',body:'엑스 글',time:100,comments:[],imgs:[{n:1,desc:'엑스 사진 묘사',img:'i1'}]}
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
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:${JSON.stringify(POSTS)},accounts:[{id:'a1',nick:'가',emoji:'⚾',followers:10}],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};\nIMG.i1='data:image/png;base64,AAA';IMG.i2='data:image/png;base64,BBB';\nmv={writeState:async()=>{},writeImage:async()=>{}};\nsave=()=>{};render=()=>{};ui.tab='ig';ui.view=null;ui.ed=null;ui.ex=null;ui.sc=0;`);
 const field=(id,value)=>elements[id]={value,setCustomValidity(){},reportValidity(){}};
 return {run,ctx,elements,field};
}
// 슬라이드 트랙·캐러셀 흉내: syncIgSlide/moveIgSlide가 건드리는 부분만 갖춘다(`|` 뒤 캡션은 data-cap에만 실린다).
function mockCarousel(caps,{hasImg=[],index=0,width=300}={}){
 const children=caps.map((cap,k)=>({dataset:{cap},querySelector:sel=>sel==='img'?(hasImg[k]===false?null:{tag:'img'}):null}));
 const dots=caps.map(()=>({current:false,removeAttribute(){this.current=false},setAttribute(k,v){this.current=v==='true'}}));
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
const parsed=(run,text)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(text)}))`));
test('파싱: `[이미지 1: 장면 묘사 | 사진 캡션]`은 desc와 cap으로 나뉜다',()=>{
 const {run}=fixture();
 const p=parsed(run,'@: Instagram | a1\n\n[이미지 1: 실내 훈련장 선수들 | 오늘도 훈련 파이팅 🔥]\n\n본문입니다');
 assert.equal(p.imgs.length,1);
 assert.equal(p.imgs[0].desc,'실내 훈련장 선수들');
 assert.equal(p.imgs[0].cap,'오늘도 훈련 파이팅 🔥');
 assert.equal(p.body,'본문입니다','마커는 본문에서 빠진다');
});
test('파싱: `|`가 없으면 전체가 묘사이고 캡션은 비어 캡션으로 새지 않는다',()=>{
 const {run}=fixture();
 const p=parsed(run,'@: Instagram | a1\n\n[이미지 1: 경기 직후 선수단이 그라운드에서 인사]\n\n본문');
 assert.equal(p.imgs[0].desc,'경기 직후 선수단이 그라운드에서 인사');
 assert.equal(p.imgs[0].cap,'');
});
test('파싱: 앞이 비면 묘사는 비고 뒤만 캡션이 되며, 전각 세로줄과 둘째 `|`도 그대로 쓴다',()=>{
 const {run}=fixture();
 let p=parsed(run,'@: Instagram | a1\n\n[이미지 1: | 사진 캡션만]\n\n본문');
 assert.equal(p.imgs[0].desc,'');
 assert.equal(p.imgs[0].cap,'사진 캡션만');
 p=parsed(run,'@: Instagram | a1\n\n[이미지 1: 묘사 ｜ 캡션]\n\n본문');
 assert.equal(p.imgs[0].desc,'묘사');
 assert.equal(p.imgs[0].cap,'캡션');
 p=parsed(run,'@: Instagram | a1\n\n[이미지 2: 묘사 | 캡션 | 뒤에도 남는다]\n\n본문');
 assert.equal(p.imgs[0].cap,'캡션 | 뒤에도 남는다');
});
test('파싱: 마커가 여러 장이면 장마다 묘사·캡션이 따로 들어간다',()=>{
 const {run}=fixture();
 const p=parsed(run,'@: Instagram | a1\n\n[이미지 1: 첫 장면 | 첫 캡션]\n[이미지 2: 둘째 장면 | 둘째 캡션]\n[사진 3: 셋째 장면]\n\n본문');
 assert.deepEqual(p.imgs.map(s=>[s.n,s.desc,s.cap]),[[1,'첫 장면','첫 캡션'],[2,'둘째 장면','둘째 캡션'],[3,'셋째 장면','']]);
});
test('여러 장 게시물: 슬라이드는 캡션만 들고 있고 첫 사진 아래에 그 캡션이 뜬다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p3'))`);
 assert.match(box,/data-cap="두 번째 사진 캡션"/);
 assert.match(box,/data-cap="사진 없이도 뜨는 캡션"/);
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/오늘도 훈련 파이팅/);
 assert.doesNotMatch(caps[0],/실내 훈련장 선수들/,'장면 묘사는 캡션으로 뜨지 않는다');
 assert.ok(box.indexOf('ig-dots')<box.indexOf('class="ig-cap pw"'),'점 아래에서 캡션이 이어진다');
 assert.equal((box.match(/두 번째 사진 캡션/g)||[]).length,1,'지금 보이지 않는 사진의 캡션은 화면에 쓰지 않는다');
});
test('한 장짜리 게시물도 사진 아래 캡션을 보여 준다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p1'))`);
 assert.match(box,/<div class=igm><div class=sl>/);
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/한 장짜리 캡션/);
 assert.doesNotMatch(box,/한 장 묘사/);
});
test('사진이 아직 없어도 캡션이 있으면 회색 박스 묘사와 함께 아래에 캡션을 띄운다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('pe'))`);
 assert.match(box,/<div class=ph>/);
 assert.match(box,/<div class=ph>[\s\S]*?빈 슬롯 묘사/,'회색 박스는 장면 묘사를 띄운다');
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/빈 슬롯 캡션/);
 // 여러 장 게시물에서 사진 없는 슬롯이 지금 보이는 차례이면 그 캡션이 뜬다.
 run('igSlides.clear();igSlides.set(JSON.stringify(["w","p3"]),2)');
 const third=run(`igm(W(),FP('p3'))`);
 assert.match(third,/<div class=ph>[\s\S]*?아직 사진 없음 묘사/);
 const thirdCaps=capsOf(third);
 assert.equal(thirdCaps.length,1,third);
 assert.match(thirdCaps[0],/사진 없이도 뜨는 캡션/);
});
test('캡션이 없으면 사진이 있어도 캡션 영역을 띄우지 않는다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p0'))`);
 assert.match(box,/<img src="data:image\/png;base64,BBB">/);
 assert.equal(capsOf(box).length,0,box);
 assert.doesNotMatch(box,/ig-cap/);
 run('igSlides.clear()');
 const many=run(`igm(W(),FP('p0'))`);
 assert.doesNotMatch(many,/ig-cap/);
});
test('캡션은 본문과 같은 방식으로 이스케이프하고 @멘션을 살린다',()=>{
 const {run}=fixture();
 const caps=capsOf(run(`igm(W(),FP('px'))`));
 assert.equal(caps.length,1);
 assert.match(caps[0],/&lt;b&gt;굵게&lt;\/b&gt; &amp; /);
 assert.doesNotMatch(caps[0],/<b>굵게/);
 assert.match(caps[0],/class=mn/); // @a1은 인물 링크
});
test('좌우로 넘기면 점·숫자와 함께 아래 캡션도 지금 사진의 것으로 바뀐다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['오늘도 훈련 파이팅','두 번째 사진 캡션','사진 없이도 뜨는 캡션'],{hasImg:[true,true,false]});
 ctx.__t=m.track;
 run('syncIgSlide(__t)'); // 첫 호출은 폭만 기억한다
 assert.equal(m.capBox.innerHTML,'');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/두 번째 사진 캡션/);
 m.track.scrollLeft=600;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'3/3');
 assert.equal(m.capBox.hidden,false,'사진이 없어도 캡션이 있으면 띄운다');
 assert.match(m.capBox.innerHTML,/사진 없이도 뜨는 캡션/);
 m.track.scrollLeft=0;
 run('syncIgSlide(__t)');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/오늘도 훈련 파이팅/);
});
test('화살표 버튼(moveIgSlide)으로 넘겨도 캡션이 그 사진의 것으로 바뀌고 빈 캡션은 숨는다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['첫 캡션','', '셋째 캡션'],{hasImg:[true,true,true]});
 ctx.__b=m.button;ctx.__t=m.track;
 run('fitIgSlide(__t)'); // 폭을 먼저 기억시켜 둔다
 run('moveIgSlide(__b,1)');
 assert.equal(m.track.scrollLeft,300);
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.capBox.hidden,true,'캡션이 없는 사진에서는 숨는다');
 assert.equal(m.capBox.innerHTML,'');
 run('moveIgSlide(__b,2)');
 assert.equal(m.capBox.hidden,false);
 assert.match(m.capBox.innerHTML,/셋째 캡션/);
 run('moveIgSlide(__b,-1,true)'); // 상대 이동으로 한 장 뒤로
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.capBox.hidden,true);
});
test('수정 화면: 인스타는 슬롯마다 묘사 칸과 캡션 칸이 따로 있다',()=>{
 const {run}=fixture();
 run(`ui.ed='p3'`);
 const box=run('edHtml(W())');
 assert.match(box,/<input id=e_id0 value="실내 훈련장 선수들" placeholder="사진 묘사\(선택\)"/);
 assert.match(box,/<input id=e_ic0 value="오늘도 훈련 파이팅" placeholder="사진 캡션\(코멘트, 선택\)"/);
 assert.match(box,/<input id=e_id1 value="불펜에서 공을 던지는 투수"/);
 assert.match(box,/<input id=e_ic1 value="두 번째 사진 캡션"/);
 assert.match(box,/<input id=e_id2 value="아직 사진 없음 묘사"/);
 assert.match(box,/<input id=e_ic2 value="사진 없이도 뜨는 캡션"/);
});
test('수정 화면: 인스타가 아닌 글에는 캡션 칸을 만들지 않는다',()=>{
 const {run}=fixture();
 run(`ui.ed='xc'`);
 const box=run('edHtml(W())');
 assert.match(box,/<input id=e_id0 value="엑스 사진 묘사" placeholder="사진 묘사\(선택\)"/);
 assert.doesNotMatch(box,/e_ic0/);
});
test('저장하면 묘사와 캡션이 각각 앞뒤 공백을 지운 값으로 따로 들어간다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p3'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p3").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'세 장 게시물',e_l:'0',e_v:'0',e_tm:tm,
  e_id0:'  고친 묘사  ',e_ic0:'  고친 캡션  ',e_id1:'',e_ic1:'',e_id2:'새 묘사\n',e_ic2:'새 캡션\n'}))field(id,value);
 run('saveEd()');
 assert.equal(run('FP("p3").imgs[0].desc'),'고친 묘사');
 assert.equal(run('FP("p3").imgs[0].cap'),'고친 캡션');
 assert.equal(run('FP("p3").imgs[1].desc'),'');
 assert.equal(run('FP("p3").imgs[1].cap'),'');
 assert.equal(run('FP("p3").imgs[2].desc'),'새 묘사');
 assert.equal(run('FP("p3").imgs[2].cap'),'새 캡션');
 assert.equal(run('ui.ed'),null);
 // 저장한 캡션이 피드·상세에 바로 반영되고 묘사는 캡션으로 새지 않는다.
 const box=run(`igm(W(),FP('p3'))`);
 const caps=capsOf(box);
 assert.equal(caps.length,1,box);
 assert.match(caps[0],/고친 캡션/);
 assert.doesNotMatch(box,/고친 묘사/);
});
test('캡션을 비우면 피드에서 캡션 영역이 사라지고 묘사는 그대로 남는다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p1'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p1").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'한 장 게시물',e_l:'0',e_v:'0',e_tm:tm,e_id0:'사진 묘사만',e_ic0:'   '}))field(id,value);
 run('saveEd()');
 assert.equal(run('FP("p1").imgs[0].desc'),'사진 묘사만');
 assert.equal(run('FP("p1").imgs[0].cap'),'');
 const box=run(`igm(W(),FP('p1'))`);
 assert.equal(capsOf(box).length,0,box);
 assert.doesNotMatch(box,/사진 묘사만/,'사진이 있으면 묘사는 캡션 자리에 뜨지 않는다');
});
test('사진 추가·교체·삭제 전에 작성 중인 묘사와 캡션도 먼저 저장된다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p1'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p1").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'한 장 게시물',e_l:'0',e_v:'0',e_tm:tm,e_id0:'작성 중인 묘사',e_ic0:'작성 중인 캡션'}))field(id,value);
 run(`addSlot('p1')`);
 assert.equal(run('FP("p1").imgs[0].desc'),'작성 중인 묘사');
 assert.equal(run('FP("p1").imgs[0].cap'),'작성 중인 캡션');
 assert.equal(run('FP("p1").imgs.length'),2);
 assert.equal(run('FP("p1").imgs[1].cap'),'','새 슬롯은 빈 캡션으로 시작한다');
 assert.equal(run('ui.ed'),'p1','슬롯을 더해도 수정 화면은 그대로');
});
test('캡션 스타일은 인스타 캡션처럼 은은하고 줄바꿈을 살린다',()=>{
 assert.match(html,/\.ig-cap\{padding:6px 16px 0;font-size:13px;line-height:1\.45;color:var\(--mut\)\}/);
 assert.match(html,/\.ig-cap\[hidden\]\{display:none\}/);
 const {run}=fixture();
 run(`FP('p1').imgs[0].cap='첫 줄\\n둘째 줄'`);
 const caps=capsOf(run(`igm(W(),FP('p1'))`));
 assert.equal(caps.length,1);
 assert.match(caps[0],/class="ig-cap pw"/); // .pw가 pre-wrap으로 줄바꿈을 살린다
 assert.match(caps[0],/첫 줄\n둘째 줄/);
});
