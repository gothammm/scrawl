import {open,near,sleep} from "./help.mjs";
const small=process.argv[2]!=="pad",[W,H]=small?[390,844]:[1180,820];const P=small?"phone":"pad";
const c=await open(small?8480:8490,W,H,true,true,2);const {ok,els}=c;let e;
const touch=(type,pts)=>c.cmd("Input.dispatchTouchEvent",{type,touchPoints:pts.map(([x,y],id)=>({x,y,id,force:.5}))});
const swipe=async(a,b,n=8)=>{await touch("touchStart",[a]);for(let i=1;i<=n;i++)await touch("touchMove",[[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]]);await touch("touchEnd",[])};
const tap=async(x,y)=>{await touch("touchStart",[[x,y]]);await touch("touchEnd",[])};
const press=async q=>{const r=await c.ev(`(()=>{const r=document.querySelector(${JSON.stringify(q)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);await tap(...r);await sleep(120)};
try{
 await sleep(200);await c.shot(P+"_welcome");
 await press('#tools [data-do=rectangle]');const O=small?0:350;await swipe([60+O,200],[200+O,300]);e=await els();ok("touch draws",e.length===1&&near(e[0].width,140,3),e);await c.shot(P+"_box");
 await swipe([130+O,250],[180+O,350]);e=await els();ok("touch moves",near(e[0].width,140,3)&&e[0].y>250,e);
 // corner resize
 await swipe([252+O,402],[300+O,450]);e=await els();ok("touch resizes",e[0].width>160,e[0]);
 // pinch
 const z=()=>c.ev("document.getElementById('zoom').textContent");await touch("touchStart",[[150+O,500]]);await touch("touchStart",[[150+O,500],[250+O,500]]);for(let i=1;i<=8;i++)await touch("touchMove",[[150+O-i*6,500],[250+O+i*6,500]]);await touch("touchEnd",[]);await sleep(100);ok("pinch zooms",parseInt(await z())>150,await z());e=await els();ok("pinch draws nothing",e.length===1);ok("pinch keeps selection",!await c.ev("document.getElementById('panel').hidden"));await c.shot(P+"_pinch");
 await press('[data-do="zoom-reset"]');await press('[data-do="zoom-fit"]');
 const b=await c.ev("JSON.stringify([innerWidth/2,innerHeight/2])").then(JSON.parse);
 // style
 await c.act("select-all");await sleep(500);if(small){await press("#style-button");await sleep(150);await c.shot(P+"_style");await press("#style-button")}
 // double tap writes
await tap(...b);await tap(...b);await sleep(300);ok("double tap writes",await c.ev("!document.getElementById('words').hidden"));await c.type("Hi there");await c.shot(P+"_write");await tap(W-30,H-190);await sleep(200);ok("tap outside ends",await c.ev("document.getElementById('words').hidden"));e=await els();ok("words kept",e.some(q=>q.text==="Hi there"),e);
 // long press
 await press('#tools [data-do=select]');await touch("touchStart",[b]);await sleep(700);await touch("touchEnd",[]);await sleep(200);ok("long press",await c.ev("!document.getElementById('context').hidden"));await c.shot(P+"_context");await tap(W-20,120);await sleep(150);
 await press("#menu-button");await c.shot(P+"_menu");await tap(W-10,H/2+100);await sleep(100);
 await c.ev("document.querySelector('[data-page=export]').click()");await sleep(400);await c.shot(P+"_export");await c.ev("document.querySelector('dialog[open] [data-close]').click()");
 await c.ev("document.querySelector('#main-menu [data-page=drawings]').click()");await sleep(400);await c.shot(P+"_list");await c.ev("document.querySelector('dialog[open] [data-close]').click()");
 await c.size(H,W,2,true);await sleep(300);await c.shot(P+"_turned");
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
