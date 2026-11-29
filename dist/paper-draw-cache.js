// Separate settled artwork from transient selection outlines. SVG nodes for
// handwriting, text and photos stay mounted when only selection changes.
export function createPaperDrawCache(svg){
 const ns='http://www.w3.org/2000/svg',doc=svg.ownerDocument;
 const artwork=doc.createElementNS(ns,'g'),overlay=doc.createElementNS(ns,'g');
 artwork.setAttribute('data-paper-artwork','');overlay.setAttribute('data-paper-overlay','');
 svg.append(artwork,overlay);
 let previousArt=null,previousOverlay=null;
 return {render(art,decorations){
  svg.querySelector('[data-live-ink]')?.remove();
  if(previousArt!==art){artwork.innerHTML=art;previousArt=art;}
  if(previousOverlay!==decorations){overlay.innerHTML=decorations;previousOverlay=decorations;}
 }};
}
