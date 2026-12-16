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
 vm.runInContext(code,context);
 const run=src=>vm.runInContext(src,context);
 run(`S={cur:'w',worlds:[{id:'w',name:'세계관',posts:[],accounts:[],clubs:[],liked:{},episodes:[]}]};save=async()=>{};render=()=>{};ui.tab='story';`);
 const split=raw=>JSON.parse(run(`JSON.stringify(epSplit(${JSON.stringify(raw)}))`));
 const story=raw=>JSON.parse(run(`JSON.stringify(parseStory(${JSON.stringify(raw)}))`));
 return {run,split,story,localStorage};
}
// 본문에서 날짜·장소 줄이 빠졌는지 확인할 때 쓰는 공통 헬퍼.
const BODY='@: 봄이 왔다.';

test('날짜 단독 줄: 여러 표기를 날짜로 읽고 본문에서 뺀다',()=>{
 const {split}=fixture();
 const dates=['2026-05-11','2026.05.11','2026/05/11','2026-05-11 14:30','2026-05-11 14:30:00','2026년 5월 11일','5월 11일','2026. 5. 11.'];
 for(const date of dates){
  const raw=`EP.01 | 오늘도 꽃처럼\n${date}\n\n${BODY}`;
  const s=split(raw);
  assert.equal(s.head.date,date,`날짜로 읽어야 함: ${date}`);
  assert.equal(s.head.place,'');
  assert.equal(s.head.title,'오늘도 꽃처럼');
  assert.equal(s.head.found,true);
  assert.equal(s.body,BODY,`본문에서 빠져야 함: ${date}`);
 }
});

test('날짜 단독 줄: 머리말이 없어도 본문 맨 앞 날짜를 읽는다',()=>{
 const {split}=fixture();
 const s=split(`2026-05-11\n${BODY}`);
 assert.equal(s.head.found,false);
 assert.equal(s.head.date,'2026-05-11');
 assert.equal(s.body,BODY);
 // 날짜가 아닌 첫 줄은 그대로 본문에 남는다.
 const plain=split(`그냥 문장입니다.\n두 번째 줄.`);
 assert.equal(plain.head.date,'');
 assert.equal(plain.body,'그냥 문장입니다.\n두 번째 줄.');
});

test('날짜 단독 줄: 문장은 날짜로 오인하지 않는다',()=>{
 const {split}=fixture();
 const sentences=['2026년 5월, 우리는 만났다.','5월 11일, 그날 우리는 처음 만났다.','2026-05-11에 비가 내렸다.','2026년 5월 11일 이야기','그날은 5월 11일'];
 for(const line of sentences){
  const s=split(`EP.01 | 제목\n${line}\n${BODY}`);
  assert.equal(s.head.date,'',`날짜가 아니어야 함: ${line}`);
  assert.equal(s.body,`${line}\n${BODY}`);
 }
});

test('`**작성일**` 줄: 날짜(와 시각)를 읽고 본문에서 뺀다',()=>{
 const {split}=fixture();
 const forms=[
  ['**작성일** 2026-05-11','2026-05-11'],
  ['**작성일** 2026-05-11 14:30','2026-05-11 14:30'],
  ['**작성일:** 2026-05-11','2026-05-11'],
  ['**작성일**: 2026-05-11','2026-05-11'],
  ['작성일: 2026-05-11','2026-05-11'],
  ['**작성일** 2026년 5월 11일','2026년 5월 11일'],
 ];
 for(const [line,date] of forms){
  const s=split(`EP.01 | 제목\n${line}\n${BODY}`);
  assert.equal(s.head.date,date,`작성일 줄을 읽어야 함: ${line}`);
  assert.equal(s.body,BODY,`작성일 줄이 본문에서 빠져야 함: ${line}`);
 }
 // 날짜가 아닌 값이면 메타로 보지 않고 본문에 그대로 둔다.
 const keep=split(`EP.01 | 제목\n**작성일** 오늘\n${BODY}`);
 assert.equal(keep.head.date,'');
 assert.equal(keep.body,`**작성일** 오늘\n${BODY}`);
});

test('날짜 · 장소 줄: 기존 표기와 시각이 붙은 날짜도 그대로 읽는다',()=>{
 const {split}=fixture();
 const a=split(`EP.01 | 제목\n2027년 11월 20일 · 서울\n${BODY}`);
 assert.equal(a.head.date,'2027년 11월 20일');assert.equal(a.head.place,'서울');assert.equal(a.body,BODY);
 const b=split(`EP.01 | 제목\n2026-05-11 14:30 | 서울\n${BODY}`);
 assert.equal(b.head.date,'2026-05-11 14:30');assert.equal(b.head.place,'서울');assert.equal(b.body,BODY);
 const c=split(`EP.01 | 제목\n2026-05-11 · 서울 · 성수동\n${BODY}`);
 assert.equal(c.head.date,'2026-05-11');assert.equal(c.head.place,'서울 · 성수동');
});

test('메타 줄은 머리말 아래 연속 두 줄까지 읽고, 겹치는 줄은 본문에 남긴다',()=>{
 const {split}=fixture();
 const a=split(`EP.01 | 제목\n2026-05-11\n**작성일** 2026-05-11 14:30\n${BODY}`);
 assert.equal(a.head.date,'2026-05-11');
 assert.equal(a.body,`**작성일** 2026-05-11 14:30\n${BODY}`);
 const b=split(`EP.01 | 제목\n2026-05-11\n2026-05-11 · 서울\n${BODY}`);
 assert.equal(b.head.date,'2026-05-11');assert.equal(b.head.place,'서울');assert.equal(b.body,BODY);
});

test('날짜처럼 보이는 대사·나레이션·미디어 줄은 건드리지 않는다',()=>{
 const {split}=fixture();
 const raw='EP.01 | 제목\n@윤하연: 2026-05-11\n[사진 1: 5월 11일]\n{{cm:1}}';
 const s=split(raw);
 assert.equal(s.head.date,'');
 assert.equal(s.body,raw.split('\n').slice(1).join('\n'));
 // 오른쪽 지시 줄은 지금처럼 인물로 읽는다.
 const r=split(`EP.01 | 제목\n2026-05-11\n오른쪽: 서아\n@서아: 안녕`);
 assert.equal(r.head.date,'2026-05-11');assert.equal(r.head.right,'서아');
 assert.equal(r.body,'@서아: 안녕');
});

test('`@: 이야기` 머리말에서도 날짜 단독·작성일 줄이 date로 들어간다',()=>{
 const {story}=fixture();
 const a=story(`@: 이야기\n2026-05-11\n${BODY}`);
 assert.equal(a.platform,'story');assert.equal(a.date,'2026-05-11');assert.equal(a.body,(BODY));
 const b=story(`@: 이야기 | EP.04 | 네 번째 이야기\n**작성일** 2026-05-11 14:30\n${BODY}`);
 assert.equal(b.no,'04');assert.equal(b.title,'네 번째 이야기');
 assert.equal(b.date,'2026-05-11 14:30');assert.equal(b.body,BODY);
 const c=story(`@: 이야기\n\n2026년 5월 11일 · 부산\n${BODY}`);
 assert.equal(c.date,'2026년 5월 11일');assert.equal(c.place,'부산');assert.equal(c.body,BODY);
 // 머리말만 있고 날짜가 없으면 그대로 빈 값.
 const d=story(`@: 이야기\n${BODY}`);
 assert.equal(d.date,'');assert.equal(d.body,BODY);
});

test('EP 머리말이 있는 이야기 블록도 날짜 단독·작성일 줄을 date로 읽는다',()=>{
 const {story}=fixture();
 const a=story(`@: 이야기\n\nEP.03 | 세 번째 이야기\n2026-05-11\n\n${BODY}`);
 assert.equal(a.no,'03');assert.equal(a.title,'세 번째 이야기');assert.equal(a.date,'2026-05-11');assert.equal(a.body,BODY);
 const b=story(`EP.02 | 두 번째 이야기\n**작성일** 2026-05-10 09:00\n${BODY}`);
 assert.equal(b.no,'02');assert.equal(b.date,'2026-05-10 09:00');assert.equal(b.body,BODY);
});

test('예전에 날짜 칸이 비어 저장된 화도 다시 등록하지 않고 날짜가 보인다',()=>{
 const {run}=fixture();
 // 날짜 칸(ep.date)이 빈 채 본문 맨 앞에 날짜 줄이 남아 있는 상태(이번 제보 상황).
 run(`W().episodes=[{id:'e1',no:'01',title:'오늘도 꽃처럼',date:'',place:'',body:'2026-05-11\\n${BODY}',createdAt:1,updatedAt:1}];ui.view={t:'ep',id:'e1'};ui.epStyle='chat';`);
 const html=run('epView(W(),epById(W(),"e1"))');
 assert.match(html,/<div class=ep-meta>2026-05-11/);
 assert.equal((html.match(/2026-05-11/g)||[]).length,1,'본문에는 날짜 줄이 남지 않아야 함');
 assert.match(html,/봄이 왔다/);
 // 저장된 본문은 손대지 않는다.
 assert.equal(run('epById(W(),"e1").body'),`2026-05-11\n${BODY}`);
 assert.equal(run('epById(W(),"e1").date'),'');
 // 목록·발췌에서도 날짜가 메타로만 나오고 발췌에는 끼지 않는다.
 run('ui.view=null');
 const list=run('storyView(W())');
 assert.match(list,/<span class=ep-meta>2026-05-11/);
 assert.equal(run('epExcerpt(epById(W(),"e1").body)'),'봄이 왔다.');
 // 저장된 날짜가 있으면 그 값을 먼저 쓴다.
 run(`epById(W(),"e1").date='2026-05-12'`);
 assert.equal(run('epMetaOf(epById(W(),"e1")).meta'),'2026-05-12');
});

test('날짜 단독 줄이 남은 화를 수정 화면에서 형식 자동 인식하면 날짜 칸이 채워진다',()=>{
 const {run}=fixture();
 run(`W().episodes=[{id:'e1',no:'01',title:'오늘도 꽃처럼',date:'',place:'',body:'2026-05-11\\n${BODY}',createdAt:1,updatedAt:1}];`);
 run(`epEdit('e1')`);
 assert.equal(run('ui.epDraft.date'),'');
 run('epParseInto()');
 assert.equal(run('ui.epDraft.date'),'2026-05-11');
 // 저장하면 날짜가 남고, 읽기 화면에는 한 번만 보인다.
 run('epCommit()');
 assert.equal(run('epById(W(),"e1").date'),'2026-05-11');
 const html=run('epView(W(),epById(W(),"e1"))');
 assert.equal((html.match(/2026-05-11/g)||[]).length,1);
});
