import test from 'node:test';
import assert from 'node:assert/strict';
import {enclosedRegion,regionContains} from '../dist/paper-region-fill.js';
import {strokeObject,emptyPage,validatePaper,scaleGroupObject} from '../dist/paper-core.js';
import {objectSVG} from '../dist/paper-render.js';
import {makeShape} from '../dist/paper-shapes.js';
const line=(p)=>strokeObject(p.map(([x,y])=>[x,y,.5]),{tool:'pen',tip:'fine',width:3,color:'#ff0000'});
const box=[line([[0,0],[100,0]]),line([[100,0],[100,100]]),line([[100,100],[0,100]]),line([[0,100],[0,0]])];
const region=(objects,at)=>{const r=enclosedRegion(objects,at,{maxRadius:384});return r&&{...r,id:'fill',type:'region',color:'#0000ff',opacity:.6};};
test('four independent strokes and an interior divider fill only the tapped side',()=>{
 const a=region([...box,line([[50,0],[50,100]])],{x:20,y:50});assert.ok(a);assert.ok(regionContains(a,{x:20,y:50}));assert.equal(regionContains(a,{x:80,y:50}),false);
});
test('irregular overlapping heart endpoints and small gaps close without flooding outside',()=>{
 const heart=line([[10,40],[0,20],[12,4],[30,7],[40,25],[54,4],[73,4],[84,20],[78,42],[40,85],[10,40],[5,32]]);
 assert.ok(region([heart],{x:40,y:45}));
 const gap=[...box.slice(0,3),line([[0,100],[0,5]])];assert.ok(region(gap,{x:40,y:40}));
 const open=[...box.slice(0,3),line([[0,100],[0,25]])];assert.equal(region(open,{x:40,y:40}),null);
 assert.equal(region(box,{x:120,y:50}),null);
});
test('nested closed boundaries retain holes and survive validation, move, scale and SVG',()=>{
 const inner=makeShape('inside','circle',{x:30,y:30},{x:70,y:70},'#222222',3);
 const o=region([...box,inner],{x:10,y:10});assert.ok(o);assert.ok(o.contours.length>=2);assert.equal(regionContains(o,{x:50,y:50}),false);
 const p=emptyPage();p.objects=[...box,inner,o];const saved=validatePaper({version:1,pages:[p]}).pages[0].objects.at(-1);
 assert.deepEqual(saved,o);assert.match(objectSVG(saved),/fill-rule="evenodd"/);
 assert.ok(regionContains(scaleGroupObject(o,{x:0,y:0},2),{x:20,y:20}));
});
test('self-intersecting ink fills one lobe rather than the entire outline',()=>{
 const o=line([[0,0],[80,80],[0,80],[80,0],[0,0]]);
 const a=region([o],{x:40,y:12});assert.ok(a);assert.equal(regionContains(a,{x:40,y:68}),false);
});

import {createStudySpace} from '../dist/study-space.js';
import {newNote} from '../dist/notebook-core.js';
import {freshState} from '../dist/core.js';
import {notebookHistory} from '../dist/paper-page-history.js';
import {cloudFixture,memoryStorage,imageCache,settingsFetcher} from './cloud-fixture.js';
test('the same enclosed area tapped at different coordinates yields the same geometry',()=>{
 const a=region(box,{x:20,y:20}),b=region(box,{x:60,y:65});assert.ok(a&&b);assert.deepEqual(a,b);
});
test('region fills persist to a second device and support undo and redo',async()=>{
 const o=region(box,{x:40,y:40}),before=validatePaper({version:1,pages:[{...emptyPage(),objects:box}]}).pages[0];
 const after=validatePaper({version:1,pages:[{...before,objects:[...before.objects,o]}]}).pages[0];
 const h=notebookHistory();h.record(before,after,0);let current=[after];h.apply(current,true,p=>{current=p;return true;});assert.deepEqual(current,[before]);h.apply(current,false,p=>{current=p;return true;});assert.deepEqual(current,[after]);
 const c=cloudFixture(),make=()=>createStudySpace({storage:memoryStorage(),progress:freshState(),clientFactory:()=>c.client,imageStore:imageCache(),settingsFetcher});
 const a=make(),b=make();try{await a.init();a.saveNotebook({version:1,notes:[{...newNote({id:'region-note',title:'Fill'}),paper:{version:1,pages:[after]}}]});await a.flush();await b.init();assert.deepEqual(b.notebook().notes[0].paper.pages[0].objects.at(-1),o);}finally{a.dispose();b.dispose();}
});
