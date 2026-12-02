/* Generate release references and an offline manifest. No bundler is needed. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '');
const release = JSON.parse(read('release.json'));
if (!/^\d+$/.test(String(release.version))) throw new Error('release.json version must be numeric');
const version = String(release.version);
// Display versions belong to deployments. Local asset/cache revisions never advance them.
// Preserve the current display label and prepared asset revision on deployment.
// User preference (2026-11-04): increment the label only for an explicit version-up request.
if (typeof release.displayVersion !== 'string' || !/^[1-9]\d*\.\d$/.test(release.displayVersion)) {
  throw new Error('release.json displayVersion must be a deployment label such as 1.0');
}
const displayVersion = release.displayVersion;
const check = process.argv.includes('--check');
let changed = 0;
function output(file, value) {
  const before = fs.existsSync(path.join(root, file)) ? read(file) : '';
  if (before === value) return;
  changed++;
  if (check) throw new Error(file + ' is out of date; run npm run release:prepare');
  fs.writeFileSync(path.join(root, file), value, 'utf8');
}
const runtimeFiles = ['index.html', ...fs.readdirSync(path.join(root, 'js')).filter(f=>f.endsWith('.js')).map(f=>'js/'+f),
  'media/3d/viewer.html', 'media/3d/viewer.js', 'samples/pushdown-3d/index.html', 'samples/pushdown-3d/viewer.html',
  ...fs.readdirSync(path.join(root, 'media/golf3d')).filter(f=>f.endsWith('.html')).map(f=>'media/golf3d/'+f)];
for (const file of process.argv.includes('--manifest-only') ? [] : runtimeFiles) {
  const code = read(file).replace(/(\.(?:js|css|html|json|webp|png|jpg|svg)[?&]v=)\d+/g, '$1' + version)
    .replace(/(ASSET_VER\s*=\s*)'\d+'/g, '$1' + "'" + version + "'");
  output(file, code);
}
const scope = 'https://offline.invalid/PT-GOLF/';
const clean = value => {
  const url = new URL(value, scope);
  if (!url.href.startsWith(scope)) throw new Error('External asset in offline manifest: ' + value);
  return url.pathname.slice(new URL(scope).pathname.length) || 'index.html';
};
function htmlAssets(file) {
  const code = read(file);
  return [...code.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)=["']([^"']+)["'][^>]*>/g)]
    .filter(m=>!/^https?:/.test(m[1]))
    .map(m=>clean(new URL(m[1], new URL(file, scope)).href));
}
const ctx = { window: {} };
vm.runInNewContext(read('js/exercise-media.js'), ctx);
const seed = JSON.parse(read('data/seed.json'));
const ptIds = new Set(seed.exercises.filter(e=>['pt','ht'].includes(e.part)).map(e=>e.id));
const mediaIds = new Set(Object.keys(ctx.window.ExerciseMedia));
const missingMedia = [...ptIds].filter(id=>!mediaIds.has(id));
const orphanMedia = [...mediaIds].filter(id=>!ptIds.has(id));
if (missingMedia.length || orphanMedia.length) {
  throw new Error('PT/HT seed/media mismatch; missing media: ' + (missingMedia.join(', ') || 'none') +
    '; orphan media: ' + (orphanMedia.join(', ') || 'none'));
}
vm.runInNewContext(read('js/pt-videos.js'), ctx);
require('./pt-video-validation.cjs')(seed,ctx.window.PTReferenceVideos);
const exercises = {};
for (const [id, media] of Object.entries(ctx.window.ExerciseMedia)) {
  if (media.pending) {
    if (media.pending !== true) throw new Error(id + ' pending media flag must be true');
    if (typeof media.pendingMessage !== 'string' || !media.pendingMessage.trim()) throw new Error(id + ' pending media must explain what is being confirmed');
    if (!Array.isArray(media.images) || media.images.length !== 0) throw new Error(id + ' pending media must not include images');
    if (media.viewer !== '') throw new Error(id + ' pending media must not include a 3D viewer');
    exercises[id] = [];
    continue;
  }
  if (!Array.isArray(media.images) || media.images.length !== 2) throw new Error(id + ' must have exactly 2 start/end images');
  if (!media.viewer) throw new Error(id + ' must have a 3D viewer');
  const entries=media.variants||[media];
  if(!entries.length)throw new Error(id+' variants must not be empty');
  const variantIds=new Set();
  const mediaAssets=entries.flatMap(entry=>{
    if(media.variants){if(!entry.id||variantIds.has(entry.id))throw new Error(id+' duplicate/missing variant id');variantIds.add(entry.id);}
    if(entry.images?.length!==2||!entry.viewer)throw new Error(id+' variant must have 2 images and viewer');
    const viewer=clean(entry.viewer);
    return [...entry.images.map(clean),viewer,...htmlAssets(viewer)];
  });
  mediaAssets.push(...[ctx.window.PTReferenceVideos[id],...ctx.window.PTReferenceVideos[id]?.additionalVideos||[]].flatMap(v=>v?.frames||[]).map(f=>clean(f.src)));
  const legacyImage = seed.exercises.find(e=>e.id===id)?.image;
  exercises[id] = [...new Set([...mediaAssets, ...(legacyImage ? [clean(legacyImage)] : [])])].sort();
}
const shell = [...new Set(['index.html', 'data/seed.json', 'manifest.webmanifest', 'icon.svg', 'icon-maskable.svg',
  'release-assets.js', 'media/golf-videos/player.html', 'media/pt-reference/ht-always-abs-1.jpg', 'media/pt-reference/ht-always-abs-2.jpg', ...htmlAssets('index.html')])].sort();
vm.runInNewContext(read('js/golf-frames.js'),ctx);
const gallery=[...new Set(Object.values(ctx.window.GolfFrames).flat().map(frame=>clean(frame.src)))].sort();
const all = new Set([...shell, ...Object.values(exercises).flat(), ...gallery]);
for (const file of all) {
  if (file === 'release-assets.js') continue;
  if (!fs.existsSync(path.join(root, file))) throw new Error('Missing release asset: ' + file);
}
// Content revisions isolate same-version updates from previously prepared images.
const digest=crypto.createHash('sha256');
for(const file of [...new Set([...all,'sw.js'])].filter(f=>f!=='release-assets.js').sort()){digest.update(file+'\0');digest.update(/\.(?:html|js|css|json|svg|webmanifest)$/.test(file)?read(file).replace(/\r\n/g,'\n'):fs.readFileSync(path.join(root,file)));digest.update('\0');}
const revision=digest.digest('hex').slice(0,16);
output('release-assets.js', '/* Generated by scripts/release.cjs. Edit release.json, not this file. */\n' +
  'globalThis.PTGolfRelease = ' + JSON.stringify({ version, displayVersion, revision, shell, exercises, gallery }, null, 2) + ';\n');
console.log((check ? 'Verified' : 'Prepared') + ' v' + version + ': ' + shell.length + ' shell assets, ' + Object.keys(exercises).length + ' offline exercises; ' + changed + ' generated/reference files updated.');
