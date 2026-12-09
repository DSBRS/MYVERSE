/* Fictional two-octet labels only. No network address is read or requested. */
const cmIdentity=(()=>{
 const validIp=value=>/^(?:0|[1-9]\d{0,2})\.(?:0|[1-9]\d{0,2})$/.test(value)&&value.split('.').every(n=>+n<=255);
 const personKey=id=>'@'+id;
 const rows=w=>Object.values(w.cmPeople||{});
 const get=(w,id)=>w.cmPeople?.[personKey(id)];
 function allocate(people,world,id,requested=''){
  const used=new Set(Object.values(people).filter(p=>p.id!==id).map(p=>p.ip));
  if(requested){
   if(!validIp(requested))throw Error('가상 IP는 223.38처럼 0~255의 숫자 두 개로 입력하세요.');
   if(used.has(requested))throw Error('다른 인물이 사용 중인 가상 IP입니다. 같은 인물이면 인물 선택에서 해당 인물을 고르세요.');
   return requested;
  }
  const start=parseInt(hash(world+'|'+id),36)%65536;
  for(let offset=0;offset<65536;offset++){
   const v=(start+offset)%65536,ip=(v>>>8)+'.'+(v&255);
   if(!used.has(ip))return ip;
  }
  throw Error('사용 가능한 가상 IP가 없습니다.');
 }
 function prepare(w){
  const missing=[];
  for(const p of w.posts||[])if(p.platform==='cm'){
   if(!p.cmPerson||!get(w,p.cmPerson))missing.push({record:p,id:p.cmPerson||'legacy_p_'+p.id,nick:p.author});
   p.comments.forEach((c,i)=>{if(!c.cmPerson||!get(w,c.cmPerson))missing.push({record:c,id:c.cmPerson||'legacy_c_'+p.id+'_'+i,nick:c.a})});
  }
  if(!missing.length)return;
  w.cmPeople ||= {};
  // Deterministic and idempotent on multiple devices; nickname never joins people.
  missing.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  for(const item of missing){
   if(!get(w,item.id))w.cmPeople[personKey(item.id)]={id:item.id,nick:item.nick,ip:allocate(w.cmPeople,w.id,item.id),known:false};
   item.record.cmPerson=item.id;
  }
 }
 function plan(w,specs,editing=false){
  const people=structuredClone(w.cmPeople||{}),assignments=[],groups=new Map();
  for(const spec of specs){
   let id=String(spec.person||'').trim();
   if(id.startsWith('account:')){
    const account=w.accounts.find(a=>'account:'+a.id===id);
    if(!account)throw Error('선택한 계정을 찾을 수 없습니다.');
   }
   if(!id)id='person_'+uid();
   if(id.length>180||/[\r\n]/.test(id))throw Error('인물 식별값을 확인하세요.');
   const ip=String(spec.ip||'').trim();
   if(ip&&!validIp(ip))throw Error('가상 IP는 223.38처럼 0~255의 숫자 두 개로 입력하세요.');
   const group=groups.get(id)||{id,nick:spec.nick,ips:new Set(),specs:[],known:false,post:false};
   group.known ||= !!spec.known||id.startsWith('text:')||id.startsWith('account:')||!!spec.person&&spec.person!==spec.record?.cmPerson;
   group.post ||= spec.record?.platform==='cm';
   if(ip)group.ips.add(ip);group.specs.push(spec);groups.set(id,group);
   assignments.push({record:spec.record,id});
  }
  // Validate all claims before changing the world or any post/comment.
  for(const group of groups.values()){
   const old=people[personKey(group.id)],changes=[...group.ips].filter(ip=>ip!==old?.ip);
   if(changes.length>1)throw Error('같은 인물에게 서로 다른 가상 IP를 지정할 수 없습니다.');
   if(old&&changes.length&&!editing)throw Error('선택한 인물의 고정 IP와 다릅니다. IP 변경은 수정 화면에서 할 수 있습니다.');
   group.ip=changes[0]||old?.ip||'';
  }
  // Reserve manually specified IPs first so automatic choices never steal them.
  for(const group of [...groups.values()].sort((a,b)=>Number(!!b.ip)-Number(!!a.ip))){
   const ip=allocate(people,w.id,group.id,group.ip);
   people[personKey(group.id)]={...people[personKey(group.id)],id:group.id,nick:group.nick,ip,known:!!people[personKey(group.id)]?.known||group.known,post:!!people[personKey(group.id)]?.post||group.post};
  }
  return {people,assignments};
 }
 function commit(w,planned){w.cmPeople=planned.people;for(const {record,id} of planned.assignments)record.cmPerson=id;}
 const ip=(w,record)=>get(w,record.cmPerson)?.ip||'';
 function name(w,nickname,record,post=null){
  const address=ip(w,record),op=post&&record.cmPerson&&record.cmPerson===post.cmPerson;
  return nick(nickname,w)+(address?` <span class=cm-ip>(${esc(address)})</span>`:'')+(op?' <span class=cm-op>작성자</span>':'');
 }
 function options(w,current='',post=null){
  const list=rows(w).filter(p=>p.known||p.post||p.id.startsWith('legacy_p_')||p.id===current||p.id===post?.cmPerson);
  const ids=new Set(list.map(p=>p.id));
  const option=(id,label)=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(label)}</option>`;
  return '<option value="">새 인물 · 자동 구분</option>'+list.map(p=>option(p.id,(p.id===post?.cmPerson?'게시글 작성자 · ':'')+p.nick+' ('+p.ip+')')).join('')+
   w.accounts.filter(a=>!ids.has('account:'+a.id)).map(a=>option('account:'+a.id,(a.nick||a.id)+' (@'+a.id+')')).join('');
 }
 function fields(w,prefix,current='',address='',post=null){
  return `<div class="row cm-identity"><label>인물 선택<select id="${prefix}_person" aria-label="인물 선택" onchange="cmIdentity.select('${prefix}',this.value)">${options(w,current,post)}</select></label><label>가상 IP<input id="${prefix}_ip" aria-label="가상 IP" value="${esc(address)}" placeholder="자동 생성 · 예: 223.38" inputmode=decimal maxlength=7 ${(prefix==='cx'||prefix==='n')&&get(w,current)?'readonly':''}></label></div>`;
 }
 function select(prefix,id){
  const w=W(),person=get(w,id),account=id.startsWith('account:')?w.accounts.find(a=>'account:'+a.id===id):null;
  const address=document.getElementById(prefix+'_ip');address.value=person?.ip||'';
  if(prefix==='cx'||prefix==='n')address.readOnly=!!person;
  const nickname=document.getElementById(({cx:'cx_nick',n:'n_nick',e:'e_a'})[prefix]||prefix.replace(/^ec_/,'e_ca'));
  if(nickname&&(person||account))nickname.value=person?.nick||account.nick||account.id;
 }
 function refreshComposers(){
  for(const prefix of ['cx','n']){
   const field=document.getElementById(prefix+'_ip'),selected=document.getElementById(prefix+'_person');
   if(!field||!selected)continue;
   const person=get(W(),selected.value);field.readOnly=!!person;
   if(person)field.value=person.ip;
  }
 }
 function spec(prefix,record,nickname){return {record,nick:nickname,person:document.getElementById(prefix+'_person')?.value||'',ip:document.getElementById(prefix+'_ip')?.value||''};}
 function read(prefix,record,nickname,w,editing=false){
  try{return plan(w,[{...spec(prefix,record,nickname),known:true}],editing)}catch(e){alert(e.message);return null}
 }
 function parseMetadata(p){
  if(p.platform!=='cm')return p;
  const fields={};
  const metadata=p.cmMetaLines||[];delete p.cmMetaLines;
  metadata.forEach(line=>{
   const m=line.match(/^\s*\*\*(인물 ID|가상 IP)\*\*\s*(.*?)\s*$/);
   if(!m)return;
   if(Object.hasOwn(fields,m[1]))throw Error('인물 ID와 가상 IP는 게시물마다 한 번만 입력하세요.');
   fields[m[1]]=m[2];
  });
  if(fields['인물 ID']!==undefined){if(!/^[a-zA-Z0-9_-]{1,80}$/.test(fields['인물 ID']))throw Error('인물 ID는 영문·숫자·하이픈·밑줄 1~80자로 입력하세요.');p.cmPersonHint='text:'+fields['인물 ID'];}
  if(fields['가상 IP']!==undefined){if(!validIp(fields['가상 IP']))throw Error('가상 IP 형식을 확인하세요. 예: 223.38');p.cmIpHint=fields['가상 IP'];}
  for(const c of p.comments){
   let text=c.t,match;
   const seen=new Set();
   while(match=text.match(/^\s*\[(인물|IP):\s*([^\]]+)\]\s*/)){
    if(seen.has(match[1]))throw Error('댓글의 인물·IP 항목이 중복되었습니다.');seen.add(match[1]);
    if(match[1]==='인물'){if(!/^[a-zA-Z0-9_-]{1,80}$/.test(match[2]))throw Error('댓글 인물 ID 형식을 확인하세요.');c.cmPersonHint='text:'+match[2]}
    else{if(!validIp(match[2]))throw Error('댓글 가상 IP 형식을 확인하세요.');c.cmIpHint=match[2]}
    text=text.slice(match[0].length);
   }
   c.t=text;
  }
  return p;
 }
 function importPlan(w,p,author=null){return plan(w,[{record:p,nick:p.author,person:author?.person||p.cmPersonHint,ip:author?.ip||p.cmIpHint},...p.comments.map(c=>({record:c,nick:c.a,person:c.cmPersonHint,ip:c.cmIpHint}))]);}
 function importCommit(w,p,planned){commit(w,planned);for(const record of [p,...p.comments]){delete record.cmPersonHint;delete record.cmIpHint}}
 function editPlan(w,p,g){
  try{return plan(w,[spec('e',p,g('e_a').value.trim()||p.author),...p.comments.map((c,i)=>spec('ec_'+i,c,g('e_ca'+i)?.value.trim()||c.a))],true)}catch(e){alert(e.message);return null}
 }
 return {validIp,prepare,plan,commit,get,ip,name,fields,select,refreshComposers,spec,read,parseMetadata,importPlan,importCommit,editPlan};
})();
