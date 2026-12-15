const encoder=new TextEncoder();
export const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
export const assetTypes=/^image\/(jpeg|png|gif|webp|avif|bmp|x-icon|vnd.microsoft.icon|heic|heif|tiff)$/;
export const collections=['clubs','accounts','posts','uploads','channels','episodes'];
const orderedFields=new Set(['hashes','subs']);
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const own=(object,key)=>Object.hasOwn(object,key)?object[key]:undefined;
const normalize=value=>Array.isArray(value)?value.map(normalize):plain(value)?
  Object.fromEntries(Object.keys(value).sort().map(key=>[key,normalize(value[key])])):value;
export const stable=value=>JSON.stringify(normalize(value));
const eq=(a,b)=>a===b||stable(a)===stable(b);
const key=parts=>encodeURIComponent(JSON.stringify(parts));
const parts=key=>JSON.parse(decodeURIComponent(key));
const orderedIds=(values,field)=>Array.isArray(values)&&values.every(x=>plain(x)&&typeof x[field]==='string'&&x[field])&&
  new Set(values.map(x=>x[field])).size===values.length;

export function encode(state,images) {
  const docs=new Map();
  if(!state)return docs;
  if(!orderedIds(state.worlds,'id')||!state.worlds.length)throw Error('세계관 ID를 확인할 수 없습니다.');
  const {worlds,...root}=state;
  docs.set(key(['root']),root);
  docs.set(key(['worlds']),worlds.map(w=>w.id));
  for(const w of worlds){
    const meta={...w};
    for(const name of collections){
      const entries=w[name],field=name==='clubs'?'name':'id';
      if(!orderedIds(entries,field))continue;
      delete meta[name];
      docs.set(key(['world',w.id,name]),entries.map(item=>item[field]));
      for(const item of entries)docs.set(key(['world',w.id,name,item[field]]),item);
    }
    docs.set(key(['world',w.id]),meta);
  }
  for(const [id,desc] of images)docs.set(key(['image',id]),desc);
  return docs;
}

export function decode(docs){
  const root=docs.get(key(['root'])),order=docs.get(key(['worlds']));
  if(!plain(root)||!Array.isArray(order)||!order.length)throw Error('서버의 세계관 목록을 확인할 수 없습니다.');
  const worlds=order.map(id=>{
    const meta=docs.get(key(['world',id]));
    if(!plain(meta))throw Error('서버 세계관 데이터가 일부 누락됐습니다.');
    const w={...meta};
    for(const name of collections){
      const ids=docs.get(key(['world',id,name]));
      if(!Array.isArray(ids))continue;
      w[name]=ids.map(entry=>{
        const item=docs.get(key(['world',id,name,entry]));
        if(!plain(item))throw Error('서버에 누락된 기록이 있습니다.');
        return item;
      });
    }
    return w;
  });
  const images=new Map();
  for(const [k,value] of docs){
    const [kind,id]=parts(k);
    if(kind==='image')images.set(id,value);
  }
  const state={...root,worlds};
  if(!worlds.some(w=>w.id===state.cur))state.cur=worlds[0].id;
  return {state,images};
}

export function fragments(docs) {
  const map=new Map();
  for(const [id,value] of docs){
    const data=stable(value);
    let offset=0,index=0;
    while(offset<data.length){
      let end=Math.min(data.length,offset+24000);
      if(end<data.length&&/^[\uD800-\uDBFF]$/.test(data[end-1]))end--;
      map.set(id+'#'+index++,data.slice(offset,end));
      offset=end;
    }
  }
  return map;
}

export function join(rows) {
  const docs=new Map(),groups=new Map();
  for(const [k,v] of rows){
    const i=k.lastIndexOf('#'),id=k.slice(0,i),index=Number(k.slice(i+1));
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id)[index]=v;
  }
  for(const [id,group] of groups){
    if(Object.keys(group).length!==group.length)throw Error('서버 저장 조각이 누락됐습니다.');
    docs.set(id,JSON.parse(group.join('')));
  }
  return docs;
}

export function delta(base,next) {
  const rows=[];
  for(const [k,v] of next)if(base.get(k)!==v)rows.push({k,v});
  for(const k of base.keys())if(!next.has(k))rows.push({k,v:null});
  return rows;
}

export function counts(state,images){
  const result={worlds:state.worlds.length,clubs:0,accounts:0,posts:0,comments:0,images:images.size};
  for(const w of state.worlds){
    for(const name of ['clubs','accounts','posts'])result[name]+=w[name]?.length||0;
    for(const p of w.posts||[])result.comments+=p.comments?.length||0;
  }
  return result;
}

function mergeOrdered(b,l,r){
  const merged=[];
  const original=new Set(b), left=new Set(l), right=new Set(r);
  const kept=b.filter(x=>left.has(x)&&right.has(x));
  const agrees=v=>eq(v.filter(x=>kept.includes(x)),kept);
  if(!agrees(l)||!agrees(r))return null;
  merged.push(...kept);
  for(const id of [...r,...l])if(!original.has(id)&&!merged.includes(id))merged.push(id);
  return merged;
}

// A registration log entry: its id when it has one, otherwise its whole content.
const uploadKey=item=>plain(item)&&typeof item.id==='string'&&item.id?'id:'+item.id:'v:'+stable(item);
// Upload logs keep the newest entry at the top and never block a sync: merge both sides,
// adding each side's new entries first and keeping one copy of everything else.
function mergeUploads(b,l,r){
  const base=new Map(b.map(item=>[uploadKey(item),item]));
  const left=new Map(l.map(item=>[uploadKey(item),item])),right=new Map(r.map(item=>[uploadKey(item),item]));
  const merged=[],seen=new Set();
  for(const list of [l,r])for(const item of list){
    const k=uploadKey(item);
    if(base.has(k)||seen.has(k))continue;
    seen.add(k);merged.push(item);
  }
  for(const item of b){
    const k=uploadKey(item);
    if(seen.has(k)||!left.has(k)||!right.has(k))continue;
    seen.add(k);
    const here=left.get(k),there=right.get(k);
    merged.push(eq(here,item)?there:here);
  }
  return merged;
}

function mergeComments(b,l,r){
  const unchangedPrefix=list=>list.length>=b.length&&b.every((comment,i)=>eq(comment,list[i]));
  if(!unchangedPrefix(l)||!unchangedPrefix(r))return null;
  // 're' points to the index of its parent comment in the legacy UI.
  const shift=r.length-b.length;
  return [...r,...l.slice(b.length).map(c=>c.re>=b.length?{...c,re:c.re+shift}:c)];
}

export function mergeDocs(base,local,remote,choices={}){
  const conflicts=[];
  const result=new Map();
  function merge(path,b,l,r,mode){
    const field=path.at(-1);
    if(field==='views'&&path.includes('posts')&&Number.isSafeInteger(b)&&Number.isSafeInteger(l)&&Number.isSafeInteger(r)&&
       l===b+1&&r>b)return Math.min(Number.MAX_SAFE_INTEGER,l+r-b);
    if(eq(l,b))return r;
    if(eq(r,b)||eq(l,r))return l;
    if(field==='uploads'&&Array.isArray(l)&&Array.isArray(r)&&(b===undefined||Array.isArray(b))){
      // Both sides store the log the same way: whole records, or (newer data) a list of ids.
      const records=list=>list.every(plain), ids=list=>list.every(x=>typeof x==='string'&&x);
      if((records(l)&&records(r))||(ids(l)&&ids(r)))
        return mergeUploads(Array.isArray(b)?b:[],l,r);
    }
    if(Array.isArray(b)&&Array.isArray(l)&&Array.isArray(r)){
      const allowed=mode==='order'||orderedFields.has(field);
      const m=allowed?mergeOrdered(b,l,r):field==='comments'?mergeComments(b,l,r):null;
      if(m)return m;
    }
    if(field==='seq'&&[b,l,r].every(Number.isSafeInteger)&&l>=b&&r>=b)return Math.max(l,r);
    // The world a device is looking at is per-device view state; never let it block a sync.
    if(path.length===2&&path[0]==='root'&&field==='cur')
      return typeof l==='string'&&l?l:r===undefined?l:r;
    if(plain(l)&&plain(r)&&(plain(b)||b===undefined)&&mode!=='image'){
      return Object.fromEntries([...new Set([...Object.keys(l),...Object.keys(r)])].flatMap(k=>{
        const v=merge([...path,k],own(b||{},k),own(l,k),own(r,k));
        return v===undefined?[]:[[k,v]];
      }));
    }
    const id=key(path);
    if(choices[id]==='local')return l;
    if(choices[id]==='remote')return r;
    conflicts.push({id,path,local:l,remote:r});
    return l;
  }

  const keys=new Set([...base.keys(),...local.keys(),...remote.keys()]);
  // A world deletion must conflict with an edit of any record in that world.
  const worldGroups=new Map();
  for(const id of keys){
    const p=parts(id);
    if(p[0]!=='world')continue;
    if(!worldGroups.has(p[1]))worldGroups.set(p[1],[]);
    worldGroups.get(p[1]).push(id);
  }
  const resolvedWorlds=new Map();
  for(const [world,group] of worldGroups){
    const meta=key(['world',world]);
    if(!base.has(meta)||local.has(meta)===remote.has(meta))continue;
    const survivor=local.has(meta)?local:remote;
    if(group.every(k=>eq(base.get(k),survivor.get(k))))continue;
    const id=key(['world',world,'*']);
    if(!choices[id]){
      conflicts.push({id,path:['world',world,'세계관 삭제 / 수정'],local:local.get(meta),remote:remote.get(meta)});
    }
    resolvedWorlds.set(world,(choices[id]||'local')==='local'?local:remote);
  }
  for(const id of keys){
    const p=parts(id);
    const resolved=p[0]==='world'?resolvedWorlds.get(p[1]):null;
    const mode=p[0]==='image'?'image':p[0]==='worlds'||(p[0]==='world'&&p.length===3)?'order':'';
    const value=resolved?resolved.get(id):merge(p,base.get(id),local.get(id),remote.get(id),mode);
    if(value!==undefined)result.set(id,value);
  }

  // Reconcile the relationship collections with records that survived a delete/edit conflict.
  for(const [id,value] of result){
    const p=parts(id);
    if(!Array.isArray(value)||(p[0]!=='worlds'&&!(p[0]==='world'&&p.length===3)))continue;
    const prefix=p[0]==='worlds'?['world']:p;
    const membership=[...result.keys()].map(parts).filter(other=>
      other.length===prefix.length+1&&prefix.every((item,i)=>item===other[i])).map(x=>x.at(-1));
    const order=value.filter(x=>membership.includes(x));
    for(const entry of membership)if(!order.includes(entry))order.push(entry);
    result.set(id,order);
  }
  const worldOrder=key(['worlds']);
  if(result.get(worldOrder)?.length===0){
    const id=key(['worlds','last']);
    if(!choices[id])conflicts.push({id,path:['worlds','마지막 세계관 삭제'],local:local.get(worldOrder),remote:remote.get(worldOrder)});
    const chosen=choices[id]==='remote'?remote:local;
    for(const [k,value] of chosen){
      if(parts(k)[0]==='world'||k===worldOrder)result.set(k,value);
    }
  }

  const rootDoc=result.get(key(['root'])),worldIds=result.get(worldOrder);
  if(plain(rootDoc)&&Array.isArray(worldIds)&&worldIds.length&&!worldIds.includes(rootDoc.cur))
    result.set(key(['root']),{...rootDoc,cur:worldIds[0]});

  // Preserve an image if a surviving profile, channel, or edited post still refers to its ID.
  function keepReferenced(value){
    if(Array.isArray(value)){value.forEach(keepReferenced);return;}
    if(!plain(value))return;
    for(const [field,child] of Object.entries(value)){
      if(['img','pic','banner'].includes(field)&&typeof child==='string'&&child){
        const id=key(['image',child]);
        if(!result.has(id)){
          const asset=local.get(id)||remote.get(id)||base.get(id);
          if(asset)result.set(id,asset);
        }
      }else if(typeof child==='object')keepReferenced(child);
    }
  }
  for(const [k,value] of result)if(parts(k)[0]==='world')keepReferenced(value);
  return {docs:result,conflicts};
}

const imageMemo=new Map();
export async function describeImages(images){
  const available=new Map();
  for(const [id,data] of Object.entries(images)){
    let entry=imageMemo.get(id);
    if(entry?.data!==data){
      const match=typeof data==='string'&&data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=\r\n]+)$/i);
      if(!match||!assetTypes.test(match[1].toLowerCase()))throw Error('이전할 수 없는 이미지 형식 · '+id);
      const bytes=Uint8Array.from(atob(match[2]),x=>x.charCodeAt(0));
      entry={data,desc:{sha:await hash(bytes),mime:match[1].toLowerCase(),size:bytes.byteLength}};
      imageMemo.set(id,entry);
    }
    available.set(id,entry.desc);
  }
  for(const id of imageMemo.keys())if(!available.has(id))imageMemo.delete(id);
  return available;
}

export function bytesOf(src){
  return Uint8Array.from(atob(src.slice(src.indexOf(',')+1)),c=>c.charCodeAt(0));
}

export function dataUrl(bytes,mime){
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return 'data:'+mime+';base64,'+btoa(binary);
}
