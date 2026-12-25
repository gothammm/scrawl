import {open,near,sleep} from "./help.mjs";
const c=await open(8470);const {ok,els}=c;let e;const vis=q=>c.ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});return !!e&&!e.hidden&&e.getClientRects().length>0})()`);
try{
 await sleep(300);await c.shot("t3_welcome");
 await c.clear();await c.box("r",300,200);await c.box("o",600,260);await c.key("Escape");
 // context menu
 await c.cmd("Input.dispatchMouseEvent",{type:"mousePressed",x:360,y:245,button:"right",buttons:2,clickCount:1});await c.cmd("Input.dispatchMouseEvent",{type:"mouseReleased",x:360,y:245,button:"right",clickCount:1});await sleep(200);ok("context menu",await vis("#context"));await c.shot("t3_context");await c.key("Escape");await sleep(100);
 // link
 await c.click(360,245);await c.key("k",2);await sleep(250);ok("link asks",await vis("#question"));await c.type("example.org/page");await c.key("Enter");await sleep(200);e=await els();ok("link kept",e.find(q=>q.type==="rectangle").link?.includes("example.org/page"),e[0].link);await c.shot("t3_link");
 await c.key("Escape");
 // snapping: move ellipse near the rectangle's top
 await c.drag([[660,305],[660,262],[660,247]],0,8);await c.mouse("m",660,247);e=await els();ok("snap to middle",near(e[1].y,e[0].y,.5),e.map(q=>q.y));
 await c.mouse("d",660,247);await c.mouse("m",655,300);await c.mouse("m",650,340);await sleep(60);await c.shot("t3_snap");await c.mouse("u",650,340);
 // grid
 await c.key("'",2,"Quote");await sleep(100);await c.box("r",905,405,93,87);e=await els();ok("grid",e.at(-1).x%20===0&&e.at(-1).width%20===0,e.at(-1));await c.shot("t3_grid");await c.key("'",2,"Quote");
 // find
 await c.key("Escape");await c.key("t");await c.click(1000,700);await sleep(100);await c.type("needle in hay");await c.key("Escape");await c.key("f",2);await sleep(150);await c.type("NEEDLE");await sleep(500);await c.shot("t3_find");ok("find",/1/.test(await c.ev("document.getElementById('find-count').textContent")),await c.ev("document.getElementById('find-count').textContent"));await c.key("Escape");ok("find closes",!await vis("#find"));
 // palette
 await c.key("/",2,"Slash");await sleep(150);ok("palette",await vis("#palette-dialog"));await c.type("dark");await sleep(100);await c.shot("t3_palette");await c.key("Enter");await sleep(300);ok("dark by palette",await c.ev("document.documentElement.classList.contains('dark')||document.body.classList.contains('dark')"));await c.shot("t3_dark");await c.act("dark");
 await c.key("?",8,"Slash");await sleep(200);ok("help",await vis("#help-dialog"));await c.shot("t3_help");await c.key("Escape");await sleep(100);
 // zen, view
 await c.act("zen");await sleep(150);await c.shot("t3_zen");await c.act("zen");await c.act("view");await sleep(150);await c.shot("t3_view");e=await els();const n=e.length;await c.key("r");await c.drag([[300,600],[400,700]]);e=await els();ok("view draws nothing",e.length===n);await c.act("view");await c.act("zoom-reset");
 // library
 await c.key("a",2);await c.act("group");await c.ev("document.querySelector('#library-button').click()");await sleep(200);await c.ev("document.getElementById('library-add').click()");await sleep(500);ok("library item",await c.ev("document.querySelectorAll('#library-items img').length")===1);await c.shot("t3_library");const m=(await els()).length;await c.ev("document.querySelector('#library-items button').click()");e=await els();ok("library puts in",e.length===m*2,m,e.length);
 // frame: moves with contents, rename
 await c.clear();await c.box("r",400,300);await c.key("f");await c.drag([[350,250],[700,600]]);e=await els();ok("frame takes in",e.find(q=>q.type==="rectangle").frameId===e.find(q=>q.type==="frame").id,e.map(q=>q.frameId));
 await c.key("Escape");await c.drag([[350,400],[450,400]]);e=await els();ok("frame moves contents",near(e.find(q=>q.type==="rectangle").x-e.find(q=>q.type==="frame").x,50,2),e.map(q=>q.x));await c.shot("t3_frame");
 // picker
 await c.clear();await c.act("back:#a5d8ff");await c.box("r",400,300);await c.key("Escape");await c.act("back:#ffec99");await c.key("i");await c.click(460,345);await c.shot("t3_pick");
 // laser
 await c.key("Escape");await c.key("k");await c.mouse("d",500,500);for(let i=0;i<20;i++){await c.mouse("m",500+i*12,500+Math.sin(i/2)*40)}await c.shot("t3_laser");await c.mouse("u",740,500);const k=(await els()).length;ok("laser leaves nothing",k===1,k);
 // colour popover
 await c.key("Escape");await c.click(460,345);await sleep(400);await c.ev("document.querySelector('[data-colour=stroke]').click()");await sleep(150);await c.shot("t3_colours");
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
