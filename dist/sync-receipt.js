// A small receipt survives a reload after a committed request loses its reply.
// Canonical object key order is necessary because JSONB may reorder keys.
export async function snapshotDigest(value){
 if(!globalThis.crypto?.subtle)return null;
 const ordered=JSON.stringify(value,(_k,v)=>{
  if(v&&typeof v==='object'&&!Array.isArray(v))return Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]]));
  return v;
 });
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ordered));
 return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export function receiptStore(storage,key){
 return {read(){try{const x=JSON.parse(storage.getItem(key)||'null');return x&&Number.isSafeInteger(x.revision)&&x.revision>=0&&/^[0-9a-f]{64}$/.test(x.hash)?x:null;}catch{return null;}},
  write(x){try{storage.setItem(key,JSON.stringify(x));}catch{}},
  clear(){try{storage.removeItem?.(key);if(!storage.removeItem)storage.setItem(key,'null');}catch{}}
 };
}
