// Nothing that was drawn may get lost, whatever goes wrong while it is kept.
import {open,sleep} from "./help.mjs";
const c=await open(8520);const {ok}=c;
const text=q=>c.ev(`document.querySelector(${JSON.stringify(q)}).textContent`),press=q=>c.ev(`document.querySelector(${JSON.stringify(q)}).click()`),off=q=>c.ev(`document.querySelector(${JSON.stringify(q)}).disabled`);
const undo="#bottom [data-do=undo]",redo="#bottom [data-do=redo]";
const all=store=>c.ev(`new Promise(r=>{const q=indexedDB.open('scrawl',1);q.onsuccess=()=>{const g=q.result.transaction('${store}').objectStore('${store}').getAll();g.onsuccess=()=>{q.result.close();r(g.result)}}})`);
const words=async()=>(await c.els()).map(e=>e.originalText??e.type);
// Lets the browser refuse to keep things: always with true, or the one with this number.
const refuse=(store,when)=>c.ev(`(()=>{const p=IDBObjectStore.prototype;window.PUT??=p.put;let n=0;p.put=function(v){if(this.name==='${store}'&&(${when}===true||++n===${when}))throw new DOMException('full','QuotaExceededError');return PUT.call(this,v)}})()`);
const feed=async(data,name)=>{await c.ev(`(()=>{const d=new DataTransfer();d.items.add(new File([${JSON.stringify(JSON.stringify(data))}],${JSON.stringify(name)}));dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))})()`);await sleep(700)};
const box={type:"rectangle",id:"a",x:0,y:0,width:50,height:50,strokeColor:"#000000"},library=(items,files)=>({libraryItems:items.map(elements=>({elements})),files});
let e;
try{
 // Words that are written slowly, so that their letters are measured in between.
 await c.key("t");await c.click(700,400);await sleep(150);for(const l of "hey quick fox"){await c.type(l);await sleep(120)}await sleep(450);await c.key("Escape");
 e=await words();ok("words are kept",e[0]==="hey quick fox",e);await press(undo);e=await words();ok("undo takes them away whole",e.length===0,e);await press(redo);e=await words();ok("redo brings them back",e[0]==="hey quick fox",e);
 // A drawing that cannot be read.
 const bad='{"elements":[CUT',still=async()=>(await all("drawings")).find(d=>d.id==="bad").text===bad;
 await c.ev(`new Promise(r=>{const q=indexedDB.open('scrawl',1);q.onsuccess=()=>{const t=q.result.transaction('drawings','readwrite');t.objectStore('drawings').put({id:'bad',name:'Cut',time:1,text:'${bad}',picture:''});t.oncomplete=()=>{q.result.close();r()}}})`);
 await press("[data-page=drawings]");await sleep(400);await c.ev("[...document.querySelectorAll('.drawing')].find(d=>d.textContent.includes('Cut')).querySelector('.open').click()");await sleep(300);ok("tells that it cannot be read",(await text("#note")).includes("could not be read"));
 await c.box("o",700,500);e=await words();ok("the open drawing goes on",e.length===2,e);ok("the other is left as it was",await still());
 // After the page has kept its own on the way out.
 await c.ev("addEventListener('pagehide',()=>localStorage.setItem('scrawl:last','\"bad\"'))");await c.go();await c.box("r",700,300);e=await words();ok("also when it was open last",await still()&&e.length===1,e);
 // No room on the device.
 await refuse("drawings",true);await c.box("d",900,300);await sleep(700);ok("tells that it is not saved",await text("#state")==="Not saved");
 await press("[data-page=new]");await sleep(300);ok("asks before it is lost",await c.ev("document.getElementById('question').open"));await press("#question-no");await sleep(100);
 await refuse("drawings",0);await sleep(5300);e=await words();ok("tries again by itself",e.length===2&&await text("#state")==="",e);
 // A library that does not fit.
 await refuse("library",2);await feed(library([[box],[box],[box]]),"l.excalidrawlib");ok("tells how much was kept",(await text("#note")).startsWith("Only 1 of 3"),await text("#note"));ok("undo is still there",!await off(undo));
 await c.box("o",900,500);e=await words();ok("what is drawn next is kept",e.length===3,e);await refuse("library",0);
 const dataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
 await feed(library([[{...box,type:"image",fileId:"pic"}]],{pic:{id:"pic",mimeType:"image/png",dataURL}}),"m.excalidrawlib");ok("two in the library",(await all("library")).length===2);
 await c.ev("window.D=[];const U=URL.createObjectURL;URL.createObjectURL=b=>{D.push(b);return U.call(URL,b)};HTMLAnchorElement.prototype.click=function(){}");await press("#library-save");const kept=JSON.parse(await c.ev("D.at(-1).text()"));ok("a library file has its images",kept.files?.pic?.dataURL===dataURL,Object.keys(kept));
 // Both buttons of the mouse.
 await c.key("r");const m=(type,x,y,button,buttons)=>c.cmd("Input.dispatchMouseEvent",{type,x,y,button,buttons,clickCount:1});
 await m("mousePressed",500,600,"left",1);await m("mouseMoved",600,700,"left",1);await m("mousePressed",600,700,"right",3);await m("mouseReleased",600,700,"left",2);await m("mouseReleased",600,700,"right",0);await c.key("Escape");await c.key("Escape");
 const n=(await words()).length;await c.box("d",300,600);e=await words();ok("drawing goes on after both buttons",e.length===n+1,e);
 // More than there is room for.
 await feed({elements:Array.from({length:5004},(_,i)=>({...box,id:"e"+i,x:i%70*60,y:Math.floor(i/70)*60}))},"big.excalidraw");ok("tells what was left out",(await text("#note")).includes("4 of its shapes"),await text("#note"));
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
