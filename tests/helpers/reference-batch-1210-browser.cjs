const assert=require('assert/strict'),a=require('../../docs/PT_GOLF_REVIEW_20261210.json'),snapshot=require('./personal-snapshot.cjs');module.exports=async(browser,base)=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await c.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:'Source fixture'}));try{
await p.goto(base+'#golf/videos?golfSeen=all');await p.locator('.g-summary-list').waitFor();const before=await snapshot(p);await p.goto(base+'#home');await p.locator('.home-simple>.new-video-entry').click();
await p.locator('#batch-title').waitFor();
const jan='pSK3uLk9lCQ gWiJ1kg9yM0 OHBn39H3heg zgouD_IEHQ8 oAbbDGoo1Ek ww2CYf7myCI WY_MU6a8tX0 5f-Ctscz97c rVwvfivzyos N3LdgJcnamY mCefI_NsO7w svOF41Kapr0 0QGicqpWoN8 vDH8FZI1NL0 AhBFT34CMZY 3fD6fz_cLF0 e9Qdk7xU5Z4 uTUvId9xIP8 NRJIeKIw7c4 Nc5BKBLmvgg 3P0aBBo12YU Lz0iif5_Myk'.split(' '),both=jan.filter((_,i)=>i%11!==10);
for(const filter of ['','priority','first']){
 if(filter)await p.selectOption('#batch-category',filter);
 assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),filter?both:jan);
}
await p.goto(base+'#golf/added?sourceId=20261228');
const dual='SCxVWwSGZ4M';
for(const filter of ['','priority','first']){
 if(filter)await p.selectOption('#batch-category',filter);
 assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),[dual]);
}
await p.goto(base+'#golf/added?sourceId=20261227');
await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===33);
const batchIds=["TjIeRoSb5_Y","45IvkKPhRdY","cFllM5g1hwU","gik3rLW4pak","SFWqpRG9odU","65E3JIXeFJc","VxjTr1FgWpY","ZhiT40H7Jm0","S0NjRBD-3vM","uvREHQpq-Nc","tmM_mi7G0QA","zH4U_ojPDVw","sKk_WXbsP4c","uSzQzKFibBk","0IDr_eRewqw","ZhI0Bc0_9ec","CYtNuYe__Ew","M9j2js1Gh5I","lgkox06ECoQ","-c33FKxnXxc","7InJ1DBTRTY","VjKyeO_edfI","8rwEC7KQE90","Stoo7RRQa9U","HbISd0N4w8I","edr7AOwu5J0","fj7Gkv3rlyc","-FgZq1vJ774","Jr9SRAzO-FE","pM8pzNKxy4w","9LqPGvRhugY","E0_e94MpOlc","Vf43oHKXjpg"],latest=["SFWqpRG9odU","uvREHQpq-Nc","0IDr_eRewqw","CYtNuYe__Ew","lgkox06ECoQ","-c33FKxnXxc","7InJ1DBTRTY","VjKyeO_edfI","8rwEC7KQE90","-FgZq1vJ774","Jr9SRAzO-FE","pM8pzNKxy4w","Vf43oHKXjpg"];
assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),batchIds);
await p.selectOption('#batch-category','priority');
await p.waitForFunction(()=>location.hash.includes('cat=priority'));
assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),latest);
await p.goto(base+'#golf/added?sourceId=20261226');
await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===4);
const four=["v1gU_5Tvxs0","VUg8-fgI_3c","FZUWehwKMDU","QxJMRlQmJlI"];
assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),four);
await p.selectOption('#batch-category','priority');
await p.waitForFunction(()=>location.hash.includes('cat=priority'));
assert.equal(await p.locator('.batch-video').count(),4);
await p.goto(base+'#golf/added?sourceId=20261219');
await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===1);
assert.equal(await p.locator('.batch-video').getAttribute('data-summary-id'),'A4oAsIukUng');
await p.goto(base+'#golf/added?sourceId=20261218');
await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===22);
assert.deepEqual(await p.locator('.batch-video').evaluateAll(es=>es.slice(0,3).map(e=>e.dataset.summaryId)),['NR34HF28IUs','5DhV3U7TdBM','hd9RdzHcJTA']);
await p.selectOption('#batch-category','priority');
await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===15);
const priorityIds=await p.locator('.batch-video').evaluateAll(es=>es.map(e=>e.dataset.summaryId));
await p.goto(base+'#golf/added?sourceId=20261210');await p.waitForFunction(()=>document.querySelectorAll('.batch-video').length===18);await p.locator('#batch-title').waitFor();assert.equal(await p.locator('.batch-video').count(),18);assert.equal(await p.locator('[data-g-seen=unseen][aria-current=page]').count(),1);assert.equal(await p.locator('.batch-tools').getAttribute('open'),null);assert.equal(await p.locator('.batch-page img').count(),0);
for(const [cat,count]of [['approach',2],['driver',7],['iron',4],['backswing',1],['downswing',1],['general',3],['',18]]){await p.locator('#batch-category').selectOption(cat);assert.equal(await p.locator('.batch-video').count(),count);}
for(const id of a.newIds){const row=p.locator('[data-summary-id="'+id+'"]');assert.equal(await row.locator('dl>div').count(),3);assert.equal(await row.locator('.g-summary-title').getAttribute('href'),'https://www.youtube.com/watch?v='+id);await row.locator('.summary-disclosure').tap();assert.equal(await row.locator('.summary-disclosure').getAttribute('aria-expanded'),'true');await row.locator('.summary-disclosure').tap();}

await p.goto(base+'#golf/group/recommended?golfSeen=all');
await p.setViewportSize({width:320,height:667});
const priorityLink=p.locator('.g-category-extra a[href*="/recommended"] + a[href*="/priority"]');
assert.equal(await priorityLink.innerText(),'우선 연습');
await priorityLink.tap();
await p.locator('.g-priority').waitFor();
assert.deepEqual(await p.locator('.g-priority .g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)), [...both,dual,...latest,...four,'A4oAsIukUng',...priorityIds]);
assert.equal(await p.locator('.g-priority img').count(),0);
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.locator('[data-g-seen=unseen]').tap();
await p.reload();
await p.locator('.g-priority').waitFor();
assert.equal(await priorityLink.getAttribute('aria-current'),'page');
assert.deepEqual(await p.locator('.g-priority .g-summary-row').evaluateAll(es=>es.slice(0,34).map(e=>e.dataset.summaryId)),[...both,dual,...latest]);
const firstLink=p.locator('.g-category-extra a[href*="/priority"] + a[href*="/first"]');
assert.equal(await firstLink.innerText(),'우선 노출');
for(const width of [320,390,430]){
  await p.setViewportSize({width,height:667});
  const a=await priorityLink.boundingBox(),b=await firstLink.boundingBox();
  assert(a.y===b.y&&b.x>a.x&&b.height>=44&&b.x+b.width<=width);
}
await firstLink.tap();
await p.locator('.g-first').waitFor();
assert.equal(await p.locator('[data-g-seen=all]').getAttribute('aria-current'),'page','우선 노출 기본값은 우선 연습의 필터와 독립적');
await p.locator('[data-g-seen=all]').tap();
await p.reload();
await p.locator('.g-first').waitFor();
assert.equal(await firstLink.getAttribute('aria-current'),'page');
assert.deepEqual(await p.locator('.g-first .g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),[...both,dual,'NR34HF28IUs','5DhV3U7TdBM','hd9RdzHcJTA']);
assert.equal(await p.locator('.g-first .g-summary-title').count(),24);
assert.equal(await p.locator('.g-first img').count(),0);
// Simulate a newer registration only in this page.
const savedDate=await p.evaluate(()=>{
  const item=GolfContent.videos.find(v=>v.id==='hd9RdzHcJTA'),old=item.addedAt;
  GolfContent.videos[GolfContent.videos.indexOf(item)]={...item,addedAt:'2026-12-29'};
  return old;
});
await p.locator('[data-g-seen=unseen]').tap();
const order=[...both,'hd9RdzHcJTA',dual,'NR34HF28IUs','5DhV3U7TdBM'];
assert.deepEqual(await p.locator('.g-first .g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),order);
await p.goto(base+'#golf/videos?golfSeen=all');
await p.locator('.g-summary-page').waitFor();
assert.deepEqual(await p.locator('.g-summary-row').evaluateAll(es=>es.slice(0,24).map(e=>e.dataset.summaryId)),order);
await p.evaluate(date=>{const i=GolfContent.videos.findIndex(v=>v.id==='hd9RdzHcJTA');GolfContent.videos[i]={...GolfContent.videos[i],addedAt:date};},savedDate);
await p.goto(base+'#golf/group/recommended?golfSeen=all');await p.locator('.g-recommended').waitFor();assert.equal(await p.locator('.g-summary-row').count(),67);const guide=p.locator('.g-recommendation-guide');assert.equal(await guide.getAttribute('open'),null);assert(await guide.evaluate(e=>!!(e.compareDocumentPosition(e.parentElement.querySelector('.g-summary-list'))&Node.DOCUMENT_POSITION_FOLLOWING)));for(const width of [320,390,430])for(const theme of ['light','dark']){await p.setViewportSize({width,height:667});await p.evaluate(t=>{document.documentElement.dataset.theme=t;scrollTo(0,0);},theme);const bounds=await guide.locator('summary').boundingBox();assert(bounds.y>=0&&bounds.y+bounds.height<667,JSON.stringify({width,theme,bounds,scroll:await p.evaluate(()=>scrollY)}));assert(bounds.height>=44);await guide.locator('summary').tap();assert.equal(await guide.getAttribute('open'),'');assert.equal(await guide.locator('a:visible').count(),8);assert(await guide.locator('a').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44)));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await guide.locator('summary').tap();assert.equal(await guide.getAttribute('open'),null);}
await p.setViewportSize({width:320,height:667});
const channels=p.locator('.g-channel-filter a');
const assertNewestRecommendations=async()=>{
  const rows=await p.locator('.g-recommended .g-summary-row').evaluateAll(es=>{
    const order=new Map(GolfContent.videos.map((v,index)=>[v.id,{date:Date.parse(v.addedAt)||0,index}]));
    return es.map(e=>order.get(e.dataset.summaryId));
  });
  assert.deepEqual(rows,[...rows].sort((a,b)=>b.date-a.date||a.index-b.index));
};
await assertNewestRecommendations();
await p.locator('[data-g-seen=unseen]').tap();
await p.locator('[data-g-seen=unseen][aria-current]').waitFor();
await assertNewestRecommendations();
await p.locator('[data-g-seen=all]').tap();
await p.locator('[data-g-seen=all][aria-current]').waitFor();
for(const [i,count] of [[1,20],[2,21],[3,4],[4,8],[5,2],[6,8],[7,3],[0,67]]){
  await channels.nth(i).tap();
  await p.waitForFunction(n=>document.querySelectorAll('.g-recommended .g-summary-row').length===n,count);
  assert.equal(await channels.nth(i).getAttribute('aria-current'),'page');
  await assertNewestRecommendations();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(i===3){
    await p.locator('[data-g-seen=unseen]').tap();
    await p.reload();
    await p.locator('[data-summary-id="soxwGJ-z5HI"]').waitFor();
    assert.equal(await p.locator('.g-summary-row').count(),4);
    await p.locator('[data-g-seen=all]').tap();
  }
}
for(const id of ['soxwGJ-z5HI','oFFUu--xxSQ','mo88R8n-gj0'])assert.equal(await p.locator('[data-summary-id="'+id+'"]').count(),1);await p.locator('.g-category-guide>summary').click();assert.equal(await p.locator('.g-recommended-sources a[href="https://mzgolf.wellife.info"]').count(),1);assert.equal(await p.locator('.g-recommended-sources a').count(),8);
for(const entry of a.entries){await p.goto(base+'#golf/videos/'+entry.id);await p.locator('#g-video-memo').waitFor();assert.equal(await p.locator('.g-frame img').count(),0);assert.equal(await p.locator('.g-moments a').count(),entry.moments.length);for(const [i,m]of entry.moments.entries())assert((await p.locator('.g-moments a').nth(i).getAttribute('href')).includes('t='+m.s+'s'));}
await p.goto(base+'#golf/added?sourceId=20261210');await p.locator('#batch-title').waitFor();for(const width of [320,390,430])for(const theme of ['light','dark']){await p.setViewportSize({width,height:667});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert((await p.locator('.g-summary-title').first().boundingBox()).y+44<667);}
const first=p.locator('[data-summary-id="fUOnV-K-i_M"]'),[pop]=await Promise.all([p.waitForEvent('popup'),first.locator('.g-summary-title').click()]);await pop.waitForLoadState();await pop.close();await p.bringToFront();await p.evaluate(()=>dispatchEvent(new Event('focus')));await p.waitForFunction(()=>!document.querySelector('[data-summary-id="fUOnV-K-i_M"]'));await p.locator('[data-g-seen=all]').click();assert.equal(await p.locator('.batch-video').count(),18);assert.equal(await p.locator('[data-summary-id="fUOnV-K-i_M"] .g-seen-control').getAttribute('aria-pressed'),'true');assert.deepEqual(await snapshot(p),before);assert.deepEqual(errors,[]);console.log('PASS: latest18 automatic categories,67 recommendations/channel/site links,18 frameless details/24 moments,unseen/all return, mobile themes and private records.');}finally{await c.close();}};
