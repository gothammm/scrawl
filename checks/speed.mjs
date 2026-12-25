import {open,near,sleep} from "./help.mjs";
const c=await open(8500);const {ok,els}=c;
try{
 const load=n=>c.ev(`(async()=>{const el=[];for(let i=0;i<${n};i++){const t=['rectangle','ellipse','diamond','freedraw','arrow'][i%5],o={id:'e'+i,type:t,x:(i%80)*130,y:Math.floor(i/80)*110,width:100,height:80,angle:0,strokeColor:'#1e1e1e',backgroundColor:i%2?'#a5d8ff':'#ffc9c9',fillStyle:'hachure',strokeWidth:2,strokeStyle:'solid',roughness:1,opacity:100,seed:i+1,groupIds:[],frameId:null,isDeleted:false};if(t==='freedraw')o.points=Array.from({length:30},(_,k)=>[k*3,40+Math.sin(k/3)*30]),o.pressures=[];if(t==='arrow')o.points=[[0,0],[100,80]];el.push(o)}
 const f=new File([JSON.stringify({type:'excalidraw',version:2,elements:el,appState:{}})],'big.excalidraw');const d=new DataTransfer();d.items.add(f);const s=performance.now();window.dispatchEvent(new DragEvent('drop',{dataTransfer:d,bubbles:true,cancelable:true}));await new Promise(r=>setTimeout(r,900));return performance.now()-s})()`);
 const frames=()=>c.ev("new Promise(r=>{const o=[];let l=performance.now();const f=t=>{o.push(t-l);l=t;o.length<30?requestAnimationFrame(f):r(o.slice(3).map(x=>Math.round(x)).sort((a,b)=>b-a).slice(0,4).join())};requestAnimationFrame(f)})");
 for(const n of [1000,4000]){await load(n);await sleep(1200);ok("loaded "+n,(await els()).length===n);await c.shot("t5_"+n);
  // time spent in our code for each move, by wrapping rAF
  await c.ev("if(!window.R){window.R=requestAnimationFrame;window.C=[];requestAnimationFrame=f=>R(t=>{const s=performance.now();f(t);C.push(performance.now()-s)})}C.length=0");
  const say=async(what)=>console.log(n,what,await c.ev("(()=>{const s=[...C].sort((a,b)=>b-a);C.length=0;return 'frames '+s.length+' worst '+(s[0]||0).toFixed(1)+' middle '+(s[s.length>>1]||0).toFixed(1)+' ms'})()"));
  for(let i=0;i<15;i++){await c.cmd("Input.dispatchMouseEvent",{type:"mouseWheel",x:700,y:450,deltaX:20,deltaY:10});await sleep(16)}await say("pan");
  for(let i=0;i<15;i++){await c.cmd("Input.dispatchMouseEvent",{type:"mouseWheel",x:700,y:450,deltaX:0,deltaY:-12,modifiers:2});await sleep(16)}await say("zoom in");
  await c.act("zoom-fit");await sleep(200);await say("fit");await c.key("a",2);await sleep(150);await say("select all");
  await c.drag([[700,450],[800,500]],0,12);await sleep(100);await say("move all");await sleep(900);await say("save");await c.key("z",2);await sleep(200);await say("undo");await c.key("Escape");
  await c.key("p");await c.drag([[300,300],[600,500],[900,300]],0,12);await sleep(100);await say("draw a line");await c.key("Escape");
 }
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
