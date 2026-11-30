import {sessionSections,contentBottom} from './course-notebook.js';
import {validatePaper,toContinuousPaper,PAGE_H} from './paper-core.js';

function section(book,route){
 const master=book.notes.find(n=>n.id===route.id);
 const headings=sessionSections(master?.paper);
 const index=headings.findIndex(h=>h.id===route.sectionId);
 if(index<0)throw Error('ไม่พบหัวข้อครั้งเรียน');
 const heading=headings[index],end=headings[index+1]?.y??Infinity;
 const page=master.paper.pages[0],start=heading.y;
 const objects=page.objects.filter(o=>o.id!==heading.id&&o.y>=start&&o.y<end)
  .map(o=>({...o,y:o.y-start}));
 const id=route.sectionId;
 const source=book.notes.find(n=>'lesson-section-source-'+n.id===id);
 const paper={version:2,pages:[{id:page.id,template:page.template,height:Math.max(PAGE_H,Math.ceil(contentBottom(objects)+48)),objects}]};
 const note={...(source||master),id,title:source?.title||heading.text,paper,files:master.files};
 return {master,note,start,end,heading};
}

export function sessionView(space,route){
 if(!route.sectionId)return {space,id:route.id};
 const id=route.sectionId;
 const scoped=Object.create(space);
 let previousBook,projectedBook;
 scoped.notebook=()=>{
  const book=space.notebook();
  if(book!==previousBook){
   projectedBook={...book,notes:[...book.notes,section(book,route).note]};
   previousBook=book;
  }
  return projectedBook;
 };
 scoped.saveNotebook=edited=>{
  const original=space.notebook();
  // Only the master and linked source receive edits at a session checkpoint.
  const book={...original,notes:original.notes.map(n=>{
   if(n.id===route.id){
    const paper=n.paper,page=paper.pages[0];
    return {...n,paper:{...paper,pages:[{...page,objects:page.objects.map(o=>
     o.id===route.sectionId?{...o}:o)}]}};
   }
   return 'lesson-section-source-'+n.id===id?{...n}:n;
  })};
  const {master,note,start,end,heading}=section(book,route);
  const updated=edited.notes.find(n=>n.id===id);
  const page=master.paper.pages[0];
  const local=toContinuousPaper(updated.paper).pages[0];
  const objects=local.objects.map(o=>({...o,y:start+Math.max(0,o.y)}));
  const shift=Math.max(0,contentBottom(objects)+48-end);
  const oldIds=new Set(note.paper.pages[0].objects.map(o=>o.id));
  page.objects=page.objects.filter(o=>!oldIds.has(o.id))
   .map(o=>o.y>=end?{...o,y:o.y+shift}:o);
  page.objects.push(...objects);
  page.height=Math.max(page.height||PAGE_H,Math.ceil(contentBottom(page.objects)+48));
  master.paper=validatePaper(master.paper);
  master.files=updated.files;master.updatedAt=updated.updatedAt;
  const source=book.notes.find(n=>'lesson-section-source-'+n.id===id);
  if(source)for(const key of ['title','tags','question','answer'])source[key]=updated[key];
  if(updated.title!==note.title)heading.text=updated.title;
  space.saveNotebook(book);
 };
 return {space:scoped,id};
}
