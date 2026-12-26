module.exports=async page=>{
  const rows=await page.locator('.g-summary-row').evaluateAll(es=>{
    const dates=new Map(GolfContent.videos.map(v=>[v.id,Date.parse(v.addedAt)||0]));
    return es.map(e=>dates.get(e.dataset.summaryId));
  });
  require('node:assert/strict').deepEqual(rows,[...rows].sort((a,b)=>b-a),'category must be newest first: '+page.url());
};
