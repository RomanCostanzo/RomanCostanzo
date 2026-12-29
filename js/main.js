window.__reOK=true;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE=matchMedia('(hover: hover) and (pointer: fine)').matches;
const G=window.gsap, ST=window.ScrollTrigger, hasG=!!(G&&ST);
if(hasG) G.registerPlugin(ST);
const A='assets/';
const LENS='<svg class="lens" viewBox="0 0 100 100" aria-hidden="true"><path d="M8 92 37 63" stroke="#7a4f12" stroke-width="13" stroke-linecap="round"/><path d="M8 92 37 63" stroke="#e8b01c" stroke-width="6.5" stroke-linecap="round"/><circle cx="62" cy="38" r="27" fill="rgba(255,255,255,.3)" stroke="#e8b01c" stroke-width="8"/><circle cx="62" cy="38" r="31" fill="none" stroke="#8a5a0e" stroke-width="1.6"/><path d="M47 27a18 18 0 0 1 16-7" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".9"/></svg>';
$$('.rex').forEach(el=>{
 const lens=el.dataset.pose==='lens'?LENS:'';
 el.innerHTML='<div class="rx-shadow"></div><div class="rx-move"><div class="rx-idle"><div class="rx-flip"><div class="rx-wl"><div class="rx-wli"><img src="'+A+'rex_wingL.webp" alt="" draggable="false"></div></div><div class="rx-wr"><div class="rx-wri"><img src="'+A+'rex_wingR.webp" alt="" draggable="false">'+lens+'</div></div><img class="rx-b" src="'+A+'rex_body.webp" alt="" draggable="false"></div></div></div>';
});
/* idle animations only while visible */
const liveIO=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('live',e.isIntersecting)),{rootMargin:'80px'});
$$('.rex').forEach(r=>liveIO.observe(r));
/* reveals */
const revIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');revIO.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
$$('.rv,.sec').forEach(el=>revIO.observe(el));
/* gold dust */
const dust=$('.dust');
if(dust&&!RM){let h='';for(let i=0;i<22;i++){h+='<i style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;animation-delay:'+(Math.random()*3).toFixed(2)+'s;animation-duration:'+(2.4+Math.random()*2.4).toFixed(2)+'s"></i>'}dust.innerHTML=h}
/* number helpers */
const money=(v,d=2)=>'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const sgn=(v,d=2)=>(v<0?'−':'')+money(v,d);
const tweens=new WeakMap();
function tween(el,from,to,dur,f){
 if(RM||!isFinite(from)||!isFinite(to)){el.textContent=f(to);el._v=to;return}
 const id={};tweens.set(el,id);const t0=performance.now();
 const step=t=>{if(tweens.get(el)!==id)return;const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3),v=from+(to-from)*e;el.textContent=f(v);el._v=v;if(k<1)requestAnimationFrame(step)};
 requestAnimationFrame(step);
}
const setNum=(el,to,f,dur=520)=>{const from=typeof el._v==='number'?el._v:to;tween(el,from,to,dur,f)};
/* ---------- hero numbers ---------- */
const dash=$('#dash');
(function heroNumbers(){
 const s=$('#hvSales'),b=$('#hvBank'),l=$('#hvLeak'),rb=$('#rowBank'),rl=$('#rowLeak');
 if(RM){dash.classList.add('chips-on');rl.classList.add('show');return}
 s.textContent='$0';b.textContent='—';b.classList.remove('neg');b.classList.add('muted');l.textContent='−$0';
 setTimeout(()=>tween(s,0,820,1000,v=>'$'+Math.round(v)),1700);
 setTimeout(()=>{b.classList.remove('muted');b.classList.add('neg');rb.classList.add('flash');rl.classList.add('show');
  const t0=performance.now(),D=900;const step=t=>{const k=Math.min(1,(t-t0)/D),x=Math.round(130*(1-Math.pow(1-k,3)));b.textContent='$'+(820-x);l.textContent='−$'+x;if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)},2850);
 setTimeout(()=>dash.classList.add('chips-on'),3900);
})();
/* hero mouse tilt */
const tiltEl=$('.dash-tilt');
if(FINE&&!RM&&tiltEl){
 let tx=0,ty=0,cx=0,cy=0,run=false;
 const loop=()=>{cx+=(tx-cx)*.08;cy+=(ty-cy)*.08;tiltEl.style.transform='rotateX('+cy.toFixed(2)+'deg) rotateY('+cx.toFixed(2)+'deg)';if(Math.abs(tx-cx)+Math.abs(ty-cy)>.01)requestAnimationFrame(loop);else run=false};
 $('.hero').addEventListener('pointermove',e=>{tx=(e.clientX/innerWidth-.5)*14;ty=-(e.clientY/innerHeight-.5)*10;if(!run){run=true;requestAnimationFrame(loop)}});
 $('.hero').addEventListener('pointerleave',()=>{tx=0;ty=0;if(!run){run=true;requestAnimationFrame(loop)}});
}
/* ---------- number fields: en-US, dot decimal ---------- */
$$('input[data-dec]').forEach(el=>{
 const dec=+el.dataset.dec,lim=x=>{if(el.dataset.min!==undefined)x=Math.max(+el.dataset.min,x);if(el.dataset.max!==undefined)x=Math.min(+el.dataset.max,x);return x};
 el.dataset.last=el.value;
 el.addEventListener('input',()=>{const v=el.value,c=el.selectionStart;let n=v.replace(/,/g,'.').replace(/[^0-9.]/g,'');const i=n.indexOf('.');if(i>-1)n=n.slice(0,i+1)+n.slice(i+1).replace(/\./g,'');if(n!==v){el.value=n;try{el.setSelectionRange(c,c)}catch(e){}}});
 el.addEventListener('blur',()=>{const v=parseFloat(el.value);el.value=isFinite(v)?lim(v).toFixed(dec):el.dataset.last;el.dataset.last=el.value;el.dispatchEvent(new Event('input',{bubbles:true}))});
 el.addEventListener('keydown',e=>{if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;e.preventDefault();const st=parseFloat(el.dataset.step)||1,v=parseFloat(el.value)||0;el.value=lim(v+(e.key==='ArrowUp'?st:-st)).toFixed(dec);el.dispatchEvent(new Event('input',{bubbles:true}))});
});
/* ---------- calculator ---------- */
const q=id=>document.getElementById(id);
const num=(el,def=0)=>{const v=parseFloat(String(el.value).replace(',','.'));return isFinite(v)?v:def};
const C={price:q('cPrice'),ship:q('cShip'),disc:q('cDisc'),discR:q('cDiscR'),cost:q('cCost'),off:q('cOff'),tx:q('fTx'),pp:q('fPp'),pf:q('fPf'),lf:q('fLf'),of:q('fOf'),cap:q('fCap'),tm:q('cTm')};
let lastCalc=null;
function compute(){
 const P=Math.max(0,num(C.price)),S=Math.max(0,num(C.ship)),d=Math.min(100,Math.max(0,num(C.disc)))/100,K=Math.max(0,num(C.cost));
 const tx=Math.max(0,num(C.tx,6.5))/100,pp=Math.max(0,num(C.pp,3))/100,pf=Math.max(0,num(C.pf,.25)),lf=Math.max(0,num(C.lf,.2)),of=Math.max(0,num(C.of,15))/100,cap=Math.max(0,num(C.cap,100));
 const item=P*(1-d),total=item+S,off=C.off.checked;
 const fTx=total*tx,fPp=total>0?total*pp+pf:0,fOff=off?Math.min(total*of,cap):0,fees=fTx+fPp+lf+fOff;
 const keep=total-fees-K,margin=total>0?keep/total:0,gift=P*d,m=num(C.tm,30)/100,k=1-tx-pp-(off?of:0);
 let target=null;if(k-m>0&&d<1)target=((pf+lf+K)/(k-m)-S)/(1-d);
 return {P,S,d,K,total,fTx,fPp,lf,fOff,fees,keep,margin,gift,m,target,off};
}
const calcRex=q('calcRex');
const put=(id,t)=>{const e=q(id);if(e.textContent===t)return false;e.textContent=t;return true};
const flash=el=>{el.classList.remove('upd');void el.offsetWidth;el.classList.add('upd')};
function renderCalc(){
 const r=compute();lastCalc=r;
 const ch=put('oKeep',sgn(r.keep));q('oKeep').classList.toggle('neg',r.keep<0);
 put('oMargin',(r.margin<0?'−':'')+Math.abs(r.margin*100).toFixed(1)+'%');
 put('oTotal',money(r.total));
 put('oFees',sgn(-r.fees));
 q('oLf').textContent=money(r.lf);q('oTx').textContent=money(r.fTx);q('oPp').textContent=money(r.fPp);
 q('liOff').hidden=!r.off;q('oOff').textContent=money(r.fOff);
 put('oCost',sgn(-r.K));
 if(ch&&!RM)flash($('.keep'));
 q('oGift').textContent=money(r.gift);
 q('oGiftNote').textContent=r.gift>0?'The '+money(r.gift)+' discount is already inside the '+money(r.total)+' the buyer pays. Don\'t subtract it twice. ':'';
 const parts=[Math.max(r.keep,0),r.K,r.fees],sum=parts.reduce((a,b)=>a+b,0)||1;
 q('bK').style.width=(parts[0]/sum*100)+'%';q('bC').style.width=(parts[1]/sum*100)+'%';q('bF').style.width=(parts[2]/sum*100)+'%';
 const V=r.total<=0?['bad','NO SALE YET','Rex: add a price to see what you keep.']:r.keep<0?['bad','LOSING MONEY','Rex: every order costs you '+money(-r.keep)+'. Raise the price or cut the discount.']:r.margin<.15?['bad','LEAK ALERT','Rex: fees and costs eat almost everything. You keep only '+money(r.keep)+'.']:r.margin<.3?['thin','THIN MARGIN','Rex: you keep '+money(r.keep)+'. One more coupon and it\'s gone.']:['good','PRICED RIGHT','Rex: healthy. You keep '+money(r.keep)+' on every order.'];
 const st=q('oStamp');
 if(st.textContent!==V[1]){st.textContent=V[1];st.className='stamp v-'+V[0];void st.offsetWidth;st.classList.add('hit')}
 q('oSay').textContent=V[2];
 if(calcRex.dataset.mood!==V[0])calcRex.dataset.mood=V[0];
 const mp=Math.round(r.m*100);q('oTm').textContent=mp+'%';C.tm.style.setProperty('--p',((mp-10)/50*100)+'%');
 const t=q('oTarget');
 if(r.total>0&&r.margin>=r.m)t.innerHTML='Your price already keeps more than a <b>'+mp+'%</b> margin.';
 else if(r.target===null||r.target<=0)t.innerHTML='A <b>'+mp+'%</b> margin isn\'t reachable with these fees and this discount.';
 else t.innerHTML='List at <b>'+money(r.target)+'</b> to keep a '+mp+'% margin with this discount.';
}
const syncDisc=src=>{if(src===C.discR)C.disc.value=C.discR.value;else C.discR.value=Math.min(60,Math.max(0,num(C.disc)));C.discR.style.setProperty('--p',(C.discR.value/60*100)+'%')};
C.discR.addEventListener('input',()=>{syncDisc(C.discR);renderCalc()});
C.disc.addEventListener('input',()=>{syncDisc(C.disc);renderCalc()});
q('calcForm').addEventListener('input',e=>{if(e.target!==C.discR&&e.target!==C.disc)renderCalc()});
q('calcForm').addEventListener('submit',e=>e.preventDefault());
C.tm.addEventListener('input',renderCalc);
syncDisc(C.discR);renderCalc();
/* ---------- ads break-even ---------- */
const Ad={price:q('aPrice'),profit:q('aProfit'),cpc:q('aCpc'),cr:q('aCr')};
const adsRex=q('adsRex');
let adsReady=false;
function renderAds(){
 const price=Math.max(0,num(Ad.price)),prof=num(Ad.profit),cpc=Math.max(0,num(Ad.cpc)),cr=Math.max(0,num(Ad.cr))/100;
 const be=prof>0?price/prof:Infinity,roas=cpc>0?price*cr/cpc:0,max=Math.max(0,prof*cr),cps=cr>0?cpc/cr:Infinity;
 const ratio=isFinite(be)&&be>0?roas/be:0;
 const v=prof<=0||price<=0?'off':ratio>=1.25?'on':ratio>=1?'test':'off';
 const lab={on:'ADS ON',test:'TEST SMALL',off:'ADS OFF'}[v],cls={on:'v-good',test:'v-thin',off:'v-bad'}[v];
 const say={on:'Rex: ads pay here. Scale slowly and keep an eye on ROAS.',test:'Rex: barely above break-even. Test with a small daily budget.',off:prof<=0?'Rex: there\'s no profit left to spend on ads. Fix price or costs first.':'Rex: every ad sale loses money. Fix price or margin first.'}[v];
 const ch=put('aRoas',roas.toFixed(2));
 put('aBe',isFinite(be)?be.toFixed(2):'—');
 put('aMax',money(max));
 put('aCps',isFinite(cps)?money(cps):'—');
 if(ch&&!RM&&adsReady)flash($('.stats'));
 q('needle').style.transform='rotate('+Math.max(-88,Math.min(88,(ratio-1)*90)).toFixed(1)+'deg)';
 const st=q('aStamp');if(st.textContent!==lab){st.textContent=lab;st.className='stamp '+cls;void st.offsetWidth;st.classList.add('hit')}
 q('aSay').textContent=say;
 if(adsRex.dataset.verdict!==v)adsRex.dataset.verdict=v;
 $('.dial').style.setProperty('--glow',{on:'rgba(47,180,99,.16)',test:'rgba(232,176,28,.16)',off:'rgba(229,72,58,.16)'}[v]);
}
q('adsForm').addEventListener('input',renderAds);
q('adsForm').addEventListener('submit',e=>e.preventDefault());
q('aUse').addEventListener('click',()=>{const r=lastCalc||compute();Ad.price.value=r.total.toFixed(2);Ad.profit.value=Math.max(0,r.keep).toFixed(2);renderAds();goTo(q('ads'))});
renderAds();adsReady=true;
/* ---------- FAQ smooth ---------- */
$$('.faq-list details').forEach(d=>{
 const s=d.querySelector('summary');
 s.addEventListener('click',e=>{
  if(RM)return;e.preventDefault();
  if(d._busy)return;d._busy=true;
  const done=()=>{d.style.height='';d.style.transition='';d._busy=false};
  if(d.open){d.style.height=d.offsetHeight+'px';requestAnimationFrame(()=>{d.style.transition='height .35s ease';d.style.height=s.offsetHeight+'px'});setTimeout(()=>{d.open=false;done()},360)}
  else{d.style.height=s.offsetHeight+'px';d.open=true;const h=d.scrollHeight;requestAnimationFrame(()=>{d.style.transition='height .45s cubic-bezier(.2,.8,.2,1)';d.style.height=h+'px'});setTimeout(done,470)}
 });
});
/* ---------- tool cards tilt ---------- */
if(FINE&&!RM)$$('.tool').forEach(card=>{
 const inner=card.querySelector('.tool-in');
 card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;inner.style.setProperty('--ry',(x*12).toFixed(2)+'deg');inner.style.setProperty('--rx',(-y*9).toFixed(2)+'deg');inner.style.setProperty('--mx',((x+.5)*100).toFixed(1)+'%');inner.style.setProperty('--my',((y+.5)*100).toFixed(1)+'%')});
 card.addEventListener('pointerleave',()=>{inner.style.setProperty('--ry','0deg');inner.style.setProperty('--rx','0deg')});
});
/* ---------- leaks ---------- */
const cases=$$('.case'),leakTotal=q('leakTotal'),leakRex=q('leakRex');
let opened=-1;
function setOpened(n){
 if(n===opened)return;const prev=opened;opened=n;
 const amt=cases.slice(0,n+1).reduce((a,c)=>a+Number(c.dataset.amt),0);
 setNum(leakTotal,amt,v=>'−$'+Math.round(v),700);
 if(n>prev&&!RM){leakRex.classList.remove('hop');void leakRex.offsetWidth;leakRex.classList.add('hop')}
}
leakTotal._v=0;
/* ---------- video coverflow ---------- */
const flow=q('flow'),vcards=$$('.vcard'),vids=$$('.vcard video');
let sCur=1,sTgt=1,flowOn=false,flowRun=false;
function layoutFlow(s){
 const cw=vcards[0].offsetWidth,hw=flow.clientWidth/2,R=Math.max(cw*.34,Math.min(cw*.82,hw-cw*.46));
 vcards.forEach((c,i)=>{const d=i-s,ad=Math.abs(d),x=Math.sign(d)*(Math.min(ad,1)*R+Math.max(0,ad-1)*R*.32),z=-ad*cw*.6,ry=-d*36,sc=1-Math.min(ad,1.5)*.1;
  c.style.transform='translate(-50%,-50%) translate3d('+x.toFixed(1)+'px,0,'+z.toFixed(1)+'px) rotateY('+ry.toFixed(2)+'deg) scale('+sc.toFixed(3)+')';
  c.style.zIndex=String(100-Math.round(ad*10));c.classList.toggle('front',ad<.5)});
 const idx=Math.round(s);
 vids.forEach((v,i)=>{if(i===idx&&flowOn){if(v.paused){const p=v.play();if(p&&p.catch)p.catch(()=>{})}}else if(!v.paused)v.pause()});
}
function flowLoop(){sCur+=(sTgt-sCur)*.14;if(Math.abs(sTgt-sCur)<.002)sCur=sTgt;layoutFlow(sCur);if(sCur!==sTgt)requestAnimationFrame(flowLoop);else flowRun=false}
const goFlow=t=>{sTgt=Math.max(0,Math.min(2,t));if(RM){sCur=sTgt;layoutFlow(sCur);return}if(!flowRun){flowRun=true;requestAnimationFrame(flowLoop)}};
vcards.forEach((c,i)=>c.addEventListener('click',()=>goFlow(i)));
new IntersectionObserver(es=>es.forEach(e=>{flowOn=e.isIntersecting;layoutFlow(sCur)}),{threshold:.25}).observe(flow);
addEventListener('resize',()=>layoutFlow(sCur));
layoutFlow(sCur);
/* ---------- scroll scenes ---------- */
let lenis=null;
const hdrH=()=>$('.top').getBoundingClientRect().height;
function goTo(t){const y=t===0?0:Math.max(0,Math.round(t.getBoundingClientRect().top+scrollY-hdrH()-12));if(lenis)lenis.scrollTo(y,{duration:1.2});else scrollTo({top:y,behavior:RM?'auto':'smooth'})}
if(hasG&&!RM){
 if(window.Lenis){try{lenis=new window.Lenis({lerp:.1,smoothWheel:true});lenis.on('scroll',ST.update);G.ticker.add(t=>lenis.raf(t*1000));G.ticker.lagSmoothing(0)}catch(e){lenis=null}}
 const mm=G.matchMedia();
 mm.add({desk:'(min-width: 980px) and (min-height: 640px)',mob:'(max-width: 979.98px), (max-height: 639.98px)'},ctx=>{
  const {desk}=ctx.conditions;
  /* hero 3D dashboard */
  if(desk){
   G.set('.chip',{z:60});
   const tl=G.timeline({scrollTrigger:{trigger:'#top',start:'top top',end:'+=110%',scrub:.8,pin:'.hero-pin',anticipatePin:1}});
   tl.fromTo('#dash',{rotationY:-18,rotationX:9},{rotationY:20,rotationX:-6,ease:'none'},0)
     .to('.chip',{z:i=>[84,90,96][i],x:i=>[6,14,22][i],ease:'none'},0)
     .to('.giant',{xPercent:-24,ease:'none'},0)
     .to('.rings svg',{rotation:110,scale:1.12,ease:'none'},0)
     .to('.cols.c1',{yPercent:-10,ease:'none'},0).to('.cols.c2',{yPercent:-16,ease:'none'},0)
     .to('.hero-rex',{x:-24,rotation:-3,ease:'none'},0)
     .to('.hero-copy',{y:-36,ease:'none'},0);
  }else{
   G.fromTo('#dash',{rotationY:-12,rotationX:7},{rotationY:12,rotationX:-4,ease:'none',scrollTrigger:{trigger:'.hero-visual',start:'top 85%',end:'bottom top',scrub:.6}});
   G.set('.chip',{z:40});
   G.to('.giant',{xPercent:-20,ease:'none',scrollTrigger:{trigger:'#top',start:'top top',end:'bottom top',scrub:.6}});
  }
  /* leaks: pinned doors on desktop */
  if(desk){
   cases.forEach(c=>c.classList.add('gs'));
   const tl=G.timeline({scrollTrigger:{trigger:'.leaks-pin',start:'top top',end:'+=170%',scrub:.6,pin:'.leaks-pin',anticipatePin:1},onUpdate:()=>{const t=tl.time();let n=-1;cases.forEach((c,i)=>{if(t>=i*1.1+.75)n=i});setOpened(n)}});
   cases.forEach((c,i)=>{const at=i*1.1;
    tl.to(c.querySelector('.dl'),{rotationY:-96,duration:1,ease:'power2.inOut'},at)
      .to(c.querySelector('.dr'),{rotationY:96,duration:1,ease:'power2.inOut'},at)
      .to(c.querySelectorAll('.door'),{opacity:0,duration:.3,ease:'none'},at+.72)
      .to(c.querySelector('.seal'),{scale:.3,opacity:0,duration:.45,ease:'power2.in'},at)
      .fromTo(c.querySelector('.case-in'),{scale:.93,opacity:.35},{scale:1,opacity:1,duration:.8,ease:'power2.out'},at+.2)});
   tl.to({},{duration:.5});
  }else{
   cases.forEach((c,i)=>ST.create({trigger:c,start:'top 72%',onEnter:()=>{c.classList.add('open');setTimeout(()=>setOpened(Math.max(opened,i)),500)}}));
  }
  /* tool cards rotate with scroll */
  if(desk)G.fromTo('.tool',{rotationY:9,rotationX:4},{rotationY:-9,rotationX:-2,ease:'none',scrollTrigger:{trigger:'#tools',start:'top bottom',end:'bottom top',scrub:.6}});
  /* coverflow driven by scroll */
  if(desk){
   ST.create({trigger:'.social-pin',start:'top top',end:'+=120%',pin:'.social-pin',scrub:true,anticipatePin:1,onUpdate:s=>goFlow(s.progress*2.2-.1)});
  }else{
   ST.create({trigger:flow,start:'top 75%',end:'bottom 25%',onUpdate:s=>goFlow(s.progress*2)});
  }
  return ()=>{cases.forEach(c=>c.classList.remove('gs'))};
 });
 const refresh=()=>ST.refresh();
 addEventListener('load',refresh);
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refresh);
}else{
 /* no GSAP or reduced motion: open the cases as they come into view, keep everything readable */
 const caseIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const i=cases.indexOf(e.target);e.target.classList.add('open');setOpened(Math.max(opened,i));caseIO.unobserve(e.target)}}),{threshold:.35});
 cases.forEach(c=>caseIO.observe(c));
}
$$('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href');const t=id==='#top'?0:document.querySelector(id);if(t===null)return;e.preventDefault();goTo(t)}));
