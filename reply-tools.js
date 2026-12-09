/* Shared reply grammar, hierarchy traversal, and backup-gated recovery. */
const replyTools=(()=>{
 function header(line){
  const m=line.match(/^[ \t]*((?:ㄴ[ \t]*)+)\*\*([^*\n]+?)\*\*[ \t]*(.*)$/);
  return m&&m[2].trim()?{depth:(m[1].match(/ㄴ/g)||[]).length,a:m[2].trim().replace(/^@/,''),t:m[3]}:null;
 }
 function depth(comments,index){
  let n=0,seen=new Set([index]),parent=comments[index]?.re;
  while(Number.isInteger(parent)&&parent>=0&&parent<comments.length&&!seen.has(parent)){
   seen.add(parent);n++;parent=comments[parent].re;
  }
  return n;
 }
 function tree(comments){
  const children=comments.map(()=>[]),roots=[];
  comments.forEach((c,i)=>{if(Number.isInteger(c.re)&&c.re>=0&&c.re<comments.length&&c.re!==i)children[c.re].push(i);else roots.push(i)});
  return {children,roots};
 }
 function order(comments,rootOrder){
  const {children,roots}=tree(comments),seen=new Set(),result=[];
  function visit(i,d){if(seen.has(i))return;seen.add(i);result.push({i,depth:d});for(const child of children[i])visit(child,d+1)}
  for(const i of rootOrder||roots)visit(i,0);
  // Preserve visibility even for a malformed historical cycle or missing parent.
  comments.forEach((_,i)=>{if(!seen.has(i))visit(i,0)});
  return result;
 }
 function remove(p,index,w){
  const removed=new Set([index]);let changed=true;
  while(changed){changed=false;p.comments.forEach((c,i)=>{if(removed.has(c.re)&&!removed.has(i)){removed.add(i);changed=true}})}
  const indices=[],next=[];p.comments.forEach((c,i)=>{if(!removed.has(i)){indices[i]=next.length;next.push({...c})}});
  next.forEach(c=>{if(c.re>=0)c.re=indices[c.re]??-1});
  remapLikes(w,p.id,p.comments.length,indices);p.comments=next;
 }
 function remapLikes(w,id,count,indices){
  const values=[];
  for(let i=0;i<count;i++){const k='c'+id+i;if(Object.hasOwn(w.liked||{},k)){if(indices[i]!=null)values.push([indices[i],w.liked[k]]);delete w.liked[k]}}
  for(const [i,value] of values)w.liked['c'+id+i]=value;
 }
 function repairWorld(w,{commentTime,ensureAccount,identity}={}){
  const report={posts:0,added:0,metadata:0,issues:[]};
  for(const p of w.posts){
   if(p.platform==='ms')continue; // M SPORTS already stores true parent indices.
   const original=p.comments||[];
   const needsSplit=original.some(c=>String(c.t||'').split('\n').some(line=>header(line)?.depth>1));
   const needsMetadata=p.platform==='cm'&&original.some(c=>/^\s*\[(?:인물|IP):/.test(c.t));
   if(!needsSplit&&!needsMetadata)continue;
   if(p.platform==='cm')identity?.prepare(w);
   const next=[],indices=[],stack=[];
   original.forEach((c,i)=>{
    indices[i]=next.length;
    const first={...c,t:''},d=depth(original,i);next.push(first);
    stack.length=d+1;stack[d]=next.length-1;
    // Original parent indices are remapped later; recovered parents are new indices.
    first.re=c.re>=0?{old:c.re}:-1;
    const time=c.time??commentTime?.(p,i,w)??p.time;
    if(indices[i]!==i&&c.time==null)first.time=time;
    let current=first,part=0,bodyLines=[];
    for(const line of String(c.t||'').split('\n')){
     const parsed=header(line);
     if(parsed&&parsed.depth>1){
      const parent=stack[parsed.depth-1];
      if(parent==null){report.issues.push({post:p.id,comment:i,reason:'missing_parent',depth:parsed.depth});bodyLines.push(line);continue}
      current.t=bodyLines.join('\n').replace(/\n+$/,'');
      current={a:parsed.a,t:parsed.t,re:parent,time};bodyLines=[parsed.t];
      if(p.platform==='cm')current.cmPerson='recovered_'+p.id+'_'+i+'_'+(++part);
      next.push(current);stack.length=parsed.depth+1;stack[parsed.depth]=next.length-1;report.added++;
      if(p.platform!=='cm')ensureAccount?.(w,current.a);
     }else bodyLines.push(line);
    }
    current.t=bodyLines.join('\n');
   });
   next.forEach(c=>{if(c.re&&typeof c.re==='object')c.re=indices[c.re.old]??-1});
   if(p.platform==='cm'&&identity){
    for(const c of next){
     const old=c.t;identity.parseMetadata({platform:'cm',body:'',comments:[c]});if(c.t!==old)report.metadata++;
    }
    const planned=identity.plan(w,next.map(c=>({record:c,nick:c.a,person:c.cmPersonHint||c.cmPerson,ip:c.cmIpHint||''})));
    identity.commit(w,planned);for(const c of next){delete c.cmPersonHint;delete c.cmIpHint}
   }
   remapLikes(w,p.id,original.length,indices);p.comments=next;report.posts++;
  }
  return report;
 }
 return {header,depth,tree,order,remove,repairWorld};
})();
