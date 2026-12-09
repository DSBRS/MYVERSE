// Returns a repaired copy only after its full pre-repair snapshot is durably verified.
export async function recoverReplies(state,images,{repair,save,read,key}){
  if(!state)return {state,repaired:false};
  const proposed=structuredClone(state),reports=proposed.worlds.map(repair);
  if(!reports.some(r=>r.posts))return {state,repaired:false};
  if(reports.some(r=>r.issues.length))throw Error('답글의 상위 댓글을 확인할 수 없어 원본을 유지했습니다.');
  const snapshot={v:2,S:structuredClone(state),imgs:structuredClone(images)};
  await save(key,snapshot);
  const verified=await read(key);
  if(JSON.stringify(verified)!==JSON.stringify(snapshot))throw Error('복구 전 전체 백업 검증에 실패했습니다. 원본을 유지합니다.');
  return {state:proposed,repaired:true,reports};
}
