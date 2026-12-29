// Baseline screenshots of every section. CDN libraries are answered from node_modules.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{serve}=require('./serve');
const N=path.join(__dirname,'../node_modules/');
const map=[[/gsap\.min\.js/,N+'gsap/dist/gsap.min.js'],[/ScrollTrigger\.min\.js/,N+'gsap/dist/ScrollTrigger.min.js'],[/lenis/,N+'lenis/dist/lenis.min.js']];
const F=(n,f)=>`@font-face{font-family:${n};font-weight:200 1000;src:url(data:font/woff2;base64,${fs.readFileSync(N+f).toString('base64')}) format("woff2")}`;
const css=F('Inter','@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')+F('Nunito','@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2');
(async()=>{const root=process.argv[2]||'.',out=process.argv[3]||'qa/before';fs.mkdirSync(out,{recursive:true});
 const s=await serve(root),b=await chromium.launch();
 for(const [w,h] of [[390,844],[768,1024],[1440,900]]){
  const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:w<900,isMobile:w<900}),p=await c.newPage();
  p.on('pageerror',e=>console.log(w,'pageerror',e.message));
  await p.route(/cdnjs|jsdelivr/,r=>{const m=map.find(m=>m[0].test(r.request().url()));m?r.fulfill({path:m[1],contentType:'text/javascript'}):r.abort()});
  await p.route(/fonts\.googleapis/,r=>r.fulfill({body:css,contentType:'text/css'}));
  await p.goto(s.url);await p.waitForTimeout(5200);
  await p.screenshot({path:`${out}/${w}-1-top.png`});
  const ids=['calculator','leaks','tools','ads','comment-rex','faq'];let i=2;
  for(const id of [...ids,'foot']){
   await p.evaluate(id=>{const e=id==='foot'?document.querySelector('footer.foot'):document.getElementById(id);const y=e.getBoundingClientRect().top+scrollY;window.scrollTo(0,y-(id==='foot'?100:40))},id);
   await p.waitForTimeout(1600);
   const y0=await p.evaluate(()=>scrollY);
   await p.screenshot({path:`${out}/${w}-${i}-${id}.png`});
   if(id==='leaks'){await p.evaluate(()=>scrollBy(0,innerHeight*1.55));await p.waitForTimeout(1600);await p.screenshot({path:`${out}/${w}-${i}-${id}-open.png`})}
   i++}
  await c.close()}
 await b.close();s.close()})();
