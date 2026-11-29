// Separate settled artwork from transient selection outlines. SVG nodes for
// handwriting, text and photos stay mounted when only selection changes.
export function createPaperDrawCache(svg){
 const ns='http://www.w3.org/2000/svg',doc=svg.ownerDocument;
 const artwork=doc.createElementNS(ns,'g'),overlay=doc.createElementNS(ns,'g');
 artwork.setAttribute('data-paper-artwork','');overlay.setAttribute('data-paper-overlay','');
 svg.append(artwork,overlay);
 let previousArt=null,previousOverlay=null,moved=[],background=null,previousBackground=null;
 function reset(){for(const node of moved)node.removeAttribute('transform');moved=[];}
 return {patch(expected,next,updates){
  if(previousArt!==expected)return false;
  const nodes=new Map([...artwork.querySelectorAll('[data-paper-item]')].map(n=>[n.getAttribute('data-paper-item'),n]));
  if(updates.some(u=>!nodes.has(u.id)))return false;
  reset();
  for(const u of updates)nodes.get(u.id).innerHTML=u.markup;
  previousArt=next;return true;
 },append(expected,markup){if(previousArt!==expected||moved.length)return false;if(markup)artwork.insertAdjacentHTML('beforeend',markup);previousArt+=markup;return true;},translate(ids,{x,y}){for(const node of artwork.querySelectorAll('[data-paper-item]'))if(ids.has(node.getAttribute('data-paper-item'))){node.setAttribute('transform',`translate(${x} ${y})`);moved.push(node);}},render(art,decorations,back){
  reset();
  if(back!==undefined&&back!==previousBackground){if(!background){background=doc.createElementNS(ns,'g');background.setAttribute('data-paper-background','');svg.insertBefore(background,artwork);}background.innerHTML=back;previousBackground=back;}
  svg.querySelector('[data-live-ink]')?.remove();
  if(previousArt!==art){artwork.innerHTML=art;previousArt=art;}
  if(previousOverlay!==decorations){overlay.innerHTML=decorations;previousOverlay=decorations;}
 }};
}
