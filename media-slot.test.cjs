const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const store=new Map();
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{},localStorage,alert(){},navigator:{},document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({style:{},remove(){}}),body:{append(){}}}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:mkClubs(),liked:{},hashes:[],uploads:[],channels:[],subs:[],episodes:[]}]};save=async()=>{};render=()=>{};ui.arm='';ui.pv=null;ui.msg='';`);
 return {run};
}
const parseOf=(run,text)=>JSON.parse(run(`(()=>{const p=parse(${JSON.stringify(text)});return JSON.stringify({bad:p.bad,platform:p.platform,title:p.title,imgs:p.imgs,body:p.body,tl:p.tl,comments:p.comments})})()`));
const markers=body=>body.match(/\[[^\]]*\]/g)||[];
test('X·인스타·스토리: 영상·동영상·비디오·사진 마커도 같은 이미지 슬롯으로 추출하고 본문에서 제거',()=>{
 const {run}=fixture();
 const body='경기 시작 전\n[영상 1: 불펜 몸 푸는 모습]\n[동영상 2 : 관중석 응원]\n[비디오 3:끝내기 장면]\n[사진 4: 경기 후 인사]\n오늘도 이겼다.';
 for(const head of ['Twitter | ballpark.fan','Instagram | seoa.daily','Instagram Story | seoa.daily']){
  const p=parseOf(run,`@: **${head}**\n\n${body}`);
  assert.equal(p.bad,undefined,head);
  assert.deepEqual(p.imgs.map(x=>[x.n,x.desc]),[[1,'불펜 몸 푸는 모습'],[2,'관중석 응원'],[3,'끝내기 장면'],[4,'경기 후 인사']],head);
  assert.deepEqual(markers(p.body),[],head);
  assert.match(p.body,/^경기 시작 전/);assert.match(p.body,/오늘도 이겼다\.$/);
 }
});
test('커뮤니티: 마커는 본문에 남고 cmb()가 제자리에서 슬롯으로 치환',()=>{
 const {run}=fixture();
 const p=parseOf(run,'@: **KBO 공식 팬 커뮤니티**\n\n**사진 후기**\n작성자 | **아렌팬**\n오늘 경기 사진\n[영상 1: 응원석]\n[사진 2: 마지막 아웃카운트]\n좋았어요.');
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'cm');assert.equal(p.title,'사진 후기');
 assert.deepEqual(p.imgs.map(x=>[x.n,x.desc]),[[1,'응원석'],[2,'마지막 아웃카운트']]);
 assert.deepEqual(markers(p.body),['[영상 1: 응원석]','[사진 2: 마지막 아웃카운트]']);
 run(`globalThis.__p=${JSON.stringify(p)}`);
 const html=run('cmb(globalThis.__p)');
 assert.equal((html.match(/class="slot cmi"/g)||[]).length,2,html);
 assert.match(html,/응원석/);assert.match(html,/마지막 아웃카운트/);
 assert.doesNotMatch(html,/\[영상 1/);assert.doesNotMatch(html,/\[사진 2/);
 // 슬롯은 본문 사이 순서를 지킨다.
 assert.ok(html.indexOf('응원석')<html.indexOf('마지막 아웃카운트'));
});
test('M스포츠: 본문 인라인 마커를 슬롯으로 만들고 msBody()가 그 자리에 표시',()=>{
 const {run}=fixture();
 const p=parseOf(run,'@: **M SPORTS | 브루인스 스포츠 | 정하늘**\n**기사 ID** bruins-media\n**제목** 사진으로 보는 개막전\n**입력** 2026-04-10 18:30\n**수정** 2026-04-10 19:00\n**썸네일** 개막전 전경\n**본문**\n선수단이 들어섰다.\n[동영상 1: 입장 장면]\n[사진 2: 관중석 풍경]\n경기 종료.\n**댓글**\n**아렌팬** 좋았어요!');
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'ms');
 assert.deepEqual(p.imgs.map(x=>[x.n,x.desc]),[[0,'개막전 전경'],[1,'입장 장면'],[2,'관중석 풍경']]);
 run(`globalThis.__p=${JSON.stringify(p)}`);
 const html=run('msBody(globalThis.__p)');
 assert.equal((html.match(/class=ms-figure/g)||[]).length,2,html);
 assert.ok(html.indexOf('입장 장면')<html.indexOf('관중석 풍경'));
 assert.ok(html.indexOf('선수단이 들어섰다')<html.indexOf('입장 장면'));
 assert.ok(html.indexOf('관중석 풍경')<html.indexOf('경기 종료'));
 assert.doesNotMatch(html,/\[동영상 1/);assert.doesNotMatch(html,/\[사진 2/);
});
test('유튜브: 타임라인 안의 마커도 해당 챕터 슬롯으로 붙고 설명에서 빠짐',()=>{
 const {run}=fixture();
 const p=parseOf(run,'@: **YouTube | 브루인스 TV**\n**제목** 개막전 하이라이트\n**영상 길이** 9:58\n**설명**\n개막전 주요 장면.\n[비디오 1: 오프닝 장면]\n**타임라인**\n**00:00 오프닝**\n첫 장면.\n[영상 2: 첫 장면 사진]\n**01:20 결승타**\n[사진 3: 결승타 순간]\n끝까지 집중했습니다.\n**댓글**\n**야구팬** 멋져요');
 assert.equal(p.bad,undefined);
 assert.equal(p.platform,'yt');
 assert.deepEqual(p.imgs.map(x=>x.desc),['','오프닝 장면','첫 장면 사진','결승타 순간']);
 assert.deepEqual(p.tl.map(s=>s.title),['오프닝','결승타']);
 assert.deepEqual(p.tl[0].ix,[2]);assert.deepEqual(p.tl[1].ix,[3]);
 assert.deepEqual(markers(p.body),[]);
 assert.match(p.body,/개막전 주요 장면/);
 assert.match(p.tl[1].desc,/끝까지 집중했습니다/);
});
test('숫자 없는 마커·다른 대괄호는 슬롯이 아니며 기존 [이미지 n]은 그대로 동작',()=>{
 const {run}=fixture();
 const p=parseOf(run,'@: **Twitter | ballpark.fan**\n[공지: 오늘 경기 안내]\n[영상: 설명 없는 마커]\n[이미지 1: 기존 사진]\n[사진 2: 새 사진]\n본문입니다.');
 assert.equal(p.bad,undefined);
 assert.deepEqual(p.imgs.map(x=>[x.n,x.desc]),[[1,'기존 사진'],[2,'새 사진']]);
 assert.deepEqual(markers(p.body),['[공지: 오늘 경기 안내]','[영상: 설명 없는 마커]']);
 assert.match(p.body,/본문입니다\./);
});
test('M스포츠: 서로 다른 이름이라도 같은 번호면 중복으로 거부',()=>{
 const {run}=fixture();
 const p=parseOf(run,'@: **M SPORTS | 브루인스 스포츠 | 정하늘**\n**기사 ID** bruins-dup\n**제목** 중복 번호\n**본문**\n첫 문단\n[영상 1: 하나]\n[사진 1: 둘]\n**댓글**\n**아렌팬** 좋았어요!');
 assert.match(p.bad,/이미지 번호는 중복 없는 양의 정수/);
});
