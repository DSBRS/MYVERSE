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
   const group=groups.get(id)||{id,nick:spec.nick,ips:new Set(),specs:[],known:false,post:false,club:undefined};
   group.known ||= !!spec.known||id.startsWith('text:')||id.startsWith('account:')||!!spec.person&&spec.person!==spec.record?.cmPerson;
   group.post ||= spec.record?.platform==='cm';
   if(spec.club!==undefined&&group.club===undefined)group.club=String(spec.club||'');
   if(ip)group.ips.add(ip);group.specs.push(spec);groups.set(id,group);
   assignments.push({record:spec.record,id});
  }
  // Validate all claims before changing the world or any post/comment.
  for(const group of groups.values()){
   const old=people[personKey(group.id)],changes=[...group.ips].filter(ip=>ip!==old?.ip);
   if(changes.length>1)throw Error('같은 인물에게 서로 다른 가상 IP를 지정할 수 없습니다.');
   if(old&&changes.length&&!editing)throw Error('선택한 인물의 고정 IP와 다릅니다. 같은 인물이면 가상 IP 표기를 빼고 등록하세요.');
   group.ip=changes[0]||old?.ip||'';
  }
  // Reserve manually specified IPs first so automatic choices never steal them.
  for(const group of [...groups.values()].sort((a,b)=>Number(!!b.ip)-Number(!!a.ip))){
   const ip=allocate(people,w.id,group.id,group.ip),old=people[personKey(group.id)];
   const club=group.club===undefined?old?.club:(clubOf(w,group.club)?group.club:'');
   people[personKey(group.id)]={...old,id:group.id,nick:group.nick,ip,known:!!old?.known||group.known,post:!!old?.post||group.post};
   if(club!==undefined)people[personKey(group.id)].club=club;
  }
  return {people,assignments};
 }
 function commit(w,planned){w.cmPeople=planned.people;for(const {record,id} of planned.assignments)record.cmPerson=id;}
 const ip=(w,record)=>get(w,record.cmPerson)?.ip||'';
 // Club colours: light-mode and dark-mode tones that stay readable on either background.
 function tone(color){
  const match=String(color||'').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if(!match)return null;
  let hex=match[1];if(hex.length===3)hex=hex.split('').map(c=>c+c).join('');
  const rgb=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  const lum=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;
  const shift=(v,amount,toward)=>Math.max(0,Math.min(255,Math.round(toward==='white'?v+(255-v)*amount:v*(1-amount)))).toString(16).padStart(2,'0');
  const build=(amount,toward)=>'#'+rgb.map(v=>shift(v,amount,toward)).join('');
  return {light:build(lum>0.52?0.4:0,'black'),dark:build(lum<0.5?0.55:0,'white')};
 }
 const clubOf=(w,name)=>name?(w.clubs||[]).find(c=>c.name===name)||null:null;
 const clubName=(w,record)=>get(w,record?.cmPerson)?.club||'';
 // `[아렌] 오늘 경기` → that club, matching name/short/en ignoring spaces and case. Exact beats partial.
 const squash=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
 const clubKeys=c=>[c.name,c.short,c.en].map(squash).filter(Boolean);
 function titleClub(w,title){
  const tag=String(title||'').match(/^\s*\[([^\]]+)\]/);
  if(!tag)return null;
  const key=squash(tag[1]),clubs=w.clubs||[];
  if(!key)return null;
  const exact=clubs.find(c=>clubKeys(c).includes(key));
  if(exact)return exact;
  if(key.length<2)return null;
  let best=null,bestLen=0;
  for(const c of clubs)for(const k of clubKeys(c))if(k.length>bestLen&&k.includes(key)){best=c;bestLen=k.length}
  return best;
 }
 function toneStyle(w,club){
  const color=tone(clubOf(w,club)?.color);
  return color?`--cm-light:${color.light};--cm-dark:${color.dark}`:'';
 }
 function tag(w,nickname,record){
  const person=get(w,record?.cmPerson);
  // Records saved before clubs were separate keep their nickname-based colour.
  if(!person||person.club===undefined)return nick(nickname,w);
  const vars=toneStyle(w,person.club);
  return vars?`<b class=cm-name style="${vars}">${esc(nickname)}</b>`:`<b>${esc(nickname)}</b>`;
 }
 function name(w,nickname,record,post=null){
  // The virtual IP stays in w.cmPeople for compatibility but is never shown.
  const op=post&&record.cmPerson&&record.cmPerson===post.cmPerson;
  return tag(w,nickname,record)+(op?' <span class=cm-op>작성자</span>':'');
 }
 function paintNick(element,club){
  if(!element||!element.style||!element.classList)return;
  const vars=toneStyle((typeof W==='function'?W():null)||{},club);
  element.classList.add('cm-name');
  if(vars){const [light,dark]=vars.split(';');element.style.setProperty('--cm-light',light.split(':')[1]);element.style.setProperty('--cm-dark',dark.split(':')[1])}
  else{element.style.removeProperty('--cm-light');element.style.removeProperty('--cm-dark')}
 }
 function clubField(w,prefix,current,nickId){
  const options=['<option value="">구단 없음</option>',...(w.clubs||[]).map(c=>`<option value="${esc(c.name)}" ${c.name===current?'selected':''}>${esc(c.name)}</option>`)].join('');
  return `<label>응원 구단<select id="${prefix}_club" aria-label="응원 구단" onchange="cmIdentity.paintNick(document.getElementById('${esc(nickId)}'),this.value)">${options}</select></label>`;
 }
 function options(w,current='',post=null){
  const list=rows(w).filter(p=>p.known||p.post||p.id.startsWith('legacy_p_')||p.id===current||p.id===post?.cmPerson);
  const ids=new Set(list.map(p=>p.id));
  const option=(id,label)=>`<option value="${esc(id)}" ${id===current?'selected':''}>${esc(label)}</option>`;
  const label=p=>p.nick+(p.club?' · '+p.club:'');
  return '<option value="">새 인물 · 자동 구분</option>'+list.map(p=>option(p.id,(p.id===post?.cmPerson?'게시글 작성자 · ':'')+label(p))).join('')+
   w.accounts.filter(a=>!ids.has('account:'+a.id)).map(a=>option('account:'+a.id,(a.nick||a.id)+' (@'+a.id+')')).join('');
 }
 function fields(w,prefix,current='',post=null){
  return `<div class="row cm-identity"><label>인물 선택<select id="${prefix}_person" aria-label="인물 선택" onchange="cmIdentity.select('${prefix}',this.value)">${options(w,current,post)}</select></label></div>`;
 }
 // `_ip` inputs no longer exist in the UI; when an old page still has one, use it only if present.
 function ipField(prefix){return typeof document!=='undefined'&&document.getElementById?document.getElementById(prefix+'_ip'):null}
 function select(prefix,id){
  const w=W(),person=get(w,id),account=id.startsWith('account:')?w.accounts.find(a=>'account:'+a.id===id):null;
  const field=ipField(prefix);if(field)field.value=person?.ip||'';
  const nickname=document.getElementById(({cx:'cx_nick',n:'n_nick',e:'e_a'})[prefix]||prefix.replace(/^ec_/,'e_ca'));
  if(nickname&&(person||account))nickname.value=person?.nick||account.nick||account.id;
  const club=document.getElementById(prefix+'_club');
  if(club&&person)club.value=person.club!==undefined&&clubOf(w,person.club)?person.club:'';
  if(club&&!person)club.value='';
  if(nickname)paintNick(nickname,club?club.value:undefined);
 }
 function refreshComposers(){
  // A restored draft can change the club select after the composer was drawn; repaint its nickname.
  if(document.querySelectorAll)for(const input of document.querySelectorAll('input[id$="_nick"]')){
   const club=input.closest('.row')?.querySelector('select[id$="_club"]');
   paintNick(input,club?club.value:undefined);
  }
 }
 function spec(prefix,record,nickname,lookup=id=>document.getElementById(id)){
  const club=lookup(prefix+'_club'),person=lookup(prefix+'_person'),ipField=lookup(prefix+'_ip');
  return {record,nick:nickname,person:person?.value||'',ip:ipField?.value||'',...(club?{club:club.value}:{})};
 }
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
 function importPlan(w,p,author=null){return plan(w,[{record:p,nick:p.author,person:author?.person||p.cmPersonHint,ip:author?.ip||p.cmIpHint,club:author?.club},...p.comments.map(c=>({record:c,nick:c.a,person:c.cmPersonHint,ip:c.cmIpHint}))]);}
 function importCommit(w,p,planned){commit(w,planned);for(const record of [p,...p.comments]){delete record.cmPersonHint;delete record.cmIpHint}}
 function editPlan(w,p,g){
  try{return plan(w,[spec('e',p,g('e_a').value.trim()||p.author,g),...p.comments.map((c,i)=>spec('ec_'+i,c,g('e_ca'+i)?.value.trim()||c.a,g))],true)}catch(e){alert(e.message);return null}
 }
 return {validIp,tone,toneStyle,clubOf,clubName,titleClub,tag,paintNick,clubField,prepare,plan,commit,get,ip,name,fields,select,refreshComposers,spec,read,parseMetadata,importPlan,importCommit,editPlan};
})();
