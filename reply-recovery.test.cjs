const {test}=require('node:test');const assert=require('node:assert/strict');
const state={worlds:[{posts:[{comments:[{t:'원본'}]}]}]},images={photo:'data:image/png;base64,abc'};
const repair=w=>{w.posts[0].comments.push({t:'복구'});return {posts:1,issues:[]}};
test('전체 원본과 이미지를 저장·검증한 다음 복구 사본만 반환',async()=>{
 const {recoverReplies}=await import('./reply-recovery.mjs');let stored;
 const result=await recoverReplies(state,images,{repair,key:'backup',save:async(k,s)=>stored=structuredClone(s),read:async()=>stored});
 assert.deepEqual(stored,{v:2,S:state,imgs:images});assert.equal(state.worlds[0].posts[0].comments.length,1);assert.equal(result.state.worlds[0].posts[0].comments.length,2);
});
for(const mode of ['write','verify'])test(`백업 ${mode} 실패 시 원본 수정 없이 복구 중단`,async()=>{
 const {recoverReplies}=await import('./reply-recovery.mjs');const before=JSON.stringify(state);
 await assert.rejects(recoverReplies(state,images,{repair,key:'backup',save:async()=>{if(mode==='write')throw Error('용량 부족')},read:async()=>({})}));assert.equal(JSON.stringify(state),before);
});
test('복구할 데이터가 없으면 백업이나 저장을 실행하지 않음',async()=>{
 const {recoverReplies}=await import('./reply-recovery.mjs');const result=await recoverReplies(state,images,{repair:()=>({posts:0,issues:[]}),save:()=>{throw Error('unexpected')}});assert.equal(result.repaired,false);assert.equal(result.state,state);
});
