const assert=require('node:assert/strict'),personalSnapshot=require('./personal-snapshot.cjs');
module.exports=async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(base+'#golf/videos?golfSeen=all');await p.locator('.g-summary-row').first().waitFor();
  const source=p.locator('[data-summary-id="5DhV3U7TdBM"]');
  const channel=await source.locator('.g-video-channel').innerText();
  const expected=await p.evaluate(name=>GolfContent.videos.filter(v=>v.channel===name).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt)).map(v=>v.id),channel);
  await source.locator('.g-video-channel').click();
  await p.locator('.g-channel-page').waitFor();
  assert.deepEqual(await p.locator('.g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),expected);
  await p.locator('.g-category-extra a[href^="#golf/group/channel"]').click();
  const directory=p.locator('.g-channel-directory');
  await directory.waitFor();
  const counts=await p.evaluate(()=>GolfContent.videos.reduce((obj,v)=>{obj[v.channel]=(obj[v.channel]||0)+1;return obj},{}));
  assert.deepEqual(await directory.locator('a').evaluateAll(es=>Object.fromEntries(es.map(a=>[a.firstChild.textContent,parseInt(a.lastChild.textContent,10)]))),counts);
  await directory.getByText(channel,{exact:true}).click();
  await p.locator('.g-channel-page').waitFor();
  assert.deepEqual(await p.locator('.g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),expected);
  await p.locator('[data-g-seen=unseen]').click();
  await p.reload();
  await p.locator('.g-channel-page').waitFor();
  assert.deepEqual(await p.locator('.g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),expected);
  await p.goto(base+'#golf/videos?golfSeen=all');
  await p.locator('.g-summary-page').waitFor();
  await p.locator('.g-category-tabs a[href*="/demo"]').click();
  await p.locator('.g-demo').waitFor();
  const tagged=await p.evaluate(()=>GolfContent.videos.filter(v=>v.title.includes('시범')).map(v=>[v.id,v.tags||[]]));
  for(const [id,tags] of tagged)assert.equal(tags.filter(t=>t.includes('시범')).length,1,id);
  assert(tagged.find(([id])=>id==='8nCtBMNf9Fs')[1].includes('백스윙'));
  const demos=await p.evaluate(()=>GolfContent.videos.filter(v=>v.tags?.some(t=>t.includes('시범'))).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt)).map(v=>v.id));
  for(const id of ['TjIeRoSb5_Y','45IvkKPhRdY','jVUltlOFhiU','uBev0tEuXBE'])assert(demos.includes(id));
  assert.deepEqual(await p.locator('.g-demo .g-summary-row').evaluateAll(es=>es.map(e=>e.dataset.summaryId)),demos);
  const clubs=p.locator('.g-quick-clubs');
  await p.setViewportSize({width:320,height:740});
  for(const group of ['demo','priority','first']){
    await p.goto(base+'#golf/group/'+group+'?golfSeen=all');
    const section=p.locator('.g-'+group);
    await section.waitFor();
    const rows=section.locator('.g-summary-row');
    const all=await rows.evaluateAll(es=>es.map(e=>e.dataset.summaryId));
    const byClub=await p.evaluate(ids=>Object.fromEntries(Object.keys(GolfContent.clubLabels).map(key=>[key,ids.filter(id=>GolfContent.clubFor(GolfContent.videos.find(v=>v.id===id)).value===key)])),all);
    for(const [club,expectedIds] of Object.entries({...byClub,'':all})){
      const link=clubs.locator('[data-g-club="'+club+'"]');
      if(!expectedIds.length){assert.equal(await link.count(),0);continue;}
      assert(await link.isVisible());
      assert.equal(await link.locator('small').innerText(),String(expectedIds.length));
      await link.click();
      if(club==='driver')await p.reload();
      await clubs.locator('[aria-current="page"][data-g-club="'+club+'"]').waitFor();
      assert.deepEqual(await rows.evaluateAll(es=>es.map(e=>e.dataset.summaryId)),expectedIds);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
  }
  const routes=await p.evaluate(()=>[...new Set(['all','recent','demo',...GolfContent.videoSections.map(s=>s.id),...GolfContent.videoGroups.map(g=>g.id),...Object.keys(GolfContent.videoCollections),...Object.keys(GolfContent.groupAliases)])]);
  for(const id of routes){
   await p.goto(base+'#golf/group/'+id);await p.locator('.g-hub').waitFor();
   const rows=await p.locator('.g-summary-row').evaluateAll(es=>es.map(el=>{const a=el.querySelector('.g-summary-title'),v=GolfContent.videos.find(v=>v.id===el.dataset.summaryId);return {id:v.id,lines:el.querySelectorAll('dl>div').length,href:a.getAttribute('href'),target:a.target,expected:v.platform==='tiktok'&&v.localSource?'media/golf-videos/player.html?video='+encodeURIComponent(v.id):(v.sourceUrl||'https://www.youtube.com/watch?v='+GolfContent.sourceIdFor(v)),detail:!!el.querySelector('.g-summary-detail'),text:[...el.querySelectorAll('dd')].every(e=>e.textContent.trim())};}));
   assert.equal(await p.locator('.g-hub img').count(),0,id+' no images');if(await p.locator('.g-category-tools').count()){assert(await p.locator('.g-quick-clubs').isVisible(),id);assert.equal(await p.locator('.g-quick-clubs [data-g-club=""] small').innerText(),String(rows.length),id);assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);assert.equal(await p.locator('.g-category-tools .g-club-filters:visible,.g-category-tools .g-search:visible,.g-library-heading:visible').count(),0);}assert.equal(new Set(rows.map(r=>r.id)).size,rows.length,id+' unique rows');
   await require('./check-video-order.cjs')(p);
   assert(await p.locator('.g-summary-row').evaluateAll(es=>{
     const dates=new Map(GolfContent.videos.map(v=>[v.id,v]));
     const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
     return es.every(el=>{
       const v=dates.get(el.dataset.summaryId),time=el.querySelector('time.g-registration');
       const day=fmt.format(new Date(v.addedAt));
       return el.querySelector(".g-video-channel")?.textContent===v.channel&&time?.dateTime===day&&time.innerText===(v.originalAddedAt?'재등록 ':'등록 ')+day.slice(2).replaceAll('-','.');
     });
   }),id+' app registration date');
   for(const row of rows){assert.equal(row.lines,3,id);assert.equal(row.href,row.expected,id+' direct source');assert.equal(row.target,'_blank');assert(row.detail&&row.text,id+' summary + separate notes');}
   for(const theme of ['light','dark'])for(const width of [320,390,768]){await p.setViewportSize({width,height:844});await p.evaluate(t=>document.documentElement.dataset.theme=t,theme);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' '+width+' '+theme);await p.evaluate(()=>scrollTo(0,0));if(rows.length){const first=await p.locator('.g-summary-row').first().boundingBox();assert(await p.locator('.g-summary-row').evaluateAll(es=>es.every(el=>{
     const date=el.querySelector('.g-registration').getBoundingClientRect(),title=el.querySelector('.g-summary-title').getBoundingClientRect();
     const channel=el.querySelector('.g-video-channel').getBoundingClientRect(),summary=el.querySelector('.summary-disclosure').getBoundingClientRect();
     return channel.width>0&&channel.right<=innerWidth&&title.right<=channel.left+1&&channel.bottom<=date.top+1&&date.bottom<=summary.top+1&&date.width>0&&date.right<=innerWidth&&title.right<=date.left+1&&date.top<title.bottom;
   })),id+' channel and date beside titles');
   assert(first.y<844-72,id+' first item above fold');}}
  }
  await p.goto(base+'#golf/group/wood');assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);await p.locator('.g-category-tools>summary').click();assert.match(await p.locator('.g-breadcrumb').innerText(),/우드/);
  await p.setViewportSize({width:390,height:844});await p.goto(base+'#golf/group/backswing');await p.locator('.g-summary-row').first().waitFor();
  const stored=await personalSnapshot(p);await p.locator('.g-category-tools>summary').click();assert.equal(await p.locator('.g-club-filters').count(),1);assert(await p.locator('.g-category-tools .g-search').isVisible());
  await p.locator('.g-quick-clubs [data-g-club=driver]').click();assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);assert.match(await p.locator('.g-category-tools>summary').innerText(),/드라이버/);
  await p.evaluate(()=>scrollTo(0,1000));await p.locator('.g-category-tabs a[href*="group/downswing"]').focus();await p.keyboard.press('Enter');await p.locator('#g-group-downswing-shift').waitFor();assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);assert((await p.locator('.g-summary-row').first().boundingBox()).y<772,'category selection returns to visible list');
  await p.reload();await p.locator('.g-summary-row').first().waitFor();assert.equal(await p.locator('.g-category-tools').getAttribute('open'),null);assert.deepEqual(await personalSnapshot(p),stored);
  assert.deepEqual(errors,[]);console.log('PASS: every category, collection and legacy route: image-free unique 3-line rows, direct source titles, separate notes, 320/390/768 light/dark without overflow.');
 }finally{await context.close();}
};
