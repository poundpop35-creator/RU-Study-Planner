import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceBaseline,rebaseWorkspace} from '../dist/workspace-rebase.js';
import {newNote} from '../dist/notebook-core.js';
import {paperFor,strokeObject} from '../dist/paper-core.js';

test('concurrent typing and ink in the same note survive a rebase and a recovered baseline',async()=>{
 const note=newNote({id:'same-note',text:'old text'});
 const state={version:1,progress:{},notebook:{version:1,notes:[note]}};
 const base=await workspaceBaseline(state,1),a=structuredClone(state),b=structuredClone(state);
 const local=a.notebook.notes[0],remote=b.notebook.notes[0];
 local.paper=paperFor(note);remote.paper=paperFor(note);
 local.paper.pages[0].objects[0].text='typed on desktop';
 const stroke=strokeObject([[0,0,.5],[20,30,.6]],{color:'#123456',tool:'pen',width:3});
 remote.paper.pages[0].objects.push(stroke);
 for(const checkpoint of [base,structuredClone(base)]){
  const result=await rebaseWorkspace(checkpoint,a,b,2,async()=>note);
  const objects=result.payload.notebook.notes[0].paper.pages[0].objects;
  assert.equal(objects[0].text,'typed on desktop');assert.deepEqual(objects.find(o=>o.id===stroke.id),stroke);
 }
 remote.paper.pages[0].objects[0].text='different edit to the same text';
 assert.equal(await rebaseWorkspace(base,a,b,2),null);
});
