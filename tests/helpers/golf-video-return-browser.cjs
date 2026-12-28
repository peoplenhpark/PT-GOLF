const assert=require('node:assert/strict'),personalSnapshot=require('./personal-snapshot.cjs');
module.exports=async(browser,base)=>{
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await c.route('https://www.youtube.com/**',r=>r.fulfill({contentType:'text/html',body:'<title>External video fixture</title><p>Video return test</p>'}));
 const scrollToRow=async(n=5)=>{await p.locator('.g-summary-row').nth(n).evaluate(el=>scrollTo(0,scrollY+el.getBoundingClientRect().top-320));await p.waitForTimeout(150);return {hash:new URL(p.url()).hash,y:await p.evaluate(()=>scrollY),id:await p.locator('.g-summary-row').nth(n).getAttribute('data-summary-id')};};
 const returned=async(saved)=>{await p.waitForFunction(y=>Math.abs(scrollY-y)<3,saved.y);assert.equal(new URL(p.url()).hash,saved.hash);assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);assert.match(await p.locator('.g-category-tools>summary').innerText(),/드라이버/);};
 const openSource=async saved=>{const [popup]=await Promise.all([p.waitForEvent('popup'),p.locator('[data-summary-id="'+saved.id+'"] .g-summary-title').click()]);await popup.waitForLoadState();return popup;};
 try{
  await p.goto(base+'#golf/group/backswing?golfSeen=all');await p.locator('.g-summary-row').first().waitFor();await p.locator('.g-category-tools>summary').click();await p.locator('[data-g-club=driver]').click();await p.locator('.g-summary-row').nth(5).waitFor();
  const personal=await personalSnapshot(p);
  let saved=await scrollToRow(),popup=await openSource(saved);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));scrollTo(0,0);});await p.waitForTimeout(100);
  await popup.close();await p.bringToFront();await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));});await returned(saved);
  // A discarded/reloaded app document still restores the outgoing source checkpoint.
  saved=await scrollToRow(7);popup=await openSource(saved);await p.reload();await p.locator('.g-summary-row').first().waitFor();await returned(saved);await popup.close();await p.bringToFront();
  // Returning from a different viewport keeps the same video at its previous visual offset.
  saved=await scrollToRow(6);const top=await p.locator('[data-summary-id="'+saved.id+'"]').evaluate(el=>el.getBoundingClientRect().top);popup=await openSource(saved);await p.setViewportSize({width:320,height:844});await popup.close();await p.bringToFront();await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.waitForFunction(({id,top})=>Math.abs(document.querySelector('[data-summary-id="'+id+'"]').getBoundingClientRect().top-top)<3,{id:saved.id,top});
  await p.setViewportSize({width:390,height:844});
  await p.waitForFunction(()=>innerWidth===390);
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
  saved=await scrollToRow(7);
  await p.locator('.g-quick-clubs').evaluate(el=>{el.scrollLeft=el.scrollWidth;});
  await p.waitForFunction(()=>document.querySelector('.g-quick-clubs').scrollLeft>0);
  assert.equal(await p.evaluate(()=>scrollY),saved.y);
  // Both browser Back and the detail's own list link return to the selected parent/filter/position.
  await p.locator('[data-summary-id="'+saved.id+'"] .g-summary-detail').click();await p.locator('#g-video-memo').waitFor();assert.deepEqual([...new URL(await p.locator('[data-video-list-back]').getAttribute('href'),base).searchParams].sort(),[...new URL(saved.hash,base).searchParams].sort());assert.equal((await p.locator('[data-video-list-back]').getAttribute('href')).split('?')[0],saved.hash.split('?')[0]);await p.goBack();await p.locator('.g-summary-row').first().waitFor();await returned(saved);
  await p.locator('[data-summary-id="'+saved.id+'"] .g-summary-detail').click();await p.locator('#g-video-memo').waitFor();await p.reload();await p.locator('#g-video-memo').waitFor();await p.locator('[data-video-list-back]').click();await p.locator('.g-summary-row').first().waitFor();await returned(saved);
  // A fresh category is not pulled back to a prior outbound checkpoint.
  await p.locator('.g-category-tabs a[href*="group/downswing"]').click();await p.locator('#g-group-downswing-shift').waitFor();await p.waitForFunction(()=>scrollY===0);assert.match(p.url(),/group\/downswing/);await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>scrollY),0);
  assert.deepEqual(await personalSnapshot(p),personal);assert.deepEqual(errors,[]);
  console.log('PASS: mobile source popup/visibility return, discarded-document reload, category+driver+scroll preservation, browser Back and reloaded detail list return, fresh category reset, readonly personal data.');
 }finally{await c.close();}
};
