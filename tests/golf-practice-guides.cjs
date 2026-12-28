const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/golf-data.js'),'utf8'),ctx);
const c=ctx.window.GolfContent,g=c.practiceGuides;
assert.deepEqual(Object.keys(g).sort(),Array.from(c.videos,v=>v.id).sort());
for(const v of c.videos){
 const {action,feel,check,times,previousReview}=g[v.id];
 assert(action.trim()&&feel.length>=30&&check.length>=30,v.id);
 assert(new Set([action,feel,check,v.title]).size===4,v.id);
 assert(!/· 시작$|원본에서 확인하세요/.test(feel),v.id);
 assert(times.length&&times.every(t=>Number.isFinite(t)&&t>=0&&t<c.durationSeconds(v)),v.id);
 if(previousReview)assert.equal(v.id,'w2or6cJpubk');
}
assert.match(g.fj7Gkv3rlyc.feel,/50:50.*20:80.*70:30.*90:10/);
console.log('PASS: practice content, source times and ID coverage',Object.keys(g).length);
