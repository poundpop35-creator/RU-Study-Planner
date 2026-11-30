// Place at the last visible canvas cursor, not a fixed page coordinate.
// The cursor is captured before asynchronous file selection/upload.
export function paperPlacement(cursor,rect,viewport,width,height){
 const left=Math.max(rect.left,viewport.left),top=Math.max(rect.top,viewport.top),right=Math.min(rect.right,viewport.right),bottom=Math.min(rect.bottom,viewport.bottom);
 const visible=right>left&&bottom>top;
 const inside=visible&&cursor&&cursor.x>=left&&cursor.x<=right&&cursor.y>=top&&cursor.y<=bottom;
 const x=inside?cursor.x:visible?(left+right)/2:rect.left;
 const y=inside?cursor.y:visible?(top+bottom)/2:rect.top;
 return {x:Math.max(0,Math.min(width,(x-rect.left)/Math.max(1,rect.width)*width)),y:Math.max(0,Math.min(height,(y-rect.top)/Math.max(1,rect.height)*height))};
}
export function fitPlacement(anchor,w,h,width,height){
 return {x:Math.max(0,Math.min(Math.max(0,width-w),anchor.x)),y:Math.max(0,Math.min(Math.max(0,height-h),anchor.y))};
}
