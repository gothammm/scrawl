// Takes the pictures in README.md again, from docs/example.excalidraw: node checks/pictures.mjs
import {open,sleep} from "./help.mjs";import fs from "fs";import path from "path";
const docs=path.join(import.meta.dirname,"../docs"),example=fs.readFileSync(path.join(docs,"example.excalidraw"),"utf8");
async function take(port,W,H,light,mobile,work){
 const c=await open(port,W,H,light,mobile,2);
 try{
  await c.cmd("Emulation.setScrollbarsHidden",{hidden:true});
  await c.ev(`(()=>{const d=new DataTransfer();d.items.add(new File([${JSON.stringify(example)}],'Allotment.excalidraw'));dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))})()`);await sleep(900);await c.key("Escape");await c.act("zoom-fit");await sleep(300);
  await work(c,async(name,clip)=>{await sleep(300);fs.writeFileSync(path.join(docs,name+".png"),Buffer.from((await c.cmd("Page.captureScreenshot",{format:"png",clip})).data,"base64"))});
 }finally{console.log(W+"x"+H,"page errors",c.bad.length);await c.stop()}
 return c}
// Where a place in the example is on the screen: the whole of it is in the middle.
const place=async(c,x,y)=>{const z=parseInt(await c.ev("document.getElementById('zoom').textContent"))/100;return [720+(x-450)*z,430+(y-260)*z]};
const all=await Promise.all([
 take(8600,1440,860,true,false,async(c,shot)=>{await c.click(...await place(c,75,85));await shot("board");await c.key("Escape");await c.ev("document.querySelector('[data-page=export]').click()");await sleep(300);const b=await c.ev("(({x,y,width,height})=>({x,y,width,height,scale:1}))(document.getElementById('export-dialog').getBoundingClientRect())");await shot("export",b)}),
 take(8610,1440,860,false,false,async(c,shot)=>{await c.click(...await place(c,75,85));await shot("dark")}),
 take(8620,390,844,true,true,async(c,shot)=>shot("phone")),
]);
all.forEach(c=>c.end(0));
