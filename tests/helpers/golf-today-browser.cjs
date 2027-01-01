const assert=require('node:assert/strict');
module.exports=async(browser,base)=>{
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 try{
  const p=await c.newPage(),errors=[];
  p.setDefaultTimeout(9000);
  p.on('pageerror',e=>errors.push(e.message));
  const previous=JSON.stringify(['SCxVWwSGZ4M','pM8pzNKxy4w','QxJMRlQmJlI']);
  await p.addInitScript(value=>localStorage.setItem('ptgolf_today_picks_v1',value),previous);
  await p.goto(base+'#golf/now');
  const picks=p.locator('.today-focus .today-source');
  await picks.first().waitFor();
  const ids=['rVwvfivzyos','e9Qdk7xU5Z4','NRJIeKIw7c4','ww2CYf7myCI','5f-Ctscz97c'];
  assert.deepEqual(await picks.evaluateAll(es=>es.map(a=>a.dataset.videoSource)),ids);
  assert(await p.evaluate(ids=>ids.every(id=>GolfContent.referenceCollections.find(x=>x.id==='20270102').practice.includes(id)),ids));
  assert.equal(await p.locator('.today-drill').count(),5);
  assert.equal(await p.evaluate(()=>localStorage.getItem('ptgolf_today_picks_v1')),previous);
  assert.deepEqual(await picks.evaluateAll(es=>es.map(a=>a.textContent.slice(0,5))),['1. 출발','2. 이완','3. 하강','4. 전환','5. 통과']);
  assert.equal(await p.locator('.today-drill>div:visible').count(),10);
  assert(await picks.evaluateAll(es=>es.every(a=>a.href.includes(a.dataset.videoSource))));
  const before=await p.evaluate(()=>localStorage.getItem('ptgolf_learning_v1'));
  for(const width of [320,390,430]){
   await p.setViewportSize({width,height:844});
   for(const id of ['driver','iron','short','wood','putter']){
    await p.locator('[data-today-club="'+id+'"]').tap();
    const panel=p.locator('#today-club');
    assert(await panel.isVisible());
    assert(await panel.locator('a[href^="#golf/videos?golfClub='+id+'"]').isVisible());
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
  }
  await p.locator('.today-picker summary').tap();
  await p.locator('.today-picker input:checked').first().uncheck();
  await p.locator('[data-pick-save]').tap();
  await p.reload();await picks.first().waitFor();assert.deepEqual(await picks.evaluateAll(es=>es.map(a=>a.dataset.videoSource)),ids.slice(1));
  await p.locator('.today-links [aria-controls="g-stage-impact"]').click();
  assert.equal(await p.evaluate(()=>document.activeElement.id),'g-stage-impact');
  for(const route of ['videos','group/priority','group/first','group/demo','field','group/recommended']){
   await p.goto(base+'#golf/'+route);
   await p.waitForFunction(route=>location.hash.startsWith('#golf/'+route+'?')&&document.querySelector('.g-seen-filter [aria-current]'),route);
   assert.equal(await p.locator('.g-seen-filter [aria-current]').getAttribute('data-g-seen'),['videos','group/recommended'].includes(route)?'unseen':'all',route);
  }
  await p.locator('.g-video-categories a').filter({hasText:'우선 연습'}).click();
  await p.locator('.g-priority').waitFor();
  await p.locator('[data-g-seen=unseen]').click();
  await p.goto(base+'#golf/group/demo');
  await p.locator('.g-seen-filter [data-g-seen=all][aria-current]').waitFor();
  await p.goto(base+'#golf/group/priority');
  await p.locator('.g-priority').waitFor();
  assert.equal(await p.locator('.g-seen-filter [aria-current]').getAttribute('data-g-seen'),'unseen');
  assert.equal(await p.evaluate(()=>localStorage.getItem('ptgolf_learning_v1')),before);
  assert.deepEqual(errors,[]);
  console.log('PASS: golf today, clubs, custom picks, stages, category preferences and intact records.');
 }finally{await c.close()}
};
