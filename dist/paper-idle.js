export const PAPER_IDLE_MS=3000;
// Clock based: no expensive work can be triggered by short pauses inside a
// word, while dragging, or by release of one of two simultaneous pointers.
export function paperIdle({now=()=>Date.now(),active=()=>false,delay=PAPER_IDLE_MS}={}){
 let last=-Infinity;
 return {touch(){last=now();},ready(){return !active()&&now()-last>=delay;}};
}
