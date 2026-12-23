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
  // 라이트 모드: 등록한 색을 그대로 쓴다(#D68FA5 같은 파스텔 핑크가 칙칙해지지 않게).
  // 흰 배경에서 거의 안 보이는 아주 밝은 색(lum>0.80)만 25%만큼만 눌러 가독성을 잡는다.
  // 다크 모드: 검은 배경에서 사라지는 어두운 색만 55% 밝힌다.
  return {light:build(lum>0.8?0.25:0,'black'),dark:build(lum<0.5?0.55:0,'white')};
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
 // `[구단명]`·`[인물: id]`·`[IP: 1.2]`·`[글쓴이]`·`(작성자)` tokens in any order; the rest stays as the body.
 // Without a world, `[구단명]` is not consumed so the caller that holds `w` can read it later.
 function metaTokens(w,text){
  let t=String(text??''),club='',person='',ip='',op=false;
  const seen=new Set();
  const read=inner=>{
   const md=inner.match(/^(인물|IP)\s*:\s*(.*)$/i);
   if(!md)return false;
   const kind=/^ip$/i.test(md[1])?'IP':'인물',value=md[2].trim();
   if(seen.has(kind))throw Error('댓글의 인물·IP 항목이 중복되었습니다.');
   seen.add(kind);
   if(kind==='인물'){
    if(!/^[a-zA-Z0-9_-]{1,80}$/.test(value))throw Error('댓글 인물 ID는 영문·숫자·하이픈·밑줄 1~80자로 입력하세요.');
    person='text:'+value;
   }else{
    if(!validIp(value))throw Error('댓글 가상 IP는 223.38처럼 0~255의 숫자 두 개로 입력하세요.');
    ip=value;
   }
   return true;
  };
  for(let guard=0;guard<20;guard++){
   // 댓글 맨 앞의 `[글쓴이]`·`(글쓴이)`·`[작성자]`·`(작성자)`는 원글 작성자 표시(작성자 배지)로 읽고 본문에서 지운다.
   const pm=t.match(/^\s*\(\s*(?:글\s*쓴\s*이|작성자)\s*\)\s*/);
   if(pm){op=true;t=t.slice(pm[0].length);continue}
   const m=t.match(/^\s*\[([^\[\]]+)\]\s*/);
   if(!m)break;
   if(/^(?:글\s*쓴\s*이|작성자)$/.test(m[1].trim())){op=true;t=t.slice(m[0].length);continue}
   if(read(m[1].trim())){t=t.slice(m[0].length);continue}
   if(!w)break;
   const c=titleClub(w,'['+m[1]+']');
   if(!c)break;
   club=c.name;t=t.slice(m[0].length);
  }
  return {t:t.replace(/^\s+/,''),club,person,ip,op};
 }
 // `작성자 | **닉네임** [구단명] [인물: id]` — a `[구단명]`·`[인물: id]`·`[IP: ...]` before or after the nickname
 // (in any order) colours the author or links the person, not the name. Short club names like `[루나]` work too.
 // A `[말머리]` that is not one of the world's clubs stays in the nickname.
 function authorTokens(w,text){
  let t=String(text??'').trim(),club='',person='',ip='';
  if(!w||!t)return {t,club,person,ip};
  const read=inner=>{
   const md=inner.match(/^(인물|IP)\s*:\s*(.*)$/i);
   if(!md)return false;
   if(/^ip$/i.test(md[1])){
    const v=md[2].trim();if(!validIp(v))return false;
    ip=ip||v;return true;
   }
   const v=md[2].trim();if(!/^[a-zA-Z0-9_-]{1,80}$/.test(v))return false;
   person=person||'text:'+v;return true;
  };
  for(let guard=0;guard<8;guard++){
   let changed=false;
   const lead=t.match(/^\[([^\[\]]+)\]\s*(?=\S)/);
   if(lead){
    const inner=lead[1].trim(),rest=t.slice(lead[0].length);
    if(read(inner)){t=rest;changed=true}
    else{const c=titleClub(w,'['+inner+']');if(c){club=club||c.name;t=rest;changed=true}}
   }
   if(changed)continue;
   const tail=t.match(/\s*\[([^\[\]]+)\]\s*$/);
   if(tail&&t.slice(0,tail.index).trim()){
    const inner=tail[1].trim(),rest=t.slice(0,tail.index);
    if(read(inner)){t=rest;changed=true}
    else{const c=titleClub(w,'['+inner+']');if(c){club=club||c.name;t=rest;changed=true}}
   }
   if(!changed)break;
  }
  return {t:t.trim(),club,person,ip};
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
 // 원글 작성자 댓글 표시: `op` 플래그, 원글과 같은 인물(cmPerson), 또는 댓글 맨 앞의
 // `[글쓴이]`·`(글쓴이)`·`[작성자]`·`(작성자)` 표기. 맨 앞의 `글쓴이 `는 원글 작성자와
 // 닉네임이 같을 때만 표시로 읽는다(닉네임만 같은 다른 사람은 연결하지 않는다).
 const OP_TOKEN=/^(?:\[\s*(?:글\s*쓴\s*이|작성자)\s*\]|\(\s*(?:글\s*쓴\s*이|작성자)\s*\))/;
 const OP_BARE=/^글\s*쓴\s*이(?:\s+|$)/;
 function isOp(post,record){
  if(!post||!record)return false;
  if(record.op)return true;
  if(record.cmPerson&&post.cmPerson&&record.cmPerson===post.cmPerson)return true;
  const raw=String(record.t??'').trim();
  return OP_TOKEN.test(raw)||!!(post.author&&record.a===post.author&&OP_BARE.test(raw));
 }
 // 화면에 그릴 때만 맨 앞의 작성자 표기를 떼어 낸다. 저장된 본문은 그대로 둔다.
 function opText(record,post=null){
  let t=String(record?.t??'');
  const tok=t.match(/^\s*(?:\[\s*(?:글\s*쓴\s*이|작성자)\s*\]|\(\s*(?:글\s*쓴\s*이|작성자)\s*\))\s*/);
  if(tok)return t.slice(tok[0].length);
  if(post&&record&&record.a===post.author){const bare=t.match(/^\s*글\s*쓴\s*이\s+/);if(bare)return t.slice(bare[0].length)}
  return t;
 }
 function name(w,nickname,record,post=null){
  // The virtual IP stays in w.cmPeople for compatibility but is never shown.
  return tag(w,nickname,record)+(isOp(post,record)?' <span class=cm-op>작성자</span>':'');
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
 // `w`가 있으면 제목과 같은 규칙으로 `[구단명]`까지 읽는다. 없으면 `[인물: ...]`·`[IP: ...]`만 읽고 `[구단명]`은 남겨 둔다.
 function parseMetadata(p,w=null){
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
  if(w){
   // `작성자 | **닉네임** [구단명] [인물: id]`: 이름에서 떼어 내 작성자 구단·인물로 쓴다(순서는 상관없음).
   const who=authorTokens(w,p.author);
   if(who.club||who.person||who.ip)p.author=who.t;
   if(who.club)p.cmAuthorClub=who.club;
   if(who.person&&!p.cmPersonHint)p.cmPersonHint=who.person;
   if(who.ip&&!p.cmIpHint)p.cmIpHint=who.ip;
  }
  for(const c of p.comments){
   const meta=metaTokens(w,c.t);
   if(meta.op)c.op=true;
   if(meta.person)c.cmPersonHint=meta.person;
   if(meta.ip)c.cmIpHint=meta.ip;
   if(meta.club)c.cmClubHint=meta.club;
   // 표기를 읽었을 때만 본문을 바꾼다(줄바꿈만 있는 본문은 그대로 둔다).
   if(meta.person||meta.ip||meta.club||meta.op)c.t=meta.t;
  }
  return p;
 }
 function importPlan(w,p,author=null){
  // 작성자 배지가 붙는 댓글은 원글 작성자와 같은 인물로 묶는다.
  let postPerson=(author&&author.person)||p.cmPersonHint||'';
  const sharedPerson=()=>postPerson||(postPerson='person_'+uid());
  const comments=p.comments.map(c=>{
   // `parseMetadata`를 거치지 않은 댓글도 `[구단명]`(그 뒤에 온 `[인물: ...]`·`[IP: ...]` 포함)을 여기서 마저 읽고 본문에서 지운다.
   const meta=metaTokens(w,c.t);
   if(meta.op)c.op=true;
   if(meta.person||meta.ip||meta.club||meta.op)c.t=meta.t;
   if(c.cmPersonHint&&meta.person&&c.cmPersonHint!==meta.person)throw Error('댓글의 인물·IP 항목이 중복되었습니다.');
   if(c.cmIpHint&&meta.ip&&c.cmIpHint!==meta.ip)throw Error('댓글의 인물·IP 항목이 중복되었습니다.');
   const spec={record:c,nick:c.a,person:c.cmPersonHint||meta.person||(c.op?sharedPerson():''),ip:c.cmIpHint||meta.ip};
   const club=meta.club||c.cmClubHint;
   if(club)spec.club=club;
   return spec;
  });
  // 작성자 구단: 화면에서 고른 구단 → `작성자 | **닉네임** [구단명]` → 제목 말머리 구단 순.
  const who=authorTokens(w,p.author);
  if(who.club||who.person||who.ip)p.author=who.t;
  if(who.person&&!p.cmPersonHint)p.cmPersonHint=who.person;
  if(who.ip&&!p.cmIpHint)p.cmIpHint=who.ip;
  const chosen=author&&author.club!==undefined;
  let club=chosen?String(author.club):String(p.cmAuthorClub||who.club||'');
  if(!club){
   // 별도 지정이 없을 때만 제목의 `[팀명]`을 작성자 색으로 빌려 온다. 이미 구단이 있는 인물은 그대로 둔다.
   const id=author?.person||p.cmPersonHint||'',old=id?get(w,id):null;
   if(!old||!old.club)club=(titleClub(w,p.title)||{}).name||'';
  }
  return plan(w,[{record:p,nick:p.author,person:author?.person||p.cmPersonHint||postPerson,ip:author?.ip||p.cmIpHint,club:chosen?club:club||undefined},...comments]);
 }
 function importCommit(w,p,planned){
  commit(w,planned);
  for(const c of p.comments||[])if(c.op&&p.cmPerson&&c.cmPerson!==p.cmPerson)c.cmPerson=p.cmPerson;
  for(const record of [p,...p.comments]){delete record.cmPersonHint;delete record.cmIpHint;delete record.cmClubHint}delete p.cmAuthorClub
 }
 function editPlan(w,p,g){
  try{return plan(w,[spec('e',p,g('e_a').value.trim()||p.author,g),...p.comments.map((c,i)=>spec('ec_'+i,c,g('e_ca'+i)?.value.trim()||c.a,g))],true)}catch(e){alert(e.message);return null}
 }
 return {validIp,tone,toneStyle,clubOf,clubName,titleClub,metaTokens,authorTokens,tag,paintNick,clubField,prepare,plan,commit,get,ip,name,isOp,opText,fields,select,refreshComposers,spec,read,parseMetadata,importPlan,importCommit,editPlan};
})();
