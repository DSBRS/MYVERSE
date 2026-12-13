const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
// 인스타 게시물: 사진 세 장(캡션 있음·있음·사진 없는 슬롯에 캡션), 한 장(캡션 있음), 한 장(묘사만),
// 빈 슬롯(묘사+캡션), 특수문자 캡션, 사진 없는 글, 그리고 비교용 X 글(캡션 칸이 없어야 한다).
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
 {id:'pn',platform:'ig',author:'a1',body:'사진 없는 글 본문',time:150,comments:[],imgs:[]},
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
// 슬라이드 트랙·캐러셀·게시물 컨테이너 흉내: syncIgSlide/moveIgSlide/igBodySync가 건드리는 부분만 갖춘다.
function mockCarousel(caps,{hasImg=[],index=0,width=300,postId='p3',truncate=false}={}){
 const children=caps.map((cap,k)=>({dataset:{cap},querySelector:sel=>sel==='img'?(hasImg[k]===false?null:{tag:'img'}):null}));
 const dots=caps.map(()=>({current:false,removeAttribute(){this.current=false},setAttribute(k,v){this.current=v==='true'}}));
 const cnt={textContent:''},prevBtn={disabled:false},nextBtn={disabled:false};
 const span={innerHTML:'',className:'pw ig-body'};
 const more={hidden:true};
 const line={hidden:false,dataset:truncate?{truncate:'1'}:{},querySelector:sel=>sel==='.ig-body'?span:sel==='.ig-more'?more:null};
 const post={dataset:{igPost:postId},querySelector:sel=>sel==='.ig-body-line'?line:null};
 let track=null;
 const carousel={dataset:{index:String(index),carousel:JSON.stringify(['w',postId])},querySelector(sel){
  if(sel==='.sl')return track;
  if(sel==='.cnt')return cnt;
  if(sel==='[data-step="-1"]')return prevBtn;
  if(sel==='[data-step="1"]')return nextBtn;
  if(sel==='.ig-dots')return {children:dots};
  return null;
 },closest:sel=>sel==='[data-ig-post]'?post:null};
 track={children,scrollLeft:index*width,closest:sel=>sel==='.igm'?carousel:null,getBoundingClientRect:()=>({width})};
 const button={closest:sel=>sel==='.igm'?carousel:null};
 return {track,carousel,button,post,line,span,more,cnt,dots,prevBtn,nextBtn};
}
const parsed=(run,text)=>JSON.parse(run(`JSON.stringify(parse(${JSON.stringify(text)}))`));
const bodyLine=(run,id)=>run(`igBodyLine(W(),FP('${id}'),acc(W(),'a1'))`);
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
test('캐러셀: 점 아래에는 더 이상 캡션을 그리지 않고 슬라이드만 캡션을 들고 있다',()=>{
 const {run}=fixture();
 const box=run(`igm(W(),FP('p3'))`);
 assert.doesNotMatch(box,/ig-cap|ig-body/,'점 아래 .ig-cap은 사라졌다');
 assert.match(box,/data-cap="두 번째 사진 캡션"/);
 assert.match(box,/data-cap="사진 없이도 뜨는 캡션"/);
 assert.equal((box.match(/오늘도 훈련 파이팅/g)||[]).length,1,'첫 사진 캡션은 data-cap에만 있다');
 assert.match(box,/data-cap="오늘도 훈련 파이팅"/);
 // 한 장짜리도 캡션 줄 없이 사진만 그린다.
 const one=run(`igm(W(),FP('p1'))`);
 assert.doesNotMatch(one,/ig-cap|ig-body/);
 assert.doesNotMatch(one,/한 장짜리 캡션/,'캡션은 본문 자리에서만 뜬다');
});
test('본문 자리: 지금 사진의 캡션이 하트 아래 본문 자리(p.body 자리)에 일반 본문으로 뜬다',()=>{
 const {run}=fixture();
 const line=bodyLine(run,'p3');
 assert.match(line,/<div class="cap ig-body-line"><b>a1<\/b> <span class="pw ig-body">오늘도 훈련 파이팅<\/span><\/div>/);
 assert.doesNotMatch(line,/세 장 게시물/,'캡션이 있으면 원래 본문 대신 캡션이 온다');
 assert.doesNotMatch(line,/실내 훈련장 선수들/,'장면 묘사는 본문 자리에 오지 않는다');
 assert.doesNotMatch(line,/ig-cap/);
 // 사진 없는 슬롯의 캡션도 그 차례면 본문 자리에 뜬다.
 run('igSlides.clear();igSlides.set(JSON.stringify(["w","p3"]),2)');
 const third=bodyLine(run,'p3');
 assert.match(third,/사진 없이도 뜨는 캡션/);
 assert.doesNotMatch(third,/아직 사진 없음 묘사/);
});
test('본문 자리: 캡션이 비어 있으면 원래 게시물 본문이 그대로 남는다',()=>{
 const {run}=fixture();
 const line=bodyLine(run,'p0');
 assert.match(line,/<span class="pw ig-body">캡션 없는 게시물<\/span>/);
 assert.doesNotMatch(line,/묘사만 있는 사진/);
 // 사진이 아예 없는 글도 본문 그대로.
 const plain=bodyLine(run,'pn');
 assert.match(plain,/사진 없는 글 본문/);
 assert.equal(run(`igm(W(),FP('pn'))`),'');
});
test('본문 자리: 캡션도 본문도 비면 본문 줄을 숨긴다',()=>{
 const {run}=fixture();
 run(`FP('p0').body=''`);
 const line=bodyLine(run,'p0');
 assert.match(line,/<div class="cap ig-body-line" hidden>/);
 assert.match(line,/<span class="pw ig-body"><\/span>/);
});
test('피드: 게시물마다 data-ig-post로 묶이고 캡션은 하트·좋아요 줄 아래 본문 자리에 뜬다',()=>{
 const {run}=fixture();
 const feed=run('igView(W())');
 const start=feed.indexOf('data-ig-post="p3"');
 assert.ok(start>=0,'피드에 p3 게시물이 있다');
 const next=feed.indexOf('data-ig-post=',start+10);
 const card=feed.slice(start,next>start?next:undefined);
 const like=[card.indexOf('좋아합니다'),card.indexOf('좋아요')].filter(i=>i>=0);
 assert.ok(like.length,'좋아요 줄이 있다');
 assert.ok(card.indexOf('ig-body-line')>Math.min(...like),'본문 자리는 좋아요 줄 아래');
 assert.ok(card.indexOf('ig-body-line')>card.indexOf('ig-dots'),'점 아래가 아니라 본문 자리');
 assert.match(card,/<b>a1<\/b> <span class="pw ig-body[^"]*">오늘도 훈련 파이팅<\/span>/);
 assert.doesNotMatch(card,/세 장 게시물/,'캡션이 본문을 대신한다');
 assert.doesNotMatch(feed,/ig-cap/);
});
test('상세 화면도 같은 본문 자리에 캡션을 띄운다',()=>{
 const {run}=fixture();
 const view=run(`igPostView(W(),FP('p3'))`);
 assert.match(view,/data-ig-post="p3"/);
 const body=view.slice(view.indexOf('data-ig-post="p3"'));
 assert.match(body,/<b>a1<\/b> <span class="pw ig-body">오늘도 훈련 파이팅<\/span>/);
 assert.doesNotMatch(body,/세 장 게시물/);
 assert.doesNotMatch(view,/ig-cap/);
});
test('캡션은 본문과 같은 방식으로 이스케이프하고 @멘션을 살린다',()=>{
 const {run}=fixture();
 const line=bodyLine(run,'px');
 assert.match(line,/&lt;b&gt;굵게&lt;\/b&gt; &amp; /);
 assert.doesNotMatch(line,/<b>굵게/);
 assert.match(line,/class=mn/); // @a1은 인물 링크
});
test('좌우로 넘기면 점·숫자와 함께 본문 자리도 지금 사진의 캡션으로 바뀐다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['오늘도 훈련 파이팅','두 번째 사진 캡션','사진 없이도 뜨는 캡션'],{hasImg:[true,true,false]});
 ctx.__t=m.track;
 run('syncIgSlide(__t)'); // 첫 호출은 폭만 기억한다
 assert.equal(m.span.innerHTML,'');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.innerHTML,/두 번째 사진 캡션/);
 assert.equal(m.span.className,'pw ig-body');
 m.track.scrollLeft=600;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'3/3');
 assert.equal(m.line.hidden,false,'사진이 없어도 캡션이 있으면 띄운다');
 assert.match(m.span.innerHTML,/사진 없이도 뜨는 캡션/);
 m.track.scrollLeft=0;
 run('syncIgSlide(__t)');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.innerHTML,/오늘도 훈련 파이팅/);
});
test('넘긴 사진에 캡션이 없으면 본문 자리에 게시물 본문이 돌아온다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['첫 캡션','', '셋째 캡션'],{hasImg:[true,true,true]});
 ctx.__t=m.track;
 run('fitIgSlide(__t)');
 run('syncIgSlide(__t)');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.innerHTML,/세 장 게시물/);
 assert.doesNotMatch(m.span.innerHTML,/첫 캡션/);
});
test('캡션도 본문도 없으면 넘겨도 본문 줄은 숨은 채로 둔다',()=>{
 const {run,ctx}=fixture();
 run(`FP('p0').body=''`);
 const m=mockCarousel(['',''],{hasImg:[true,true],postId:'p0'});
 ctx.__t=m.track;
 run('fitIgSlide(__t)');
 run('syncIgSlide(__t)');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.line.hidden,true);
 assert.equal(m.span.innerHTML,'');
});
test('화살표 버튼(moveIgSlide)으로 넘겨도 본문 자리가 그 사진의 것으로 바뀐다',()=>{
 const {run,ctx}=fixture();
 const m=mockCarousel(['첫 캡션','', '셋째 캡션'],{hasImg:[true,true,true]});
 ctx.__b=m.button;ctx.__t=m.track;
 run('fitIgSlide(__t)'); // 폭을 먼저 기억시켜 둔다
 run('moveIgSlide(__b,1)');
 assert.equal(m.track.scrollLeft,300);
 assert.equal(m.cnt.textContent,'2/3');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.innerHTML,/세 장 게시물/,'캡션이 없는 사진은 본문으로 돌아간다');
 run('moveIgSlide(__b,2)');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.innerHTML,/셋째 캡션/);
 run('moveIgSlide(__b,-1,true)'); // 상대 이동으로 한 장 뒤로
 assert.equal(m.cnt.textContent,'2/3');
 assert.match(m.span.innerHTML,/세 장 게시물/);
});
test('피드에서 긴 캡션은 본문처럼 두 줄로 접히고 더 보기로 편다',()=>{
 const {run,ctx}=fixture();
 const long='가'.repeat(120);
 const m=mockCarousel([long,long],{hasImg:[true,true],truncate:true});
 ctx.__t=m.track;
 run('fitIgSlide(__t)');
 run('syncIgSlide(__t)');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.line.hidden,false);
 assert.match(m.span.className,/ c2$/);
 assert.equal(m.more.hidden,false);
 run(`ui.ex='p3'`);
 m.track.scrollLeft=0;
 run('syncIgSlide(__t)');
 m.track.scrollLeft=300;
 run('syncIgSlide(__t)');
 assert.equal(m.more.hidden,true,'펼친 뒤에는 더 보기를 감춘다');
 assert.doesNotMatch(m.span.className,/ c2/);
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
 // 저장한 캡션이 본문 자리에 바로 반영되고 묘사는 본문 자리로 새지 않는다.
 const line=bodyLine(run,'p3');
 assert.match(line,/고친 캡션/);
 assert.doesNotMatch(line,/고친 묘사/);
});
test('캡션을 비우면 본문 자리에 원래 본문이 남고 묘사는 뜨지 않는다',()=>{
 const {run,field}=fixture();
 run(`ui.ed='p1'`);
 run('edHtml(W())');
 const tm=run('msDateField(FP("p1").time)');
 for(const [id,value] of Object.entries({e_a:'a1',e_b:'한 장 게시물',e_l:'0',e_v:'0',e_tm:tm,e_id0:'사진 묘사만',e_ic0:'   '}))field(id,value);
 run('saveEd()');
 assert.equal(run('FP("p1").imgs[0].desc'),'사진 묘사만');
 assert.equal(run('FP("p1").imgs[0].cap'),'');
 const line=bodyLine(run,'p1');
 assert.match(line,/한 장 게시물/);
 assert.doesNotMatch(line,/사진 묘사만/,'사진이 있으면 묘사는 본문 자리에 뜨지 않는다');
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
test('본문 자리 캡션은 본문과 똑같은 글자 스타일을 쓴다(작고 회색인 .ig-cap이 아니다)',()=>{
 assert.doesNotMatch(html,/\.ig-cap\{/,'은은한 회색 캡션 스타일은 없앤다');
 assert.match(html,/\.ig-body-line\[hidden\]\{display:none\}/);
 assert.match(html,/\.ig-more\[hidden\]\{display:none\}/);
 const {run}=fixture();
 run(`FP('p1').imgs[0].cap='첫 줄\\n둘째 줄'`);
 const line=bodyLine(run,'p1');
 assert.match(line,/class="cap ig-body-line"/); // 일반 본문과 같은 .cap 자리
 assert.match(line,/<span class="pw ig-body">/); // .pw가 pre-wrap으로 줄바꿈을 살린다
 assert.match(line,/첫 줄\n둘째 줄/);
 assert.doesNotMatch(line,/ig-cap/);
 assert.doesNotMatch(line,/color:var\(--mut\)/);
});
