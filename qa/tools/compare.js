// Pixel comparison of baseline and split version in the static (reduced motion) state.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{serve}=require('./serve');
const N=path.join(__dirname,'../node_modules/');
(async()=>{const s=await serve('.'),b=await chromium.launch();const res=[];
 await Promise.all([[390,844],[768,1024],[1440,900]].map(async([w,h])=>{const shots=[];
  for(const u of ['qa/baseline-index.html','index.html']){const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}),p=await c.newPage();
   p.on('pageerror',e=>console.log(u,e.message));
   await p.route(/baseline-index/,async r=>{let t=fs.readFileSync('qa/baseline-index.html','utf8').replace('<head>','<head><base href="/">');r.fulfill({body:t,contentType:'text/html'})});
   await p.route(/cdnjs|jsdelivr/,r=>{const x=r.request().url();r.fulfill({path:/ScrollT/.test(x)?'vendor/ScrollTrigger.min.js':/gsap/.test(x)?'vendor/gsap.min.js':'vendor/lenis.min.js',contentType:'text/javascript'})});
   await p.route(/fonts\.googleapis/,r=>r.fulfill({body:fs.readFileSync('css/base.css','utf8').split('\n').slice(0,2).join('\n').replace(/url\(\.\.\/([^)]+)\)/g,(m,f)=>`url(data:font/woff2;base64,${fs.readFileSync(f).toString('base64')})`),contentType:'text/css'}));
   await p.goto(s.url+u);await p.waitForTimeout(900);
   await p.addStyleTag({content:'video{visibility:hidden}.dust{display:none}'});
   shots.push(await p.screenshot({fullPage:true}));await c.close()}
  fs.writeFileSync(`/tmp/claude-0/s/502051515955/scratchpad/c${w}a.png`,shots[0]);fs.writeFileSync(`/tmp/claude-0/s/502051515955/scratchpad/c${w}b.png`,shots[1]);
  console.log(w,'identical bytes:',shots[0].equals(shots[1]))}));
 await b.close();s.close()})();
