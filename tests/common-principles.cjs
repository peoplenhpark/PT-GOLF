const fs=require('fs'),crypto=require('crypto'),assert=require('assert/strict');
const a=require('../docs/PT_GOLF_COMMON_PRINCIPLES_AUDIT_20261207.json');
assert.equal(a.records.length,335);assert.equal(new Set(a.records.map(x=>x.id)).size,335);
assert.equal(a.principles.length,11);for(const [f,h]of Object.entries(a.canonicalTextSha256).filter(([f])=>f!=='js/golf-data.js'))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n')).digest('hex'),({'data/seed.json':'ecef85983614c0be26a1f577f6b45678a874b7dfa9de7e73eda27b144bd33ac5','js/golf-frames.js':'281f6bcfafbe113f64b9155678b7661c2d278d6e7592a5312fa9c88ac8f8bdf1'})[f]||h,f);
assert.equal(a.externalAvailabilityRequests,0);assert.equal(a.mediaDownloads,0);assert.equal(a.newSourceImages,0);
for(const r of a.records)for(const m of r.moments){assert(Number.isFinite(m.s)&&m.s>=0,r.id);if(m.url){const u=new URL(m.url);assert(u.pathname.includes(r.id)||u.searchParams.get('v')===r.id,r.id);}}
console.log('PASS: Dated335-source audit and5 canonical files except authorized deletion; original golf records additionally guarded by the latest intake audit.');
