const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');

const load=()=>import('file://'+path.join(__dirname,'codec.mjs'));

const world=(extra={})=>({id:'w1',name:'세계관',clubs:[],accounts:[],posts:[],uploads:[],hashes:[],liked:{},channels:[],subs:[],pv:{},...extra});
const episode=(id,no,title,body)=>({id,no,title,date:'2027년 11월 20일',place:'서울',body,createdAt:1,updatedAt:2});

test('이야기는 동기화 문서로 나뉘었다가 그대로 복원되고 원문이 유지된다',async()=>{
 const {encode,decode,fragments,join,stable}=await load();
 const body='EP.01 | 처음\n2027년 11월 20일 · 서울\n\n@: 나레이션\n{{cm:post1}}\n@차도윤: 대사';
 const state={cur:'w1',worlds:[world({episodes:[episode('e1','01','처음','@: 본문'),episode('e2','02','둘',body)]})]};
 const docs=encode(state,new Map());
 assert.ok([...docs.keys()].some(k=>k.includes('episodes')));
 const decoded=decode(join(fragments(docs)));
 assert.deepEqual(decoded.state,state);
 assert.equal(decoded.state.worlds[0].episodes[1].body,body);
});
test('이야기가 없던 기존 세계관도 그대로 왕복하고 빈 배열이 생기지 않는다',async()=>{
 const {encode,decode,fragments,join}=await load();
 const state={cur:'w1',worlds:[world({posts:[{id:'p1',platform:'cm',comments:[]}]})]};
 const decoded=decode(join(fragments(encode(state,new Map()))));
 assert.deepEqual(decoded.state,state);
 assert.equal('episodes' in decoded.state.worlds[0],false);
});
test('다른 기기에서 서로 다른 이야기를 고치면 둘 다 남는다',async()=>{
 const {encode,decode,mergeDocs,stable}=await load();
 const base=encode({cur:'w1',worlds:[world({episodes:[episode('e1','01','하나','@: 원본'),episode('e2','02','둘','@: 원본')]})]},new Map());
 const local=new Map(base),remote=new Map(base);
 const localState=decode(local).state,remoteState=decode(remote).state;
 localState.worlds[0].episodes[0].body='@: 이 기기 수정';
 remoteState.worlds[0].episodes[1].body='@: 서버 수정';
 const localDocs=encode(localState,new Map()),remoteDocs=encode(remoteState,new Map());
 const merged=mergeDocs(base,localDocs,remoteDocs,{});
 assert.equal(merged.conflicts.length,0,JSON.stringify(merged.conflicts));
 const result=decode(merged.docs).state.worlds[0].episodes;
 assert.equal(result[0].body,'@: 이 기기 수정');
 assert.equal(result[1].body,'@: 서버 수정');
});
test('같은 이야기를 양쪽에서 고치면 충돌로 알리고 선택을 받는다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world({episodes:[episode('e1','01','하나','@: 원본')]})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].episodes[0].body='@: 이 기기';
 remote.worlds[0].episodes[0].body='@: 서버';
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.equal(merged.conflicts.length,1);
 assert.equal(merged.conflicts[0].local,'@: 이 기기');
 assert.equal(merged.conflicts[0].remote,'@: 서버');
 const resolved=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{[merged.conflicts[0].id]:'remote'});
 assert.equal(decode(resolved.docs).state.worlds[0].episodes[0].body,'@: 서버');
});
