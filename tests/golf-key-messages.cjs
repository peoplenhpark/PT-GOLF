const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
let writes=0,hidden=new Set();const ctx={window:{},localStorage:{getItem:()=>JSON.stringify({lessons:[],questions:[],focus:[],videoNotes:{iD8o1vJSal4:{title:'내 제목 <개인>',memo:'private',action:'나만의 방법'}}}),setItem:()=>writes++},Store:{isDeleted:(kind,id)=>hidden.has(id),getByPart:()=>[],getById:()=>null}};
vm.createContext(ctx);vm.runInContext(read('js/golf-data.js'),ctx);vm.runInContext(read('js/golf.js'),ctx);
const g=ctx.window.GolfContent,m=g.keyMessages,audit=JSON.parse(read('docs/golf-key-messages-2026-11-01.json'));
assert.deepEqual(Object.keys(m).sort(),Array.from(g.videos,v=>v.id).sort());assert.equal(new Set(Object.values(m).map(x=>x.text)).size,g.videos.length);
for(const v of g.videos){assert(m[v.id].text.length>15&&m[v.id].text.length<=70,v.id);assert(['observation','explanation'].includes(m[v.id].kind));const a=audit.videos.find(a=>a.id===v.id);assert.equal(a.source,(v.sourceUrl||'https://www.youtube.com/watch?v='+g.sourceIdFor(v)));assert.equal(a.message,m[v.id].text);}
assert.equal(audit.videos.filter(a=>a.reviewedAt==='2026-11-01').length,22);
assert(m.jlqT_vNRcSI.text.includes('왼팔꿈치'));assert(!g.practicalFor(g.videos.find(v=>v.id==='jlqT_vNRcSI')).action.includes('오른팔'));
const app={innerHTML:'',querySelector:()=>null},api={app,tabbar:()=>''};
function render(extra={}){ctx.window.GolfHub.render({golfTab:'key-messages',...extra},api);return app.innerHTML;}
let html=render();assert.equal((html.match(/class="g-key-row"/g)||[]).length,g.videos.length);assert(html.indexOf('data-video-id="2tam4sbJQtM"')<html.indexOf('data-video-id="aaOw2sdp-io"'));
assert(html.includes('전체 영상 핵심'));assert(!html.includes('g-core-card')&&!html.includes('g-key-archive'));assert.equal((html.match(/class="g-key-subgroup"/g)||[]).length,12);
assert(html.includes('내 제목 &lt;개인&gt;'));assert(!html.includes('나만의 방법')&&!html.includes('private'));
for(const v of g.videos){assert(html.includes('href="#golf/videos/'+v.id+'"'));assert(html.includes('href="'+(v.platform==='tiktok'?'media/golf-videos/player.html?video='+encodeURIComponent(v.id):'https://www.youtube.com/watch?v='+g.sourceIdFor(v))+'"'));}
const renderedRows = new Map(Array.from(html.matchAll(/<li class="g-key-row" data-video-id="([^"]+)">([\s\S]*?)<\/li>/g),match=>[match[1],match[2]]));
for(const v of g.videos){
  const moments=v.chapters?.length
    ? v.chapters.map(chapter=>({s:chapter.start,label:chapter.title}))
    : m[v.id].moments;
  const duration=v.durationSeconds??v.duration.split(':').reduce((total,part)=>total*60+Number(part),0);
  assert(moments?.length,v.id+' has a key moment');
  const row=renderedRows.get(v.id);
  assert(row?.includes('핵심 구간'),v.id);
  const links=Array.from(row.matchAll(/<a href="((?:https:\/\/www\.youtube\.com\/watch\?[^"]*&amp;t=|media\/golf-videos\/player\.html\?[^"]*&amp;start=)[^"]+)"[^>]*>([^<]*)<\/a>/g));
  assert.equal(links.length,moments.length,v.id+' renders one shortcut per key moment');
  for(const [index,{s:time,label}] of moments.entries()){
    assert(typeof label==='string'&&label.trim(),v.id+' has a key moment label');
    assert(Number.isFinite(time)&&time>=0&&time<duration,v.id+' has an in-range timestamp');
    const [,url,text]=links[index];
    assert.equal(url,v.platform==='tiktok'?'media/golf-videos/player.html?video='+encodeURIComponent(v.id)+'&amp;start='+time:'https://www.youtube.com/watch?v='+g.sourceIdFor(v)+'&amp;t='+time+'s',v.id+' links to the current source and timestamp');
    const seconds=Math.floor(time);
    const display=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    assert(text.startsWith(display+' '),v.id+' displays the linked time');
  }
}
const plan=g.finalLessonPractice;
assert(g.lessons.some(lesson=>lesson.id===plan.lessonId));
assert.deepEqual(Array.from(plan.steps,step=>step.criterion).sort(),[0,1,2,3,4]);
for(const step of plan.steps){
  const video=g.videos.find(video=>video.id===step.videoId);
  assert(video,step.videoId+' practice source exists');
  assert(m[video.id].moments?.some(moment=>moment.s===step.start),video.id+' practice link reuses a reviewed key moment');
}
for(const club of Object.keys(g.clubLabels)){html=render({golfClub:club});assert.equal((html.match(/class="g-key-row"/g)||[]).length,g.videos.filter(v=>g.clubFor(v).value===club).length);}
html=render({cat:'field'});assert.equal((html.match(/class="g-key-row"/g)||[]).length,10);
html=render({golfQuery:'왼팔꿈치가 바닥'});assert(html.includes('data-video-id="jlqT_vNRcSI"'));
html=render({golfQuery:'존재하지않는문구123'});assert(html.includes('조건에 맞는 영상이 없습니다'));
hidden.add('2tam4sbJQtM');html=render();assert(!html.includes('data-video-id="2tam4sbJQtM"'));assert.equal((html.match(/class="g-key-row"/g)||[]).length,g.videos.length-1);assert.equal(writes,0);
console.log('PASS: canonical source summaries, 22 extra reviews, conditional cues, left-arm correction, source links, club/section/search filters, pinned order, hidden videos and private record separation.');
