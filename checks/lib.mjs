// Serves site/ and drives a headless Chrome through its debugging port. Pictures go to checks/out/.
import os from "os";import {spawn} from "child_process";import fs from "fs";import http from "http";import path from "path";
export const S=path.join(import.meta.dirname,"out"),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const site=path.join(import.meta.dirname,"../site"),types={".html":"text/html",".js":"text/javascript",".wasm":"application/wasm",".css":"text/css",".svg":"image/svg+xml",".woff2":"font/woff2",".png":"image/png"};
fs.mkdirSync(S,{recursive:true});
export async function begin(port){
 const server=http.createServer((q,a)=>{const f=path.join(site,decodeURIComponent(q.url.split("?")[0]).replace(/\/$/,"/index.html"));fs.readFile(f,(e,d)=>{if(e){a.writeHead(404);a.end();return}a.writeHead(200,{"content-type":types[path.extname(f)]??"application/octet-stream","cache-control":"no-store"});a.end(d)})}).listen(port,"127.0.0.1");
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"scrawl-check-"));
 const chrome=spawn(process.env.CHROME??"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new",`--remote-debugging-port=${port+1}`,"--user-data-dir="+dir,"--no-first-run","about:blank"],{stdio:"ignore"});
 let t;for(let i=0;i<60&&!t;i++){await sleep(200);t=await fetch(`http://127.0.0.1:${port+1}/json`).then(r=>r.json()).then(l=>l.find(x=>x.type==="page")).catch(()=>0)}
 const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w=new Map(),bad=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.method==="Runtime.exceptionThrown"||(d.method==="Log.entryAdded"&&d.params.entry.level==="error"))bad.push(JSON.stringify(d.params).slice(0,900));w.get(d.id)?.(d.result??d.error)};
 const cmd=(method,params={})=>new Promise(r=>{const me=++id,t=setTimeout(()=>console.log('SLOW',method,JSON.stringify(params).slice(0,200)),8000);w.set(me,v=>{clearTimeout(t);w.delete(me);r(v)});ws.send(JSON.stringify({id:me,method,params}))});
 const ev=async e=>{const r=await cmd("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails).slice(0,500));return r.result?.value};
 await cmd("Page.enable");await cmd("Runtime.enable");await cmd("Log.enable");
 const c={cmd,ev,bad,url:`http://127.0.0.1:${port}/`,
  async size(W,H,r=1,m=false){await cmd("Emulation.setDeviceMetricsOverride",{width:W,height:H,deviceScaleFactor:r,mobile:m});await cmd("Emulation.setTouchEmulationEnabled",{enabled:m})},
  async go(){await cmd("Page.navigate",{url:c.url});for(let i=0;i<50;i++){await sleep(100);if(await ev("document.documentElement.dataset.ready==='true'||!document.getElementById('problem')?.hidden").catch(()=>0))break}await sleep(150)},
  async mouse(type,x,y,mods=0,n=1,button="left"){await cmd("Input.dispatchMouseEvent",{type:{d:"mousePressed",m:"mouseMoved",u:"mouseReleased"}[type],x,y,button:type==="m"&&!c.held?"none":button,buttons:type==="u"?0:type==="d"||c.held?1:0,clickCount:n,modifiers:mods});if(type==="d")c.held=1;if(type==="u")c.held=0},
  async click(x,y,mods=0,n=1){await c.mouse("m",x,y,mods);await c.mouse("d",x,y,mods,n);await c.mouse("u",x,y,mods,n)},
  async double(x,y){await c.click(x,y);await c.click(x,y,0,2)},
  async drag(points,mods=0,steps=6){await c.mouse("m",...points[0],mods);await c.mouse("d",...points[0],mods);for(let k=1;k<points.length;k++)for(let s=1;s<=steps;s++)await c.mouse("m",points[k-1][0]+(points[k][0]-points[k-1][0])*s/steps,points[k-1][1]+(points[k][1]-points[k-1][1])*s/steps,mods);await c.mouse("u",...points.at(-1),mods)},
  async key(key,mods=0,code){const k={Enter:13,Escape:27,Delete:46,Backspace:8,ArrowLeft:37,ArrowUp:38,ArrowRight:39,ArrowDown:40," ":32}[key]??key.toUpperCase().charCodeAt(0);const p={key,code:code??(key.length===1&&/[a-z]/i.test(key)?"Key"+key.toUpperCase():/\d/.test(key)?"Digit"+key:key),windowsVirtualKeyCode:k,modifiers:mods};await cmd("Input.dispatchKeyEvent",{type:"keyDown",...p,...(key.length===1&&!(mods&6)?{text:key}:key==="Enter"?{text:"\r"}:{})});await cmd("Input.dispatchKeyEvent",{type:"keyUp",...p})},
  async type(text){await cmd("Input.insertText",{text})},
  async do(id){await ev(`document.querySelector('[data-do="${id}"]').click()`)},
  async shot(name){fs.writeFileSync(`${S}/${name}.png`,Buffer.from((await cmd("Page.captureScreenshot",{format:"png"})).data,"base64"))},
  async file(){return JSON.parse(await ev("new Promise(async r=>{await new Promise(s=>setTimeout(s,640));const q=indexedDB.open('scrawl',1);q.onsuccess=()=>{const g=q.result.transaction('drawings').objectStore('drawings').getAll();g.onsuccess=()=>r(g.result.sort((a,b)=>b.time-a.time)[0]?.text??'null')}})"))},
  stop(){server.closeAllConnections();return new Promise(r=>server.close(r))},
  end(code=0){chrome.kill();server.close();setTimeout(()=>{fs.rmSync(dir,{recursive:true,force:true});process.exit(code)},300)}};
 return c}
