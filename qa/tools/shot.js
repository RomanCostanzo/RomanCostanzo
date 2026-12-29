// node qa/tools/shot.js out.png [--w 1440 --h 900 --at 0,600,1200 --sel '#id' --off -80 --q high --still --full --wait 800 --hash]
// Takes one or more frames and joins them. Prints console errors.
const {chromium}=require('playwright'),{serve}=require('./serve'),{execFileSync}=require('child_process');
const a=process.argv.slice(2),out=a.shift(),o={w:1440,h:900,at:'0',q:'high',off:-70,wait:900,root:'.'};
for(let i=0;i<a.length;i++){const k=a[i].replace(/^--/,'');if(a[i+1]&&!a[i+1].startsWith('--'))o[k]=a[++i];else o[k]=true}
(async()=>{const s=await serve(o.root),b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const w=+o.w,h=+o.h,c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:+(o.dpr||1),hasTouch:w<900,isMobile:w<900,javaScriptEnabled:!o.nojs});
 const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message,(e.stack||'').split('\n')[1]||''));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});
 if(o.sel)await p.addInitScript(()=>{try{sessionStorage.setItem('re-intro','1')}catch(e){}});
 await p.goto(s.url+(o.path||'')+'?q='+(o.still?'still':o.q),{waitUntil:'commit'});
 if(o.sel){await p.waitForLoadState('load');if(!o.nojs)await p.waitForFunction(()=>document.documentElement.dataset.ready==='1',null,{timeout:15000}).catch(()=>console.log('modules not ready'));await p.waitForTimeout(400);
  await p.evaluate(([q,off])=>{const e=document.querySelector(q);window.scrollTo({top:e.getBoundingClientRect().top+scrollY+off,behavior:'instant'})},[o.sel,+o.off]);await p.waitForTimeout(+o.wait)}
 if(o.js){await p.evaluate(o.js)}
 const t0=Date.now(),fs=[];let n=0;
 for(const t of String(o.at).split(',')){const d=+t-(Date.now()-t0);if(d>0)await p.waitForTimeout(d);const f=`${out}.${n++}.png`;await p.screenshot({path:f,fullPage:!!o.full});fs.push(f)}
 await b.close();s.close();
 execFileSync('montage',[...fs,'-tile',`${o.cols||Math.min(fs.length,3)}x`,'-geometry','+4+4','-background','#444',out]);fs.forEach(f=>require('fs').unlinkSync(f))})();
