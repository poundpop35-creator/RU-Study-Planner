import {snapshotDigest} from './sync-receipt.js?v=20261129-clear-sync';
import {samePaperValue} from './paper-core.js?v=20261130-region';
const meta=(obj,key)=>Object.fromEntries(Object.entries(obj).filter(([k])=>k!==key));
// Keep only fingerprints of the last confirmed cloud state in the checkpoint.
// A stale client can reconcile disjoint changes without storing a second copy.
export async function workspaceBaseline(payload,revision){
 const notes=payload.notebook.notes;
 const [workspace,notebook,...hashes]=await Promise.all([
  snapshotDigest(meta(payload,'notebook')),snapshotDigest(meta(payload.notebook,'notes')),
  ...notes.map(n=>snapshotDigest(n))
 ]);
 if(!workspace||!notebook||hashes.some(h=>!h))return null;
 return {revision,workspace,notebook,order:notes.map(n=>n.id),notes:Object.fromEntries(notes.map((n,i)=>[n.id,hashes[i]]))};
}
export function validBaseline(v,revision){
 const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 return !!v&&v.revision===revision&&hash(v.workspace)&&hash(v.notebook)&&Array.isArray(v.order)&&v.order.length<=500&&new Set(v.order).size===v.order.length&&v.notes&&v.order.every(id=>typeof id==='string'&&Object.hasOwn(v.notes,id)&&hash(v.notes[id]))&&Object.keys(v.notes).length===v.order.length;
}
export async function rebaseWorkspace(base,local,remote,revision){
 if(!base)return null;
 const [l,r]=await Promise.all([workspaceBaseline(local,revision),workspaceBaseline(remote,revision)]);
 if(!l||!r)return null;
 const select=(b,a,c)=>samePaperValue(a,c)||samePaperValue(b,c)?'local':samePaperValue(b,a)?'remote':null;
 const w=select(base.workspace,l.workspace,r.workspace),n=select(base.notebook,l.notebook,r.notebook),order=select(base.order,l.order,r.order);
 if(!w||!n||!order)return null;
 const localNotes=new Map(local.notebook.notes.map(x=>[x.id,x])),remoteNotes=new Map(remote.notebook.notes.map(x=>[x.id,x]));
 const noteHashes=(m,id)=>Object.hasOwn(m.notes,id)?m.notes[id]:undefined;
 const chosen=new Map();
 for(const id of new Set([...base.order,...l.order,...r.order])){
  const side=select(noteHashes(base,id),noteHashes(l,id),noteHashes(r,id));
  if(!side)return null;
  const note=(side==='local'?localNotes:remoteNotes).get(id);
  if(note)chosen.set(id,note);
 }
 const ids=(order==='local'?l:r).order;
 if(ids.length!==chosen.size||ids.some(id=>!chosen.has(id)))return null;
 return {payload:{...meta(w==='local'?local:remote,'notebook'),notebook:{...meta(n==='local'?local.notebook:remote.notebook,'notes'),notes:ids.map(id=>chosen.get(id))}},baseline:r};
}
