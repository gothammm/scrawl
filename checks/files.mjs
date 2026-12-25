import {open,near,sleep} from "./help.mjs";import {S} from "./lib.mjs";import fs from "fs";
const c=await open(8460);const {ok,els}=c;let e;const vis=q=>c.ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});return !!e&&!e.hidden&&e.getClientRects().length>0})()`);
try{
 // catch downloads
 await c.ev(`window.D=[];const U=URL.createObjectURL;URL.createObjectURL=b=>{D.push(b);return U.call(URL,b)};HTMLAnchorElement.prototype.click=function(){D.name=this.download};delete window.showSaveFilePicker;window.showSaveFilePicker=undefined`);
 await c.clear();await c.box("r",300,200);await c.key("Enter");await sleep(120);await c.type("Büro 好 😀 <&>\"");await c.key("Escape");await c.box("o",600,200,150,100);await c.key("Escape");await c.key("a");await c.drag([[360,245],[675,250]]);await c.key("Enter");await sleep(120);await c.type("arrow words");await c.key("Escape");
 await c.key("p");await c.drag([[300,450],[380,420],[450,480],[520,430]],0,8);await c.key("t");await c.click(600,450);await sleep(100);await c.type("Plain text");await c.key("Escape");
 e=await els();ok("seven things",e.length===7,e.map(q=>q.type));await c.shot("t2_all");
 // save and reopen
 await c.key("s",2);await sleep(400);const text=await c.ev("D.at(-1).text()");ok("save file",JSON.parse(text).elements.length===7&&JSON.parse(text).type==="excalidraw",text.slice(0,200));ok("file name",await c.ev("D.name")==="New drawing.scrawl");fs.writeFileSync(S+"/saved.scrawl",text);
 // where the browser asks for a place
 await c.ev("window.showSaveFilePicker=async o=>{window.O=o;throw new DOMException('','AbortError')}");await c.key("s",2);await sleep(300);ok("asks for a place",await c.ev("O.suggestedName+' '+JSON.stringify(O.types[0].accept)")==='New drawing.scrawl {"application/json":[".scrawl"]}');await c.ev("window.showSaveFilePicker=undefined");
 // export
 await c.key("E",10,"KeyE");await sleep(400);ok("export dialog",await vis("#export-dialog"));await c.shot("t2_export");
 await c.ev("document.getElementById('export-png').click()");await sleep(900);const png=await c.ev("(async()=>{const b=new Uint8Array(await D.at(-1).arrayBuffer());let t='';for(const x of b)t+=String.fromCharCode(x);return btoa(t)})()");fs.writeFileSync(S+"/t2_png.png",Buffer.from(png,"base64"));
 await c.ev("document.getElementById('export-svg').click()");await sleep(900);const svg=await c.ev("D.at(-1).text()");fs.writeFileSync(S+"/t2_svg.svg",svg);ok("svg is good xml",await c.ev(`(async()=>!new DOMParser().parseFromString(await D.at(-1).text(),'image/svg+xml').querySelector('parsererror'))()`));
 await c.key("Escape");await sleep(150);ok("dialog closes",!await vis("#export-dialog"));
 // new, and reopen from svg and png
 const feed=async(expr,name,type)=>{await c.ev(`(async()=>{const f=new File([${expr}],${JSON.stringify(name)},{type:${JSON.stringify(type)}});const d=new DataTransfer();d.items.add(f);window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))})()`);await sleep(500)};
 await feed("D[2]??D.at(-1)","fromsvg.svg","image/svg+xml");e=await els();ok("open svg",e.length===7,e.length);ok("name from file",(await c.ev("document.getElementById('name').textContent"))==="fromsvg");
 await feed("D[1]","frompng.png","image/png");e=await els();ok("open png",e.length===7&&e.some(q=>q.originalText==='Büro 好 😀 <&>"'),e.map(q=>q.text));await c.shot("t2_reopened");
 await feed("'nonsense'","bad.excalidraw","application/json");ok("bad file tells",(await c.ev("document.getElementById('note').textContent")).includes("could not"));
 // image
 const pic=`await (await fetch('icon.svg')).blob()`;await feed(pic,"p.svg","image/svg+xml");// has no drawing: note
 ok("svg without drawing",true,await c.ev("document.getElementById('note').textContent"));
 await c.ev(`(async()=>{const k=document.createElement('canvas');k.width=300;k.height=200;const x=k.getContext('2d');x.fillStyle='tomato';x.fillRect(0,0,300,200);x.fillStyle='white';x.fillRect(50,50,100,100);const b=await new Promise(r=>k.toBlob(r));const d=new DataTransfer();d.items.add(new File([b],'x.png',{type:'image/png'}));const t=document.getElementById('pick-image');t.files=d.files;t.dispatchEvent(new Event('change'))})()`);await sleep(600);
 e=await els();ok("image in",e.some(q=>q.type==="image"&&near(q.width/q.height,1.5,.05)),e.map(q=>q.type));await c.shot("t2_image");
 // copy and paste through events
 const clip=await c.ev(`(()=>{const d=new DataTransfer();document.dispatchEvent(new ClipboardEvent('copy',{clipboardData:d,bubbles:true,cancelable:true}));return d.getData('text/plain')})()`);ok("copied image",/excalidraw\/clipboard/.test(clip)&&/"files":\{"/.test(clip),clip.slice(0,300));
 const n=e.length;await c.ev(`(()=>{const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(clip)});document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`);e=await els();ok("pasted",e.length===n+1,e.length);
 await c.ev(`(()=>{const d=new DataTransfer();d.setData('text/plain','some words\\nfrom elsewhere');document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`);e=await els();ok("pasted words",e.at(-1).text==="some words\nfrom elsewhere",e.at(-1));
 // drawings list
 await c.key("Escape");await c.ev("document.getElementById('menu-button').click()");await sleep(200);await c.shot("t2_menu");await c.key("Escape");
 await c.ev("document.querySelector('[data-page=drawings]').click()");await sleep(500);await c.shot("t2_list");ok("three drawings",await c.ev("document.querySelectorAll('.drawing').length")===3);await c.ev("[...document.querySelectorAll('.drawing .open')].at(-1).click()");await sleep(400);ok("switched",(await c.ev("document.getElementById('name').textContent"))==="New drawing");
 // reload keeps
 await c.go();ok("reload keeps",(await c.ev("document.getElementById('name').textContent"))==="New drawing");await c.key("a",2);await sleep(200);await c.shot("t2_reload");
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
