import {open,near,sleep} from "./help.mjs";
const c=await open(8440);const {ok,els}=c;let e;
try{
 await c.clear();await c.box("r",400,200);e=await els();ok("one box",e.length===1&&e[0].type==="rectangle",e);
 const x0=e[0].x,y0=e[0].y;
 await c.drag([[460,245],[560,295]]);e=await els();ok("move",near(e[0].x-x0,100)&&near(e[0].y-y0,50),e[0]);
 await c.key("z",2);e=await els();ok("undo move",near(e[0].x,x0)&&near(e[0].y,y0),e[0]);
 await c.key("Z",10,"KeyZ");e=await els();ok("redo move",near(e[0].x-x0,100),e[0]);
 // resize from bottom right: box now at 500,250..620,340
 await c.drag([[623,343],[683,403]]);e=await els();ok("resize",near(e[0].width,180,3)&&near(e[0].height,150,3),e[0]);
 await c.drag([[683,403],[743,403]],8);e=await els();ok("resize shift keeps shape",e[0].width>200&&near(e[0].width/e[0].height,1.2,.03),e[0]);
 // rotate: handle above the middle
 const X=e[0].x-x0+400,W=e[0].width,Y=250,H=e[0].height;const cx=X+W/2,cy=Y+H/2;
 await c.drag([[cx,Y-28],[cx+120,Y-20],[cx+200,cy]]);e=await els();ok("rotate",near(e[0].angle,Math.PI/2,.1),e[0].angle,cx,Y);
 await c.shot("t1_rot");
 await c.clear();await c.box("r",300,200);await c.box("o",500,200);await c.box("d",700,200);
 await c.key("a",2);await c.key("g",2);e=await els();ok("group",e.length===3&&e.every(q=>q.groupIds.length===1&&q.groupIds[0]===e[0].groupIds[0]),e.map(q=>q.groupIds));
 await c.key("Escape");await c.drag([[360,245],[360,345]]);e=await els();ok("group moves",e.every(q=>near(q.y,e[0].y))&&near(e[0].y,300-0,300),e.map(q=>q.y));
 // double click enters group, moves only one
 await c.key("Escape");await c.double(360,345);await sleep(400);await c.key("Escape");await c.shot("t1_group");
 await c.key("a",2);await c.key("G",10,"KeyG");e=await els();ok("ungroup",e.every(q=>q.groupIds.length===0),e.map(q=>q.groupIds));
 await c.key("Escape");await c.drag([[360,345],[360,445]],1);e=await els();ok("alt duplicate",e.length===4,e.length);
 await c.key("d",2);e=await els();ok("ctrl d",e.length===5,e.length);
 await c.key("Backspace");e=await els();ok("delete",e.length===4,e.length);
 // align
 await c.key("a",2);await c.act("align-top");e=await els();ok("align top",e.every(q=>near(q.y,e[0].y,.1)),e.map(q=>q.y));
 await c.key("z",2);await c.act("spread-across");e=await els();
 // lock
 await c.clear();await c.box("r",300,200);await c.key("L",10,"KeyL");e=await els();ok("lock",e[0].locked);const lx=e[0].x;
 await c.drag([[360,245],[460,245]]);e=await els();ok("locked stays",near(e[0].x,lx,.1));
 await c.act("unlock-all");e=await els();ok("unlock",!e[0].locked);
 await c.clear();await c.box("r",400,300);await c.ev("document.querySelector(\"[data-colour=stroke]\").click()");await sleep(150);await c.ev("(()=>{const i=document.querySelector(\"#colours input\");i.value=\"ff8800\";i.dispatchEvent(new Event(\"change\"))})()");e=await els();ok("typed colour",e[0].strokeColor==="#ff8800",e[0].strokeColor);await c.key("Escape");
 // layers
 await c.clear();await c.box("r",300,200);await c.act("back:#a5d8ff");await c.box("o",340,220);
 e=await els();ok("order",e[1].type==="ellipse");await c.act("to-back");e=await els();ok("to back",e[0].type==="ellipse",e.map(q=>q.type));
 await c.act("forward");e=await els();ok("forward",e[1].type==="ellipse");
 // flip
 await c.clear();await c.key("a");await c.drag([[300,300],[500,400]]);await c.act("flip-across");e=await els();const p=e[0].points;ok("flip arrow",e[0].x+p[0][0]>e[0].x+p.at(-1)[0]&&p.at(-1)[1]>0,e[0]);
 // binding
 await c.clear();await c.box("r",300,300);await c.box("r",700,300);await c.key("a");await c.drag([[360,345],[760,345]]);
 e=await els();const ar=e.find(q=>q.type==="arrow");ok("bound",ar?.startBinding&&ar?.endBinding,ar);
 const end=()=>ar2.x+ar2.points.at(-1)[0];let ar2=ar;const e0=end();await c.key("Escape");await c.drag([[760,320],[760,520]]);e=await els();ar2=e.find(q=>q.type==="arrow");ok("arrow follows",ar2.points.at(-1)[1]>60,ar2);await c.shot("t1_bound");
 // eraser
 await c.clear();await c.box("r",300,300);await c.box("r",700,300);await c.key("e");await c.drag([[250,345],[460,345]]);e=await els();ok("eraser",e.length===1,e.length);await c.key("z",2);e=await els();ok("undo eraser",e.length===2);
 // lasso
 await c.key("Escape");await c.act("lasso");await c.drag([[270,270],[450,270],[450,420],[270,420],[270,270]]);await c.key("Delete");e=await els();ok("lasso",e.length===1,e.length);
 // marquee
 await c.key("v");await c.drag([[650,250],[860,430]]);await c.key("Delete");e=await els();ok("marquee",e.length===0,e.length);
 // text
 await c.key("t");await c.click(400,300);await sleep(150);await c.type("Hello there");await c.key("Enter");await c.type("second row");await c.shot("t1_writing");await c.key("Escape");await sleep(100);await c.shot("t1_written");e=await els();ok("text",e.length===1&&e[0].text==="Hello there\nsecond row",e);
 // label
 await c.clear();await c.box("r",400,300,200,100);await c.key("Enter");await sleep(150);await c.type("A label that has to wrap over rows");await c.key("Escape");e=await els();ok("label",e.length===2&&e.find(q=>q.type==="text")?.containerId===e.find(q=>q.type==="rectangle")?.id,e);await c.shot("t1_label");
 await c.key("Delete");e=await els();ok("label goes with box",e.length===0,e.map(q=>q.type));
 // tab: arrow keys flowchart
 await c.clear();await c.box("r",300,300);await c.key("ArrowRight",2);e=await els();ok("branch",e.length===3,e.map(q=>q.type));await c.key("ArrowRight",2);await c.shot("t1_branch");
 // nudge
 await c.clear();await c.box("r",300,300);e=await els();const nx=e[0].x;await c.key("ArrowRight");await c.key("ArrowRight",8);e=await els();ok("nudge",near(e[0].x-nx,6,.1),e[0].x-nx);
}catch(x){ok("runs to its end",false,String(x))}finally{c.done()}
