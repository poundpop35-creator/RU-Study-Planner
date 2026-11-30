import {enclosedRegion} from './paper-region-fill.js?v=20261130-region';
self.onmessage=({data:{objects,at}})=>{try{self.postMessage({region:enclosedRegion(objects,at)});}catch(error){self.postMessage({error:error.message});}};
