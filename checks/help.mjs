import {begin,sleep} from "./lib.mjs";
export {sleep};
export async function open(port,W=1440,H=900,light=true,mobile=false,r=1){const c=await begin(port);await c.size(W,H,r,mobile);await c.cmd("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:light?"light":"dark"}]});await c.go();
 await c.ev("window.T=a=>{const b=document.createElement('button');b.dataset.do=a;document.body.append(b);b.click();b.remove()}");
 c.act=a=>c.ev(`T(${JSON.stringify(a)})`);let good=0,bad=0,last='start';setTimeout(()=>{console.log('TIME after',last,c.bad);c.end(1)},55000);
 c.ok=(n,v,...more)=>{last=n;if(v)good++;else{bad++;console.log("  WRONG",n,...more.map(m=>JSON.stringify(m)?.slice(0,300)))}};
 c.els=async()=>(await c.file())?.elements?.filter(e=>!e.isDeleted)??[];
 c.box=async(k,x,y,w=120,h=90)=>{await c.key(k);await c.drag([[x,y],[x+w,y+h]],0,3)};
 c.clear=async()=>{await c.key("Escape");await c.key("Escape");await c.act("clear");await c.act("stroke:#1e1e1e");await c.act("back:#ffec99");await c.act("fill:2")};
 c.done=()=>{console.log(good,"right",bad,"wrong; page errors",c.bad);c.end(bad||c.bad.some(x=>x.includes("exceptionDetails"))?1:0)};return c}
export const near=(a,b,d=1.5)=>Math.abs(a-b)<=d;
