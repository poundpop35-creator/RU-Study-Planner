// Incremental upload: unchanged notes never leave the client in the save request.
import {samePaperValue} from './paper-core.js?v=20261130-region';
const without=(obj,key)=>Object.fromEntries(Object.entries(obj).filter(([k])=>k!==key));
export function workspacePatch(base,next){
 const old=new Map(base.notebook.notes.map(n=>[n.id,n]));
 const before=without(base,'notebook'),after=without(next,'notebook');
 const oldMeta=without(base.notebook,'notes'),newMeta=without(next.notebook,'notes');
 return {
  version:1,
  order:next.notebook.notes.map(n=>n.id),
  upserts:next.notebook.notes.filter(n=>!old.has(n.id)||!samePaperValue(old.get(n.id),n)),
  ...(!samePaperValue(before,after)?{workspace:after}:{}),
  ...(!samePaperValue(oldMeta,newMeta)?{notebook:newMeta}:{})
 };
}
