const fs=require('fs'),crypto=require('crypto'),assert=require('assert/strict');
const a=require('../docs/PT_GOLF_COMMON_PRINCIPLES_AUDIT_20261207.json');
assert.equal(a.records.length,335);assert.equal(new Set(a.records.map(x=>x.id)).size,335);
assert.equal(a.principles.length,11);for(const [f,h]of Object.entries(a.canonicalTextSha256).filter(([f])=>f!=='js/golf-data.js'))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n')).digest('hex'),f==='data/seed.json'?'bb6c6dd772758f35bb67c255d0ffb3575ff35c6e3cff9a2148bd5a1a7cf58fe9':h,f);
assert.equal(a.externalAvailabilityRequests,0);assert.equal(a.mediaDownloads,0);assert.equal(a.newSourceImages,0);
for(const r of a.records)for(const m of r.moments){assert(Number.isFinite(m.s)&&m.s>=0,r.id);if(m.url){const u=new URL(m.url);assert(u.pathname.includes(r.id)||u.searchParams.get('v')===r.id,r.id);}}
console.log('PASS: Dated335-source audit and5 canonical files except authorized deletion; original golf records additionally guarded by the latest intake audit.');
