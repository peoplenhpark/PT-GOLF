const assert=require('assert/strict'),audit=require('../../docs/PT_GOLF_COMMON_PRINCIPLES_AUDIT_20261207.json'),snapshot=require('./personal-snapshot.cjs');
module.exports=async(browser,base)=>{const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await c.newPage();try{
await c.route(u=>u.hostname.includes('youtube')||u.hostname.includes('tiktok'),r=>r.fulfill({contentType:'text/html',body:'<html>Playback fixture</html>'}));
await p.goto(base+'#golf/videos?golfSeen=all');await p.locator('.g-summary-list').waitFor();const before=await snapshot(p);assert.equal(await p.locator('.g-summary-row').count(),349);
for(const row of await p.locator('.g-summary-row').all()){assert.equal(await row.locator('dl>div').count(),3);assert.equal(await row.locator('img').count(),0);}
let cards=0,moments=0;for(const owner of [...new Set(audit.records.filter(x=>x.kind!=='golf').map(x=>x.owner))]){await p.goto(base+'#exercise/'+owner);await p.locator('.d-title').waitFor();for(const section of await p.locator('.training-video').all()){cards++;assert.equal(await section.locator('.training-video-summary>div').count(),3);assert.equal(await section.locator('.training-video-details').getAttribute('open'),null);assert.equal(await section.locator('img:visible,iframe:visible').count(),0);const id=await section.getAttribute('data-source-video'),url=await section.locator('.training-video-title').getAttribute('href');assert(url.includes(id));
const guide=await section.evaluate(e=>window.TrainingVideoGuides[e.dataset.sourceVideo]);
assert(guide,id);
assert.deepEqual(await section.locator('.training-video-summary dt').allTextContents(),['핵심','내용','확인']);
assert.deepEqual(await section.locator('.training-video-summary dd').allTextContents(),[guide.core,guide.method,guide.check]);
assert.equal(await section.locator('.training-video-title').getAttribute('target'),'_blank');}}
assert.equal(cards,61);
const reviews=await p.evaluate(()=>SourceReviews.data.golf);for(const [id,r]of Object.entries(reviews)){await p.goto(base+'#golf/videos/'+id);await p.locator('.g-moments').waitFor();const links=p.locator('.g-moments a');assert.equal(await links.count(),r.moments.length);for(const [i,m]of r.moments.entries()){assert((await links.nth(i).getAttribute('href')).includes('t='+m.s+'s'));moments++;}}assert.equal(moments,38);
await p.goto(base+'#exercise/ht_bulgarian_split_squat');await p.locator('.d-title').waitFor();for(const width of [320,390,430])for(const theme of ['light','dark']){await p.setViewportSize({width,height:844});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await p.locator('.training-video-title').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44)));}
await p.locator('.training-video-details>summary').first().click();assert(await p.locator('.pt-video-moment').first().isVisible());assert(!((await p.locator('.training-evidence').allTextContents()).join(' ')).includes('개인 PT 처방과 구분합니다.'));
assert.deepEqual(await snapshot(p),before);console.log('PASS: 349 golf/61 PT HT compact source cards, direct titles, closed media,38 existing detail moments, mobile sizes/themes and personal storage.');
}finally{await c.close();}};
