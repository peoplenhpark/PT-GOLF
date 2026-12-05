const assert=require('node:assert/strict');
module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(base+'#golf/videos');await p.locator('.g-summary-row').first().waitFor();
  const routes=await p.evaluate(()=>[...new Set(['all','recent',...GolfContent.videoSections.map(s=>s.id),...GolfContent.videoGroups.map(g=>g.id),...Object.keys(GolfContent.videoCollections),...Object.keys(GolfContent.groupAliases)])]);
  for(const id of routes){
   await p.goto(base+'#golf/group/'+id);await p.locator('.g-hub').waitFor();
   const rows=await p.locator('.g-summary-row').evaluateAll(es=>es.map(el=>{const a=el.querySelector('.g-summary-title'),v=GolfContent.videos.find(v=>v.id===el.dataset.summaryId);return {id:v.id,lines:el.querySelectorAll('dl>div').length,href:a.getAttribute('href'),target:a.target,expected:v.platform==='tiktok'&&v.localSource?'media/golf-videos/player.html?video='+encodeURIComponent(v.id):(v.sourceUrl||'https://www.youtube.com/watch?v='+GolfContent.sourceIdFor(v)),detail:!!el.querySelector('.g-summary-detail'),text:[...el.querySelectorAll('dd')].every(e=>e.textContent.trim())};}));
   assert.equal(await p.locator('.g-hub img').count(),0,id+' no images');assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,id+' unique rows');
   for(const row of rows){assert.equal(row.lines,3,id);assert.equal(row.href,row.expected,id+' direct source');assert.equal(row.target,'_blank');assert(row.detail&&row.text,id+' summary + separate notes');}
   for(const theme of ['light','dark'])for(const width of [320,390,768]){await p.setViewportSize({width,height:844});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' '+width+' '+theme);}
  }
  assert.deepEqual(errors,[]);console.log('PASS: every category, collection and legacy route: image-free unique 3-line rows, direct source titles, separate notes, 320/390/768 light/dark without overflow.');
 }finally{await context.close();}
};
