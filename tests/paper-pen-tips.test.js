import test from 'node:test';
import assert from 'node:assert/strict';
import {PEN_TIPS,tipSettings} from '../dist/paper-pen-tips.js';
import {strokeObject,validatePaper} from '../dist/paper-core.js';
import {objectSVG} from '../dist/paper-render.js';
test('all five tips survive validation and render distinctly',()=>{
 const strokes=Object.keys(PEN_TIPS).map(tip=>strokeObject([[20,20,.2],[70,30,.9],[100,20,.5]],{tip,tool:tip==='chisel'?'highlight':'pen',...tipSettings(tip)}));
 const paper=validatePaper({version:1,pages:[{id:'p',template:'plain',objects:strokes}]});
 assert.equal(paper.pages[0].objects.length,5);
 for(const o of paper.pages[0].objects){assert.match(objectSVG(o),new RegExp('data-pen-tip="'+o.tip+'"'));assert.equal(o.opacity,PEN_TIPS[o.tip].opacity);}
 assert.match(objectSVG(strokes[1]),/stroke-dasharray/);assert.match(objectSVG(strokes[2]),/opacity="0.3"/);
 assert.equal(new Set(strokes.map(o=>objectSVG({...o,id:'same'}))).size,5);
 const old=strokeObject([[20,20,.5],[40,40,.5]],{tool:'highlight',width:12,color:'#f5cc55'});
 assert.match(objectSVG(old),/stroke-linecap="round"/);
 assert.equal(validatePaper({version:1,pages:[{id:'p',template:'plain',objects:[old]}]}).pages[0].objects[0].tip,undefined);
 assert.throws(()=>validatePaper({version:1,pages:[{id:'p',template:'plain',objects:[{...old,tip:'bad'}]}]}));
});

test('fine handwriting has a rounded continuous centerline and stable width across pressure changes',()=>{
 const style={tip:'fine',tool:'pen',width:3,color:'#ff0000',opacity:1};
 const samples=[[10,10,.1],[12,10,.95],[12,12,.2],[10,12,.9],[10,10,.15]];
 const a=strokeObject(samples,style),b=strokeObject(samples.map(([x,y])=>[x,y,.5]),style);
 const markup=objectSVG({...a,id:'same'});assert.equal(markup,objectSVG({...b,id:'same'}));
 assert.match(markup,/Q/);assert.match(markup,/stroke-width="3"/);assert.match(markup,/stroke-linecap="round" stroke-linejoin="round"/);
 assert.match(objectSVG(strokeObject([[10,10,.2]],style)),/<circle[^>]*r="1.5"/);
 const short=objectSVG(strokeObject([[10,10,.1],[11,10,.9]],style));
 assert.match(short,/d="M10,10 L11,10"/);
 const brush={...a,tip:'brush'};assert.notEqual(objectSVG(brush),objectSVG({...b,tip:'brush',id:brush.id}));
});
