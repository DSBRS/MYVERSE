const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(__dirname,'reply-tools.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);run(`S={cur:'w',worlds:[{id:'w',posts:[],accounts:[],liked:{}}]}`);
 return {run,context};
}
for(const header of ['Instagram | alice','Instagram Story | alice','Twitter | alice','KBO 공식 팬 커뮤니티','YouTube | channel','YouTube Community | channel'])test(`${header}: ㄴ·ㄴㄴ·ㄴㄴㄴ를 답글로 인식`,()=>{
 const {run,context}=fixture();context.block=`@: **${header}**\n**제목** 테스트\n본문\n**댓글**\n**root** 원댓글\nㄴ **first** 첫 답글\nㄴㄴ **second** 두 번째 답글\nㄴㄴㄴ **third** 세 번째 답글\n**other** 다른 원댓글`;
 assert.equal(run('parse(block).comments.length'),5);assert.equal(run('parse(block).comments.map(c=>c.a).join(",")'),'root,first,second,third,other');
 assert.equal(run('parse(block).comments.map(c=>c.re).join(",")'),'-1,0,1,2,-1');
 assert.equal(run('parse(block).comments.some(c=>c.t.includes("ㄴㄴ"))'),false);
});
test('기존 잘못 저장된 인스타 대댓글 복구: 원댓글 관계·날짜·메타데이터·이미지 유지',()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',platform:'ig',author:'alice',time:1000,seq:9,likes:50,body:'게시물 본문',imgs:[{n:1,img:'photo'}],comments:[{a:'root',t:'원댓글',re:-1,time:2000},{a:'first',t:'첫 답글\\nㄴㄴ **second** 두 번째 답글\\n두 번째 답글의 다음 줄\\nㄴㄴㄴ **third** 세 번째 답글',re:0,time:3000,likes:4,heart:true},{a:'other',t:'다른 원댓글',re:-1,time:4000},{a:'last',t:'다른 답글',re:2}]}];W().liked={p:true,cp1:true,cp2:true,cp3:true};`);
 const prior=JSON.parse(run('JSON.stringify(W().posts[0])'));const lastTime=run('ct(W().posts[0],3,W())');
 assert.equal(run('replyTools.repairWorld(W(),{commentTime:ct,ensureAccount:ensure,identity:cmIdentity}).posts'),1);
 const p=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.deepEqual(p.comments.map(c=>c.a),['root','first','second','third','other','last']);
 assert.deepEqual(p.comments.map(c=>c.re),[-1,0,1,2,-1,4]);
 assert.equal(p.comments[1].t,'첫 답글');assert.equal(p.comments[2].t,'두 번째 답글\n두 번째 답글의 다음 줄');assert.equal(p.comments[2].time,3000);
 assert.equal(p.comments[1].likes,4);assert.equal(p.comments[1].heart,true);assert.equal(p.comments[4].time,4000);assert.equal(p.comments[5].time,lastTime);
 for(const key of ['id','platform','author','time','seq','likes','body','imgs'])assert.deepEqual(p[key],prior[key],key);
 assert.equal(run('W().liked.p&&W().liked.cp1&&W().liked.cp4&&W().liked.cp5'),true);assert.equal(run('W().liked.cp2'),undefined);
 assert.match(run('icm(W().posts[0],W())'),/두 번째 답글/);
 const after=run('JSON.stringify(W())');assert.equal(run('replyTools.repairWorld(W(),{commentTime:ct,ensureAccount:ensure,identity:cmIdentity}).posts'),0);assert.equal(run('JSON.stringify(W())'),after);
});
test('일반 문장의 ㄴㄴ와 다른 플랫폼 데이터는 기존 그대로 유지',()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',platform:'ig',comments:[{a:'root',t:'ㄴㄴ 그건 아니에요\\n문장 속 ㄴㄴ **이름** 인용',re:-1}]},{id:'q',platform:'cm',comments:[{a:'root',t:'댓글\\n문장 속 ㄴㄴ **friend** 본문',re:-1}]}]`);
 const before=run('JSON.stringify(W())');assert.equal(run('replyTools.repairWorld(W(),{commentTime:ct,ensureAccount:ensure,identity:cmIdentity}).posts'),0);assert.equal(run('JSON.stringify(W())'),before);
});
test('M SPORTS 기존 다단계 부모 관계는 유지',()=>{
 const {run}=fixture();assert.equal(run('parse(splitBlocks(MS_SAMPLE)[0]).comments.map(c=>c.re).join(",")'),'-1,0,1');
});

test('공백이 있는 ㄴ 표기와 잘못된 깊이 처리',()=>{
 const {run,context}=fixture();context.block='@: **Instagram | alice**\n본문\n**댓글**\n**root** 원글\nㄴ **one** 하나\nㄴ ㄴ **two** 둘\nㄴ ㄴ ㄴ **three** 셋';
 assert.equal(run('parse(block).comments.map(c=>c.re).join(",")'),'-1,0,1,2');
 context.block='@: **Twitter | alice**\n본문\n**댓글**\n**root** 원글\nㄴㄴ **missing** 부모 없음';assert.ok(run('parse(block).bad'));
});
test('스크린샷 형태 커뮤니티 복구: 모든 깊이의 인물·IP와 작성자 표시',()=>{
 const {run}=fixture();run(`W().clubs=[];W().posts=[{id:'p',platform:'cm',author:'오션팬',cmPerson:'text:ocean-fan-1',comments:[{a:'오션팬',cmPerson:'text:ocean-fan-1',t:'나는 23살 때 뭐 했지',re:-1,time:1},{a:'타이탄팬',t:'야구 보면서 화냈습니다\\nㄴㄴ **오션팬** [인물: ocean-fan-1] [IP: 211.36] 어떻게 아셨죠\\nㄴㄴㄴ **다른팬** [인물: other] [IP: 106.101] 다음 답글',re:0,time:2}]}];W().cmPeople={'@text:ocean-fan-1':{id:'text:ocean-fan-1',nick:'오션팬',ip:'211.36'}};`);
 assert.equal(run('replyTools.repairWorld(W(),{identity:cmIdentity}).added'),2);
 assert.equal(run('W().posts[0].comments.map(c=>c.re).join(",")'),'-1,0,1,2');
 assert.equal(run('cmIdentity.ip(W(),W().posts[0].comments[2])'),'211.36');
 assert.match(run('cmc(W().posts[0],W())'),/cm-op>작성자/);
 assert.doesNotMatch(run('cmc(W().posts[0],W())'),/\[인물:|\[IP:|ㄴㄴ/);
 assert.equal(run('W().posts[0].comments[3].t'),'다음 답글');
});
test('다단계 댓글 삭제는 모든 자손만 제거하고 다른 댓글의 좋아요·관계를 유지',()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',comments:[{re:-1},{re:0},{re:1},{re:2},{re:-1},{re:4}]}];W().liked={cp4:true,cp5:true};replyTools.remove(W().posts[0],1,W())`);
 assert.equal(run('W().posts[0].comments.map(c=>c.re).join(",")'),'-1,-1,1');assert.equal(run('W().liked.cp1&&W().liked.cp2'),true);
});
for(const platform of ['ig','igs','x','cm','yt','ytc'])test(`${platform}: 이미 합쳐진 대댓글 복구 후 두 번째 실행은 변경 없음`,()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',platform:'${platform}',time:1,comments:[{a:'root',t:'\\n원댓글\\n',re:-1},{a:'one',t:'첫 답글\\nㄴㄴ **two** 두 번째\\nㄴㄴㄴ **three** 세 번째',re:0}]}]`);
 assert.equal(run('replyTools.repairWorld(W(),{identity:cmIdentity}).added'),2);
 assert.equal(run('W().posts[0].comments.map(c=>c.re).join(",")'),'-1,0,1,2');
 assert.equal(run('W().posts[0].comments[0].t'),'\n원댓글\n');
 const prior=run('JSON.stringify(W())');assert.equal(run('replyTools.repairWorld(W(),{identity:cmIdentity}).posts'),0);assert.equal(run('JSON.stringify(W())'),prior);
});
