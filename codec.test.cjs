const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');

const load=()=>import('file://'+path.join(__dirname,'codec.mjs'));

const world=(extra={})=>({id:'w1',name:'세계관',clubs:[],accounts:[],posts:[],uploads:[],hashes:[],liked:{},channels:[],subs:[],pv:{},...extra});
const upload=(id,extra={})=>({id,date:'2026-12-14',time:'18:20',ids:['p1'],...extra});
// A registration log entry written before entries carried an id.
const legacyUpload={date:'2026-12-13',ids:['p9'],code:'[커뮤니티: 옛 기록]'};
const stateOf=(doc)=>doc; // decode() returns {state,images}
const decoded=codec=>codec.decode;

test('두 기기가 서로 다른 세계관을 보고 있어도 cur는 충돌 없이 한쪽을 따라간다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const three={cur:'w1',worlds:[world(),world({id:'w2',name:'둘'}),world({id:'w3',name:'셋'})]};
 const base=encode(three,new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.cur='w2';remote.cur='w3';
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.deepEqual(merged.conflicts.map(c=>c.path),[]);
 assert.equal(decode(merged.docs).state.cur,'w2');
});
test('cur는 선택 항목이 없어진 세계관을 가리키면 첫 세계관으로 정리되고 충돌하지 않는다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world(),world({id:'w2',name:'둘'})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.cur='w2';remote.cur='w1';
 // The other device deleted the world this device is looking at.
 remote.worlds=remote.worlds.filter(w=>w.id!=='w2');
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.deepEqual(merged.conflicts.map(c=>c.path),[]);
 const result=decode(merged.docs).state;
 assert.deepEqual(result.worlds.map(w=>w.id),['w1']);
 assert.equal(result.cur,'w1');
});
test('id가 빠진 예전 기록이 섞인 uploads도 양쪽에서 올린 기록이 충돌 없이 합쳐지고 중복이 없다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world({uploads:[legacyUpload,upload('u1'),upload('u2')]})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].uploads.unshift(upload('u3'));
 remote.worlds[0].uploads.unshift(upload('u4'));
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.deepEqual(merged.conflicts.map(c=>c.path),[]);
 const uploads=decode(merged.docs).state.worlds[0].uploads;
 assert.deepEqual(uploads.map(u=>u.id||'(옛 기록)'),['u3','u4','(옛 기록)','u1','u2']);
 assert.equal(uploads[2].code,'[커뮤니티: 옛 기록]');
});
test('id가 빠진 예전 기록만 있는 uploads에서 한쪽이 지운 기록은 살아나지 않는다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world({uploads:[legacyUpload,upload('u1')]})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].uploads=local.worlds[0].uploads.filter(u=>u!==undefined&&u.date!=='2026-12-13');
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.deepEqual(merged.conflicts.map(c=>c.path),[]);
 assert.deepEqual(decode(merged.docs).state.worlds[0].uploads.map(u=>u.id||'(옛 기록)'),['u1']);
});
test('id가 모두 있는 uploads도 기기마다 올린 기록이 충돌 없이 위쪽에 모인다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world({uploads:[upload('u1'),upload('u2')]})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].uploads.unshift(upload('u3'));
 remote.worlds[0].uploads.unshift(upload('u4'));
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.deepEqual(merged.conflicts.map(c=>c.path),[]);
 assert.deepEqual(decode(merged.docs).state.worlds[0].uploads.map(u=>u.id),['u3','u4','u1','u2']);
});
test('합쳐진 기록으로 다시 동기화해도 uploads가 늘거나 순서가 흘들리지 않는다',async()=>{
 const {encode,decode,mergeDocs,fragments,join}=await load();
 const base=encode({cur:'w1',worlds:[world({uploads:[legacyUpload,upload('u1')]})]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].uploads.unshift(upload('u3'));
 remote.worlds[0].uploads.unshift(upload('u4'));
 const first=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 const merged=decode(join(fragments(first.docs))).state;
 const second=mergeDocs(join(fragments(first.docs)),encode(structuredClone(merged),new Map()),encode(structuredClone(merged),new Map()),{});
 assert.deepEqual(second.conflicts.map(c=>c.path),[]);
 assert.deepEqual(decode(join(fragments(second.docs))).state.worlds[0].uploads.map(u=>u.id||'(옛 기록)'),['u3','u4','(옛 기록)','u1']);
});

test('다른 항목의 동시 수정은 예전처럼 충돌로 남는다',async()=>{
 const {encode,decode,mergeDocs}=await load();
 const base=encode({cur:'w1',worlds:[world()]},new Map());
 const local=structuredClone(decode(base).state),remote=structuredClone(decode(base).state);
 local.worlds[0].name='이 기기 이름';
 remote.worlds[0].name='서버 이름';
 const merged=mergeDocs(base,encode(local,new Map()),encode(remote,new Map()),{});
 assert.equal(merged.conflicts.length,1);
 assert.deepEqual(merged.conflicts[0].path,['world','w1','name']);
});
