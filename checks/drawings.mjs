// The list of drawings: names and deleting are asked on the drawing itself, never in a dialog over the list.
import {open,sleep} from "./help.mjs";
const c=await open(8560);const {ok}=c;const ev=c.ev,n=()=>ev("document.querySelectorAll('.drawing').length"),press=q=>ev(`document.querySelector(${JSON.stringify(q)}).click()`),dialogs=()=>ev("document.querySelectorAll('dialog[open]').length");
try{await c.box("r",500,300);await c.els();await press("[data-page=new]");await sleep(300);await c.box("o",500,300);await c.els();
 await press("[data-page=drawings]");await sleep(300);ok("two",await n()===2);
 await press(".drawing [title=Rename]");ok("one dialog",await dialogs()===1);await c.shot("t9_rename");await c.key("a",4);await c.type("Plan");await c.key("Enter");await sleep(300);ok("renamed",await ev("document.querySelector('.drawing b').textContent")==="Plan"&&await ev("document.getElementById('name').textContent")==="Plan",await ev("document.querySelector('.drawing b').textContent"));
 await press(".drawing [title=Rename]");await c.type("zzz");await c.key("Escape");await sleep(300);ok("escape keeps name and list",await ev("document.querySelector('.drawing b').textContent")==="Plan"&&await dialogs()===1);
 await press(".drawing [title=Delete]");await c.shot("t9_delete");ok("still one dialog",await dialogs()===1);await press(".drawing .instead .line");ok("cancel",await n()===2&&!await ev("!!document.querySelector('.instead')"));
 await press(".drawing [title=Delete]");await press(".drawing .danger");await sleep(400);ok("deleted",await n()===1&&await ev("document.getElementById('name').textContent")==="New drawing",await n());
 await press("#drawing-new");await sleep(300);ok("new closes",await dialogs()===0);
 await press("[data-page=library]");await sleep(200);ok("library opens",!await ev("document.getElementById('library').hidden"));await press("[data-page=library]");await sleep(100);ok("library closes",await ev("document.getElementById('library').hidden"));
}catch(x){ok("end",false,String(x))}finally{c.done()}
