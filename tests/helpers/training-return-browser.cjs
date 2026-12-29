const assert=require('node:assert/strict');
module.exports=async(browser,base)=>{
 const c=await browser.newContext({viewport:{width:390,height:760},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 try{
  await c.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:'video'}));
  const p=await c.newPage();
  p.setDefaultTimeout(6000);
  const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
  for(const [route,width,id,selector] of [
   ['pt?cat=all',320,'pt_legpress','.list-video-title'],
   ['ht?cat=all&start=library',390,'ht_lower_six','.pt-video-moment'],
   ['home',430,'pt_legpress','.pt-video-moment']
  ]){
   await p.setViewportSize({width,height:760});
   await p.goto(base+'#'+route);
   if(route==='home'){
    await p.locator('.ht-routine-days [data-ht-day="tue"]').click();
    await p.locator('#ht-routine-basic>summary').click();
   }
   const first=p.locator('.list-guide:visible').first();
   await first.locator('summary').tap();
   const guide=p.locator('.list-guide[data-guide-id="'+id+'"]'),link=guide.locator(selector).last();
   await guide.locator('summary').tap();
   await link.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   await settle();
   const state=()=>p.evaluate(()=>({url:location.hash,ids:Array.from(document.querySelectorAll('.list-guide[open]'),d=>d.dataset.guideId),basic:document.querySelector('#ht-routine-basic')?.open,day:document.querySelector('.ht-routine-days [aria-pressed=true]')?.dataset.htDay}));
   const before=await state(),top=await link.evaluate(e=>e.getBoundingClientRect().top);
   assert.equal(before.ids.length,2);
   const [tab]=await Promise.all([c.waitForEvent('page'),link.tap()]);
   await tab.close();
   for(const reload of [false,true]){
    if(reload)await p.reload();
    await guide.waitFor({state:'attached'});
    await settle();
    assert.deepEqual(await state(),before);
    assert(await link.isVisible());
    const y=await link.evaluate(e=>e.getBoundingClientRect().top);
    assert(Math.abs(y-top)<3,route+' '+reload+' '+top+' -> '+y);
   }
  }
  console.log('PASS: PT, HT library and daily video return, two open guides, selected day, basic section and scroll after reload.');
 }finally{await c.close()}
};
