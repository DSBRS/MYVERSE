const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function fixture(){
 const context=vm.createContext({console,structuredClone,ResizeObserver:class{},window:{}});
 vm.runInContext(code,context);vm.runInContext(fs.readFileSync(path.join(__dirname,'cm-identity.js'),'utf8'),context);
 const run=src=>vm.runInContext(src,context);run(`S={cur:'w',worlds:[{id:'w',posts:[],accounts:[],liked:{}}]}`);
 return {run,context};
}
for(const header of ['Instagram | alice','Instagram Story | alice','Twitter | alice','KBO 공식 팬 커뮤니티','YouTube | channel','YouTube Community | channel'])test(`${header}: ㄴ·ㄴㄴ·ㄴㄴㄴ를 답글로 인식`,()=>{
 const {run,context}=fixture();context.block=`@: **${header}**\n**제목** 테스트\n본문\n**댓글**\n**root** 원댓글\nㄴ **first** 첫 답글\nㄴㄴ **second** 두 번째 답글\nㄴㄴㄴ **third** 세 번째 답글\n**other** 다른 원댓글`;
 assert.equal(run('parse(block).comments.length'),5);assert.equal(run('parse(block).comments.map(c=>c.a).join(",")'),'root,first,second,third,other');
 assert.equal(run('parse(block).comments.map(c=>c.re).join(",")'),'-1,0,0,0,-1');
 assert.equal(run('parse(block).comments.some(c=>c.t.includes("ㄴㄴ"))'),false);
});
test('기존 잘못 저장된 인스타 대댓글 복구: 원댓글 관계·날짜·메타데이터·이미지 유지',()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',platform:'ig',author:'alice',time:1000,seq:9,likes:50,body:'게시물 본문',imgs:[{n:1,img:'photo'}],comments:[{a:'root',t:'원댓글',re:-1,time:2000},{a:'first',t:'첫 답글\\nㄴㄴ **second** 두 번째 답글\\n두 번째 답글의 다음 줄\\nㄴㄴㄴ **third** 세 번째 답글',re:0,time:3000,likes:4,heart:true},{a:'other',t:'다른 원댓글',re:-1,time:4000},{a:'last',t:'다른 답글',re:2}]}];W().liked={p:true,cp1:true,cp2:true,cp3:true};`);
 const prior=JSON.parse(run('JSON.stringify(W().posts[0])'));const lastTime=run('ct(W().posts[0],3,W())');
 assert.equal(run('repairIgReplyMarkers(W())'),true);
 const p=JSON.parse(run('JSON.stringify(W().posts[0])'));
 assert.deepEqual(p.comments.map(c=>c.a),['root','first','second','third','other','last']);
 assert.deepEqual(p.comments.map(c=>c.re),[-1,0,0,0,-1,4]);
 assert.equal(p.comments[1].t,'첫 답글');assert.equal(p.comments[2].t,'두 번째 답글\n두 번째 답글의 다음 줄');assert.equal(p.comments[2].time,3000);
 assert.equal(p.comments[1].likes,4);assert.equal(p.comments[1].heart,true);assert.equal(p.comments[4].time,4000);assert.equal(p.comments[5].time,lastTime);
 for(const key of ['id','platform','author','time','seq','likes','body','imgs'])assert.deepEqual(p[key],prior[key],key);
 assert.equal(run('W().liked.p&&W().liked.cp1&&W().liked.cp4&&W().liked.cp5'),true);assert.equal(run('W().liked.cp2'),undefined);
 assert.match(run('icm(W().posts[0],W())'),/두 번째 답글/);
 const after=run('JSON.stringify(W())');assert.equal(run('repairIgReplyMarkers(W())'),false);assert.equal(run('JSON.stringify(W())'),after);
});
test('일반 문장의 ㄴㄴ와 다른 플랫폼 데이터는 기존 그대로 유지',()=>{
 const {run}=fixture();run(`W().posts=[{id:'p',platform:'ig',comments:[{a:'root',t:'ㄴㄴ 그건 아니에요\\n문장 속 ㄴㄴ **이름** 인용',re:-1}]},{id:'q',platform:'cm',comments:[{a:'root',t:'댓글\\nㄴㄴ **friend** 본문',re:-1}]}]`);
 const before=run('JSON.stringify(W())');assert.equal(run('repairIgReplyMarkers(W())'),false);assert.equal(run('JSON.stringify(W())'),before);
});
test('M SPORTS 기존 다단계 부모 관계는 유지',()=>{
 const {run}=fixture();assert.equal(run('parse(splitBlocks(MS_SAMPLE)[0]).comments.map(c=>c.re).join(",")'),'-1,0,1');
});
