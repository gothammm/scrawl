import {open,near,sleep} from "./help.mjs";
const c=await open(8510);const {ok,els}=c;let e;
try{
 // a file as Excalidraw writes it, with older and odd parts
 const base=(o)=>({angle:0,strokeColor:"#1e1e1e",backgroundColor:"transparent",fillStyle:"solid",strokeWidth:2,strokeStyle:"solid",roughness:1,opacity:100,groupIds:[],frameId:null,roundness:null,seed:1,version:3,versionNonce:5,isDeleted:false,boundElements:null,updated:1,link:null,locked:false,...o});
 const file={type:"excalidraw",version:2,source:"https://excalidraw.com",elements:[
  base({id:"A",type:"rectangle",x:100,y:100,width:200,height:100,roundness:{type:3},backgroundColor:"#ffc9c9",boundElements:[{type:"text",id:"T"},{type:"arrow",id:"R"}]}),
  base({id:"T",type:"text",x:150,y:137,width:100,height:25,text:"In a box",originalText:"In a box",fontSize:20,fontFamily:5,textAlign:"center",verticalAlign:"middle",containerId:"A",lineHeight:1.25,autoResize:true}),
  base({id:"B",type:"diamond",x:500,y:90,width:160,height:120,backgroundColor:"#a5d8ff",fillStyle:"cross-hatch",boundElements:[{type:"arrow",id:"R"}]}),
  base({id:"R",type:"arrow",x:305,y:150,width:190,height:0,points:[[0,0],[190,0]],startBinding:{elementId:"A",focus:0,gap:5},endBinding:{elementId:"B",focus:0,gap:5},startArrowhead:null,endArrowhead:"triangle",elbowed:false}),
  base({id:"L",type:"line",x:100,y:300,width:200,height:100,points:[[0,0],[100,100],[200,0],[0,0]],backgroundColor:"#b2f2bb",roundness:{type:2}}),
  base({id:"F",type:"frame",x:400,y:280,width:300,height:200,name:"My frame"}),
  base({id:"E",type:"ellipse",x:450,y:320,width:100,height:100,frameId:"F",angle:.5,strokeStyle:"dashed"}),
  base({id:"P",type:"freedraw",x:100,y:480,width:200,height:50,points:[[0,0],[40,30],[90,5],[150,45],[200,20]],pressures:[],simulatePressure:true}),
  base({id:"C",type:"text",x:760,y:100,width:200,height:60,text:"let x = 1;\nreturn x",originalText:"let x = 1;\nreturn x",fontSize:20,fontFamily:3,textAlign:"left",verticalAlign:"top",containerId:null}),
  base({id:"X",type:"embeddable",x:760,y:300,width:200,height:100,link:"https://example.org"}),
  base({id:"D",type:"rectangle",x:0,y:0,width:900,height:900,isDeleted:true}),
  base({id:"W",type:"rectangle",x:null,y:"zz",width:1e999,height:-50})],appState:{viewBackgroundColor:"#fffce8",gridSize:20},files:{}};
 await c.ev(`(()=>{const d=new DataTransfer();d.items.add(new File([${JSON.stringify(JSON.stringify(file))}],'real.excalidraw'));window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}))})()`);await sleep(700);
 e=await els();const by=t=>e.filter(q=>q.type===t);console.log(e.map(q=>q.type).join());ok("paper",(await c.file()).appState.viewBackgroundColor==="#fffce8");
 ok("deleted left out",!e.some(q=>q.width===900));ok("numbers all good",e.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.width)),e.map(q=>[q.x,q.width]));ok("label",by("text").some(t=>t.containerId===by("rectangle")[0].id));ok("tied",by("arrow")[0].startBinding?.elementId===by("rectangle")[0].id&&by("arrow")[0].endArrowhead==="triangle",by("arrow")[0]);ok("frame name",by("frame")[0]?.name==="My frame");await c.shot("t6_file");
 // two windows
 const t=await fetch("http://127.0.0.1:8511/json/new?"+c.url,{method:"PUT"}).then(r=>r.json());const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);w.get(d.id)?.(d.result)};const ev=x=>new Promise(r=>{w.set(++id,d=>r(d.result?.value));ws.send(JSON.stringify({id,method:"Runtime.evaluate",params:{expression:x,awaitPromise:true,returnByValue:true}}))});
 await sleep(1500);ok("second window opens it",(await ev("document.getElementById('name').textContent"))==="real",await ev("document.getElementById('name').textContent"));
 await c.cmd("Page.bringToFront");await sleep(200);await c.act("clear");await sleep(1200);await fetch("http://127.0.0.1:8511/json/activate/"+t.id);await sleep(500);ok("second window follows",await ev("!document.getElementById('welcome').hidden"));await fetch("http://127.0.0.1:8511/json/close/"+t.id);await c.cmd("Page.bringToFront");await sleep(200);
 // without a connection
 await c.key("t");await c.click(500,300);await sleep(100);await c.type("Kept offline");await c.key("Escape");await sleep(700);
 await c.ev("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)");await sleep(1200);await c.cmd("Network.enable");await c.stop();
 await c.go();ok("opens offline",await c.ev("document.documentElement.dataset.ready==='true'"));e=await els();ok("drawing offline",e.at(-1)?.text==="Kept offline",e);await c.shot("t6_offline");
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
