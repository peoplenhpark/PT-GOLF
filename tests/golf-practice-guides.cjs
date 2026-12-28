const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/golf-data.js'),'utf8'),ctx);
const c=ctx.window.GolfContent,g=c.practiceGuides;
assert.deepEqual(Object.keys(g).sort(),Array.from(c.videos,v=>v.id).sort());
vm.runInNewContext(fs.readFileSync(require.resolve('../js/golf-frames.js'),'utf8'),ctx);
const {removedVideoIds,...active}=c;
for(const deletedId of ['w2or6cJpubk','A_fu4ajV-_I','ZffDcybdQt0','bQ3uI8dJZXM']){
assert(removedVideoIds.includes(deletedId));
assert(!ctx.window.GolfFrames[deletedId]);
for(const relative of ['golf-videos/'+deletedId+'.mp4','golf-frames/'+deletedId+'-1.webp','golf-frames/'+deletedId+'-2.webp'])
 assert(!fs.existsSync(require('path').join(__dirname,'../media',relative)));
assert(require('../data/seed.json').removedSourceVideoIds.includes(deletedId));
assert(!JSON.stringify(active).includes(deletedId));
}
for(const v of c.videos){
 const {action,feel,check,times,previousReview}=g[v.id];
 assert(action.trim()&&feel.length>=30&&check.length>=30,v.id);
 assert(new Set([action,feel,check,v.title]).size===4,v.id);
 assert(!/· 시작$|원본에서 확인하세요/.test(feel),v.id);
 assert(times.length&&times.every(t=>Number.isFinite(t)&&t>=0&&t<c.durationSeconds(v)),v.id);
 assert(!previousReview);
}
// Catch reused drill and self-check paragraphs while allowing short shared cues.
for(const field of ['feel','check']){
 const seen=new Map();
 for(const [id,guide] of Object.entries(g)){
  const closing=guide[field].trim().split(/(?<=[.!?])\s+/).at(-1);
  if(closing.length<25)continue;
  assert(!seen.has(closing),field+' repeated in '+seen.get(closing)+' and '+id);
  seen.set(closing,id);
 }
}
assert.match(g.fj7Gkv3rlyc.feel,/50:50.*20:80.*70:30.*90:10/);
console.log('PASS: practice content, source times and ID coverage',Object.keys(g).length);
