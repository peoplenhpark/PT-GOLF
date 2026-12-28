const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx={window:{},URLSearchParams};vm.createContext(ctx);
for(const file of ['js/golf-data.js','js/navigation.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
const c=ctx.window.GolfContent,n=ctx.window.AppNavigation;
assert.deepEqual(Object.keys(c.clubLabels),['iron','driver','both','unknown','putter','trainer','wood','short','mixed','general']);
for(const [id,review] of Object.entries(c.clubReviews)){assert(c.videos.some(v=>v.id===id));assert(Object.hasOwn(c.clubLabels,review.value));assert(review.reason&&review.reviewedAt);}
assert.equal(c.clubFor({id:'JoUx0gIzdng',title:'아이언으로 개인 제목 수정'}).value,'driver');
assert.equal(c.clubFor({id:'CAZ9oUoGRIg'}).value,'iron','reviewed iron demonstration does not imply both clubs');
assert.equal(c.clubFor({id:'2tam4sbJQtM'}).value,'iron');
assert.equal(c.clubFor({id:'iX_ZnUodsRQ'}).value,'both');
assert.equal(c.clubFor({id:'bTA5HW-hU_Y'}).value,'both');
const remaining={
  "iron": [
    "bfMsJtV61hM",
    "lb2CrZl0FrA",
    "2UR4UFtx1R0",
    "MIx8BbSocFI",
    "LO9ASFC3I78",
    "lGgedAC0KCA",
    "kuRoseAIbtw",
    "gWcMsUxtyFU",
    "yRQ85tpYjWY",
    "V3Qngex6xSo",
    "P4tx1-B5XDA",
    "R3dwUXhxNWw",
    "EwCnfWFyh6A",
    "UeuD7pMJ8E4",
    "w6sc7EW4tf0",
    "tv4oZhlxqeM",
    "h_f83jIIMyo",
    "jdQH9uAMsTg",
    "j16qRQQCIa8",
    "3GNOxszYqLE",
    "xnAHLk_e70c",
    "bi497i7aP0k",
    "QBQhga--HiQ",
    "onj2r42XXlg",
    "YsEoW-Xznyc",
    "dX4HpAAhS0E",
    "QQD73f7SiOk",
    "d3X_U3shoh0",
    "hWR3uQxyuD8",
    "gkMc7gCA_eI",
    "HSPp4cYrTsc",
    "VxjTr1FgWpY",
    "S0NjRBD-3vM",
    "M9j2js1Gh5I"
  ],
  "trainer": [
    "Aj1UEMYPxBg",
    "XvPYFd-seNw",
    "-8gKh-1h6Hs",
    "YwtokOzigZM",
    "ktADlkpNn_E"
  ],
  "driver": [
    "4uQe-J5qM2c",
    "0lbtJgkzqWM",
    "v3CFS-0sO_I",
    "-04WtoVgVhY",
    "we4dVlrvmHs",
    "SBBqns3SpY8",
    "pm0ABNRNDvw",
    "B3N7wt_ZOz8",
    "kAoCh9704j8",
    "FHkvaAvPvc8",
    "DvP1-Gp5kt8",
    "hn2TPNRi63Q",
    "nnN6cry9yA8",
    "Vygvbux6EmI",
    "soxwGJ-z5HI",
    "pDM1rk9jsk0",
    "cFllM5g1hwU",
    "gik3rLW4pak",
    "65E3JIXeFJc",
    "edr7AOwu5J0",
    "9LqPGvRhugY"
  ],
  "mixed": [
    "Wlbi1o9fb2Q",
    "ZBYKvzsKbyU",
    "5vL6-Dwahsw",
    "eRSTJTcMFjE",
    "WQbV4r6m2Ww",
    "j1USTUwFnRI",
    "4Eof_tmI0Ag",
    "bgI9M3DIuX4",
    "HkpYH7RoWxw",
    "6K7-nA-JHyU",
    "apeli0ui9PA",
    "tiktok-7713422263621537044",
    "bOLPELc8VH4",
    "NfBTjYQ7npE"
  ],
  "wood": [
    "te5CN12g0Mc",
    "qvUeIiYjRJY"
  ],
  "general": [
    "eOxiYC684K0",
    "tHJTXiEVpzM",
    "aYmxQCC2aXE",
    "lFMCMnKkleo",
    "sNrfcezqWEc",
    "ZhiT40H7Jm0"
  ],
  "short": [
    "HGzIDHi2e84",
    "hjWtaLgNEO0",
    "O52PKt0CPTk",
    "R28aOGiIFBo"
  ]
};
const reviewedIds=new Set(Object.values(remaining).flat());
assert.equal(reviewedIds.size,86);
assert.equal(Object.values(remaining).flat().length,reviewedIds.size,'each playback review has one classification');
assert.equal(c.videos.filter(v=>reviewedIds.has(v.id)).length,86,'each revised video appears once');
for(const [club,ids] of Object.entries(remaining))for(const id of ids){
 const r=c.clubFor({id});
 assert.equal(r.value,club,id);
 assert.match(r.reason,/\d+:\d{2}/,id);
 assert.equal(r.reviewedAt,'2026-12-28');
}
assert.equal(c.clubFor({id:'Fk_3CjorpVA'}).value,'unknown');
const audit=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/golf-club-review-2026-10-19.json'),'utf8'));
assert.equal(audit.entries.length,94);assert.equal(new Set(audit.entries.map(e=>e.id)).size,94);
// Historical review evidence is retained when an unavailable video is retired.
const playbackClubs={
  "driver": [
    "Brf6plIsBW8",
    "5DhV3U7TdBM",
    "3z1o3SN6SGE",
    "FdQaiagtmKA",
    "lBfvLFQ_aNM",
    "hd9RdzHcJTA",
    "45IvkKPhRdY",
    "SFWqpRG9odU",
    "CYtNuYe__Ew",
    "Jr9SRAzO-FE"
  ],
  "iron": [
    "K_jN_ZGSAv8",
    "CgmQh1i-SNM",
    "wL5CAJXkRaM",
    "A4oAsIukUng",
    "v1gU_5Tvxs0",
    "lgkox06ECoQ",
    "7InJ1DBTRTY",
    "8rwEC7KQE90",
    "pM8pzNKxy4w"
  ],
  "trainer": [
    "ooQ2yshhqSA"
  ]
};
for(const [club,ids] of Object.entries(playbackClubs))for(const id of ids){
 const review=c.clubFor({id});
 assert.equal(review.value,club,id);
 assert.match(review.reason,/\d+:\d{2}/,id);
}
const revised={"xys5zZWka6M":"iron","aVTjDb-XawM":"iron","DoMEbBovZLw":"driver","9UPqqJtoPxk":"iron","uvREHQpq-Nc":"driver","VjKyeO_edfI":"driver","NR34HF28IUs":"both"};
for(const [id,value] of Object.entries(revised)){
  const review=c.clubFor({id});
  assert.equal(review.value,value,id);
  assert.equal(review.reviewedAt,'2026-12-28');
}
for(const entry of audit.entries.filter(entry=>c.videos.some(v=>v.id===entry.id))){if(reviewedIds.has(entry.id)){assert.equal(entry.value,'unknown');assert.equal(entry.sampleFiles.length,6);continue;}if(entry.id==='xys5zZWka6M'){
  assert.equal(entry.value,'unknown');
  assert(c.clubFor({id:entry.id}).reason.includes('#아이언샷'));
  continue;
}assert.equal(c.clubFor({id:entry.id}).value,entry.value);assert.equal(c.clubFor({id:entry.id}).reason,entry.reason);assert.equal(entry.sampleFiles.length,6);if(entry.value==='both')assert(entry.sharedEvidence?.scope&&entry.sharedEvidence.times.length);}
assert.equal(c.clubFor({id:'4Eof_tmI0Ag'}).value,'mixed','club comparison is not shared application');
assert.equal(c.clubFor({id:'unreviewed',title:'아이언 드라이버 공통',summary:'공통'}).value,'unknown');
assert.equal(c.clubFor({id:'dBsZdo7VEAA'}).value,'both');
assert.equal(c.clubFor({id:'j1USTUwFnRI'}).value,'mixed','multi-stage membership does not imply both clubs');
assert.equal(c.videoGroups.find(g=>g.id==='common').title,'여러 구간 연결');
assert.equal(c.videoSections.length,4);
for(const club of Object.keys(c.clubLabels))for(const hash of ['#golf/group/downswing','#golf/group/recent','#golf/video-favorites','#golf/videos/JoUx0gIzdng']){
 const route=hash+'?golfClub='+club;assert.equal(n.hashFor(n.fromHash(route)),route);
}
assert.equal(n.fromHash('#golf/videos?golfClub=invalid').golfClub,null);
assert.equal(n.fromHash('#golf/videos').golfClub,null);
console.log('PASS: evidence-based club labels, unknown fallback, comparison/multi-stage distinction, stable IDs and filter URLs.');
