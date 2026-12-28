const assert=require('node:assert/strict');
module.exports=async(browser,base,screenshot)=>{
 const context=await browser.newContext({viewport:{width:390,height:844}}),p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const openTools=async()=>{const tools=p.locator('.g-category-tools');await tools.waitFor({state:'attached'});if(await tools.count()&&await tools.getAttribute('open')===null)await tools.locator(':scope>summary').click();};
 try{
  await p.goto(base+'#golf/group/all?golfSeen=all');await openTools();await p.locator('.g-club-filters').waitFor();
  assert.equal(await p.locator('.g-video-groups>a>strong').count(),4);
  assert.equal(await p.locator('.g-club-filters a').count(),10);
  const counts=await p.evaluate(()=>GolfContent.videos.reduce((o,v)=>{const k=GolfContent.clubFor(v).value;o[k]=(o[k]||0)+1;return o;},{}));
  const strip=p.locator('.g-quick-clubs');
  for(const width of [320,390,430]){
   await p.setViewportSize({width,height:844});
   assert(await strip.evaluate(el=>el.scrollWidth>el.clientWidth&&el.clientHeight<=48&&
     [...el.children].every(a=>a.offsetTop===el.firstElementChild.offsetTop&&a.offsetHeight>=44)&&
     document.documentElement.scrollWidth<=innerWidth));
  }
  for(const club of Object.keys(counts)){
   await openTools();await p.locator('[data-g-club="'+club+'"]').click();assert(p.url().includes('golfClub='+club));
   await openTools();await p.locator('.g-club-filters [aria-current=page]').waitFor();
   assert(await strip.evaluate(el=>{
    const r=el.querySelector('[aria-current="page"]').getBoundingClientRect(),b=el.getBoundingClientRect();
    return r.left>=b.left-1&&r.right<=b.right+1;
   }),club);
   assert.equal(await p.locator('.g-summary-row').count(),counts[club]);
   assert(await p.locator('.g-summary-row').evaluateAll((es,k)=>es.every(e=>GolfContent.clubFor(GolfContent.videos.find(v=>v.id===e.dataset.summaryId)).value===k),club));
   await p.reload();await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('[data-g-club="'+club+'"]').getAttribute('aria-current'),'page');
  }
  await openTools();await p.locator('[data-g-club=driver]').click();
  await p.locator('.g-summary-detail[href*="JoUx0gIzdng"]').click();await p.locator('#g-video-memo').waitFor();
  assert(p.url().includes('golfClub=driver'));assert.equal(await p.locator('.g-placement .g-club-badge').first().innerText(),'드라이버');
  await p.locator('#g-video-memo').fill('클럽 필터 후에도 보존');await p.locator('[data-g-form=video] button').click();await p.locator('[data-g=favorite-video]').click();
  await p.goBack();await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('[data-g-club=driver]').getAttribute('aria-current'),'page');
  await p.locator('.g-video-groups a[href*="group/downswing"]').click();assert(p.url().includes('golfClub=driver'));
  await p.locator('.g-subsections a[href*="downswing-path"]').click();assert(p.url().includes('golfClub=driver'));await p.locator('.g-category-guide>summary').click();assert(await p.locator('.g-practice-columns').isVisible());
  await openTools();await p.locator('[data-g-club=both]').click();assert.equal(await p.locator('.g-summary-row').count(),await p.evaluate(()=>GolfContent.videos.filter(v=>GolfContent.clubFor(v).value==='both'&&(GolfContent.videoGroupFor(v).id==='downswing-path'||(v.sharedGroups||[]).includes('downswing-path'))).length));assert.equal(await p.getByText('조건에 맞는 영상이 없습니다.',{exact:true}).count(),await p.locator('.g-summary-row').count()?0:1);
  await openTools();await p.locator('[data-g-club=""]').click();assert(!p.url().includes('golfClub='));assert((await p.locator('.g-summary-detail').count())>0);
  await p.goto(base+'#golf/video-favorites?golfClub=iron');await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('.g-summary-detail').count(),0);
  await openTools();await p.locator('[data-g-club=driver]').click();assert.equal(await p.locator('.g-summary-detail').count(),1);
  await p.locator('.g-summary-detail').click();await p.locator('#g-video-memo').waitFor();assert.equal(await p.locator('#g-video-memo').inputValue(),'클럽 필터 후에도 보존');
  await p.goto(base+'#golf/group/common');await openTools();await p.locator('.g-club-filters').waitFor();assert.match(await p.locator('#g-group-common').innerText(),/여러 구간 연결/);
  assert.equal(await p.locator('.g-summary-detail').count(),await p.evaluate(()=>GolfContent.videoGroups.find(g=>g.id==='common').videoIds.length));await openTools();await p.locator('[data-g-club=both]').click();assert.equal(await p.locator('.g-summary-detail').count(),await p.evaluate(()=>GolfContent.videos.filter(v=>GolfContent.videoGroupFor(v).id==='common'&&GolfContent.clubFor(v).value==='both').length));
  for(const theme of ['light','dark'])for(const width of [320,390,768]){
   await p.setViewportSize({width,height:844});await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.goto(base+'#golf/group/all?golfClub=unknown');await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('.g-summary-detail').count(),counts.unknown??0);
  assert.equal(await p.locator('.g-summary-detail[href*="2tam4sbJQtM"]').count(),0);
  await p.goto(base+'#golf/group/all?golfClub=iron');await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('.g-summary-detail').count(),counts.iron);
  {await require('./check-video-order.cjs')(p);assert.equal(await p.locator('.g-summary-detail[href="#golf/videos/2tam4sbJQtM?golfClub=iron"]').count(),1);}
  await p.goto(base+'#golf/group/backswing');await openTools();await p.locator('.g-club-filters').waitFor();{await require('./check-video-order.cjs')(p);assert.equal(await p.locator('.g-summary-detail[href="#golf/videos/2tam4sbJQtM"]').count(),1);}
  if(screenshot){await p.setViewportSize({width:390,height:844});await p.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));await p.screenshot({path:screenshot});}
  await p.goto(base+'#golf/group/recent?golfClub=iron');await openTools();await p.locator('.g-club-filters').waitFor();assert(await p.locator('.g-summary-row').evaluateAll(es=>es.every(e=>GolfContent.clubFor(GolfContent.videos.find(v=>v.id===e.dataset.summaryId)).value==='iron')));
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await context.setOffline(true);await p.reload();await openTools();await p.locator('.g-club-filters').waitFor();assert.equal(await p.locator('[data-g-club=iron]').getAttribute('aria-current'),'page');await context.setOffline(false);
  assert.deepEqual(errors,[]);console.log('PASS: club counts/filter scope, history/reload/offline, section/subsection links, empty/reset, favorites/memo, multi-stage distinction, pinned guide and mobile themes.');
 }finally{await context.close();}
};
