'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {compare,validateManifest,allowedUrl,verifyPayload,validatePE}=require('../app/update-core.cjs');
const {UpdateCheck}=require('../app/update-check.cjs');
const asset={name:'Frame_Builder_3.51.7_Windows_x64.exe',kind:'windows-portable-exe',size:23456789,sha256:'a'.repeat(64),url:'https://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/Frame_Builder_3.51.7_Windows_x64.exe'};
const manifest={appId:'com.techsavage3d.canvasframe',product:'Frame Builder',version:'3.51.7',asset,notes:['Fixes and updater']};
test('versions are numeric, not lexical',()=>{assert.equal(compare('3.51.7','3.51.6'),1);assert.equal(compare('3.52.0','3.51.99'),1);assert.equal(compare('3.51.6','3.51.6'),0);assert.throws(()=>compare('banana','3.51.6'));});
test('strict manifest identity and version verification',()=>{assert.equal(validateManifest(manifest,'3.51.6','v3.51.7').available,true);assert.equal(validateManifest(manifest,'3.51.7','v3.51.7').available,false);for(const patch of [{appId:'wrong'},{version:'3.51.8'},{asset:{...asset,kind:'zip'}},{asset:{...asset,sha256:'oops'}},{asset:{...asset,size:0}},{asset:{...asset,url:'https://evil.example/a.exe'}}])assert.throws(()=>validateManifest({...manifest,...patch},'3.51.6','v3.51.7'));});
test('download allowlist rejects arbitrary urls and protocols',()=>{allowedUrl(asset.url,'asset');for(const u of ['http://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/x.exe','https://evil.com/x.exe','https://github.com/TechSavage1989/Oops/releases/download/v3.51.7/a.exe','https://bob:pass@github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/x.exe'])assert.throws(()=>allowedUrl(u,'asset'));});
test('negative hash checks and PE identity',()=>{assert.throws(()=>verifyPayload(Buffer.from('wrong'),asset));const h=Buffer.alloc(512);h.write('MZ');h.writeUInt32LE(128,60);h.write('PE\0\0',128);h.writeUInt16LE(0x8664,132);assert.equal(validatePE(h),true);h.writeUInt16LE(0x14c,132);assert.equal(validatePE(h),true);h.writeUInt16LE(0xAA64,132);assert.throws(()=>validatePE(h));});
test('offline and 429 never produce up-to-date and back off',async()=>{let now=120000;const states=[];const c=new UpdateCheck({installed:'3.51.6',clock:()=>now,onState:s=>states.push(s),fetcher:async()=>{throw Object.assign(Error('offline'),{status:429,retryAfter:'120'})}});const a=await c.check();assert.equal(a.state,'error');assert.equal(c.nextAllowed,240000);now+=60000;const b=await c.check();assert.equal(b.state,'cooldown');assert.equal(states.filter(x=>x.state==='checking').length,1);});
test('ETag result cached, single-flight and version manifest checked',async()=>{let time=120000,calls=0;const history=[];const release={tag_name:'v3.51.7',assets:[{name:'update-manifest.json',browser_download_url:'https://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/update-manifest.json'},{name:asset.name,size:asset.size,browser_download_url:asset.url}]};const checker=new UpdateCheck({installed:'3.51.6',clock:()=>time,onState:s=>history.push(s),fetcher:async(url,etag)=>{calls++;if(url.endsWith('/latest'))return etag?{notModified:true,etag:'W/123'}:{data:release,etag:'W/123'};return {data:manifest};}});
 const [a,b]=await Promise.all([checker.check(),checker.check()]);assert.equal(a.state,'available');assert.equal(b.state,'available');assert.equal(calls,2);time+=300000;assert.equal((await checker.check()).state,'available');assert.equal(calls,3);});

const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { fetchJson, retryDelay } = require('../app/update-check.cjs');
const { streamAsset, checkDownloadedFile } = require('../app/update-download.cjs');
const os = require('node:os'), fs = require('node:fs'), path = require('node:path');

function stubHTTPS(specifications) {
  let calls = 0;
  return {
    get(_url, options, onResponse) {
      calls += 1;
      const spec = specifications[calls - 1];
      if (!spec) throw Error('Unexpected request #' + calls);
      const request = new EventEmitter();
      request.setTimeout = (_timeout, callback) => {
        if (spec.timeout) process.nextTick(callback);
      };
      request.destroy = err => { if (err) process.nextTick(() => request.emit('error', err)); };
      process.nextTick(() => {
        if (spec.timeout) return;
        const body = new PassThrough();
        body.statusCode = spec.status || 200;
        body.headers = spec.headers || {};
        onResponse(body);
        body.end(spec.body || '');
      });
      return request;
    },
    get calls() { return calls; },
  };
}

test('timeout is rejected as a normal error instead of raising an uncaught ReferenceError', async () => {
  const transport = stubHTTPS([{ timeout: true }]);
  await assert.rejects(fetchJson('https://api.github.com/repos/TechSavage1989/Frame-Builder/releases/latest', null, 0, transport),
    /Update request timed out/);
});

test('untrusted update redirect is rejected before following it', async () => {
  const transport = stubHTTPS([{ status: 302, headers: { location: 'https://evil.example/manifest.json' } }]);
  await assert.rejects(fetchJson('https://api.github.com/repos/TechSavage1989/Frame-Builder/releases/latest', null, 0, transport),
    /Untrusted update endpoint/);
  assert.equal(transport.calls, 1);
});

test('GitHub rate limit reset and Retry-After HTTP-date extend backoff', () => {
  const now = Date.UTC(2026, 9, 25, 2);
  const error = Object.assign(Error('limited'), { status: 403, rateLimitReset: String(Math.ceil((now + 180000) / 1000)) });
  assert(retryDelay(error, now, 1) >= 180000);
  error.rateLimitReset = undefined;
  error.retryAfter = new Date(now + 240000).toUTCString();
  assert(retryDelay(error, now, 1) >= 240000);
});

test('manifest cannot request asset from a different release tag', () => {
  const wrongTag = { ...asset, url: asset.url.replace('/v3.51.7/', '/v3.51.6/') };
  assert.throws(() => validateManifest({ ...manifest, asset: wrongTag }, '3.51.6', 'v3.51.7'),
    /Asset release or name mismatch/);
});

test('streaming download rejects truncated, oversized, corrupted and non-PE payloads', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-builder-download-test-'));
  const small = Buffer.alloc(512);
  small.write('MZ'); small.writeUInt32LE(128, 60); small.write('PE\0\0', 128); small.writeUInt16LE(0x8664, 132);
  const sha = crypto.createHash('sha256').update(small).digest('hex');
  const record = { ...asset, size: small.length, sha256: sha };
  try {
    const valid = path.join(folder, 'valid.exe');
    await streamAsset(asset.url, valid, record, undefined, stubHTTPS([{ body: small }]));
    assert.equal(await checkDownloadedFile(valid, record), valid);
    for (const [name, payload, expected] of [
      ['truncated.exe', small.subarray(0, 480), /Invalid update size/],
      ['oversized.exe', Buffer.concat([small, small]), /Download exceeded declared size/],
      ['corrupt.exe', Buffer.alloc(512), /Invalid update SHA-256/],
    ]) {
      await assert.rejects(streamAsset(asset.url, path.join(folder, name), record, undefined,
        stubHTTPS([{ body: payload }])), expected);
    }
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

test('a failed check preserves the validated ETag result for the next 304', async () => {
  let now=100000, count=0;
  const release={tag_name:'v3.51.7',assets:[{name:'update-manifest.json',browser_download_url:'https://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/update-manifest.json'},{name:asset.name,size:asset.size,browser_download_url:asset.url}]};
  const fetcher=async(url,etag)=>{
    if(!url.endsWith('/latest'))return {data:manifest};
    count++;
    if(count===1)return {data:release,etag:'"known"'};
    if(count===2)throw Error('offline');
    assert.equal(etag,'"known"');return {notModified:true,etag:'"known"'};
  };
  // Negative control: the exact repository candidate loses the cache on error.
  const vm=require('node:vm');
  const m={exports:{}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'fixtures/pre-audit-update-check.cjs'),'utf8'),{
    module:m,require:id=>id==='./update-core.cjs'?require('../app/update-core.cjs'):require(id),Buffer,URL,
  });
  const broken=new m.exports.UpdateCheck({installed:'3.51.6',clock:()=>now,onState:()=>{},fetcher});
  assert.equal((await broken.check()).state,'available');now+=300000;
  assert.equal((await broken.check()).state,'error');now+=300000;
  assert.equal((await broken.check()).state,'error');
  count=0;
  const fixed=new UpdateCheck({installed:'3.51.6',clock:()=>now,fetcher});
  assert.equal((await fixed.check()).state,'available');now+=300000;
  assert.equal((await fixed.check()).state,'error');now+=300000;
  assert.equal((await fixed.check()).state,'available');
});
test('validated disk cache survives restart and binds to installed version',async()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-cache-'));
  const cacheFile=path.join(folder,'cache.json');let now=100000;
  const release={tag_name:'v3.51.7',assets:[{name:'update-manifest.json',browser_download_url:'https://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/update-manifest.json'},{name:asset.name,size:asset.size,browser_download_url:asset.url}]};
  try{
    const first=new UpdateCheck({installed:'3.51.6',clock:()=>now,cacheFile,fetcher:async url=>url.endsWith('/latest')?{data:release,etag:'cached'}:{data:manifest}});
    await first.check();now+=300000;
    const second=new UpdateCheck({installed:'3.51.7',clock:()=>now,cacheFile,fetcher:async(_url,etag)=>{assert.equal(etag,'cached');return {notModified:true};}});
    assert.equal(second.last,null);assert.equal((await second.check()).state,'current');
    assert.equal(second.cached.info.installedVersion,'3.51.7');
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
test('failed manifest fetch never commits the release ETag',async()=>{
  const release={tag_name:'v3.51.7',assets:[{name:'update-manifest.json',browser_download_url:'https://github.com/TechSavage1989/Frame-Builder/releases/download/v3.51.7/update-manifest.json'}]};
  const c=new UpdateCheck({installed:'3.51.6',fetcher:async url=>url.endsWith('/latest')?{data:release,etag:'unusable'}:Promise.reject(Error('network failed'))});
  assert.equal((await c.check()).state,'error');assert.equal(c.etag,null);
});
test('manifest rejects stale asset filenames, prerelease versions and fake additional links',()=>{
  assert.throws(()=>validateManifest({...manifest,version:'3.51.7-beta'},'3.51.6','v3.51.7'));
  assert.throws(()=>validateManifest({...manifest,asset:{...asset,name:'Frame_Builder_3.51.6_Windows_x64.exe'}},'3.51.6','v3.51.7'));
  const readMore='https://github.com/TechSavage1989/Frame-Builder/releases/tag/v3.51.7';
  assert.equal(validateManifest({...manifest,readMore},'3.51.6','v3.51.7').readMore,null);
  assert.equal(validateManifest({...manifest,hasMoreNotes:true,readMore},'3.51.6','v3.51.7').readMore,readMore);
  assert.equal(validateManifest({...manifest,hasMoreNotes:true,readMore:readMore+'?redirect=evil'},'3.51.6','v3.51.7').readMore,null);
});
test('main-process scheduler checks unfocused windows and unbinds on close using real timers',async()=>{
  const {bindUpdateSchedule,INTERVAL_MS,FOCUS_MS}=require('../app/update-scheduler.cjs');
  assert.equal(INTERVAL_MS,300000);assert.equal(FOCUS_MS,120000);
  const win=new EventEmitter();win.isDestroyed=()=>false;win.isFocused=()=>false;
  let count=0,online=true;
  const checker={lastAt:Date.now(),check(){count++;this.lastAt=Date.now()}};
  bindUpdateSchedule({window:win,checker,online:()=>online,interval:30,focusAge:10});
  assert.equal(count,1);await new Promise(r=>setTimeout(r,80));
  assert(count>=3);online=false;const n=count;
  await new Promise(r=>setTimeout(r,60));assert.equal(count,n);
  online=true;win.emit('focus');assert.equal(count,n+1);
  win.emit('closed');const done=count;
  await new Promise(r=>setTimeout(r,60));assert.equal(count,done);
});
for (const layout of ['legacy', 'per-user']) test('only committed '+layout+' transactions are cleaned after helper exit',async()=>{
  const {finishInstallJobs,hashFile}=require('../app/update-housekeeping.cjs');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-cleanup-'));
  const storage=path.join(folder,'profile','updates'),id='b'.repeat(24);
  const target=path.join(folder,'My custom launcher.exe'),stage=path.join(layout==='legacy'?folder:storage,'.frame-builder-update-'+id);
  fs.mkdirSync(storage,{recursive:true});fs.mkdirSync(stage);
  fs.writeFileSync(target,'new');fs.writeFileSync(path.join(stage,'previous.exe'),'old');
  const sha256=await hashFile(target),oldSha256=await hashFile(path.join(stage,'previous.exe'));
  const payload=path.join(storage,'update-'+sha256+'.exe');fs.writeFileSync(payload,'new');
  const job={appId:'com.techsavage3d.canvasframe',id,target,storage,stage,payload,version:'3.51.7',sha256,oldSha256};
  const jf=path.join(storage,'install-'+id+'.json'),rf=path.join(storage,'result-'+id+'.json');
  fs.writeFileSync(jf,JSON.stringify(job));
  fs.writeFileSync(path.join(storage,'my-export.stl'),'keep');
  const helperLog=path.join(storage,'helper-'+id+'.log');fs.writeFileSync(helperLog,'installer output');
  const helperOut=path.join(storage,'helper-'+id+'.out.log');fs.writeFileSync(helperOut,'installer output');
  fs.writeFileSync(rf,JSON.stringify({id,state:'success',helperPid:process.pid}));
  try{
    assert.equal(await finishInstallJobs(storage),null);assert(fs.existsSync(stage));assert(fs.existsSync(helperLog));
    fs.writeFileSync(rf,JSON.stringify({id,state:'success',helperPid:-1}));
    assert.equal((await finishInstallJobs(storage)).state,'installed');
    assert(!fs.existsSync(stage));assert(!fs.existsSync(payload));assert(!fs.existsSync(jf));assert(!fs.existsSync(helperLog));assert(!fs.existsSync(helperOut));
    assert.equal(fs.readFileSync(path.join(storage,'rollback.exe'),'utf8'),'old');
    assert.equal(fs.readFileSync(path.join(storage,'my-export.stl'),'utf8'),'keep');
    assert.equal(fs.readFileSync(target,'utf8'),'new');
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
});

test('staging uses per-user storage without creating a Desktop folder',()=>{
  const {stagePath,isOwnedStage}=require('../app/update-staging.cjs');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-stage-'));
  const desktop=path.join(folder,'Desktop'),storage=path.join(folder,'profile','updates'),id='c'.repeat(24);
  fs.mkdirSync(desktop);fs.mkdirSync(storage,{recursive:true});
  const target=path.join(desktop,'Frame Builder.exe');fs.writeFileSync(target,'existing');
  try{
    const stage=stagePath(target,storage,id,desktop);
    assert.equal(stage,path.join(storage,'.frame-builder-update-'+id));
    assert.deepEqual(fs.readdirSync(desktop),['Frame Builder.exe']);
    assert(isOwnedStage({target,storage,id,stage}));
    assert(!isOwnedStage({target,storage,id,stage:desktop}));
    assert(!isOwnedStage({target,storage,id,stage:path.join(desktop,'unrelated')}));
    assert.throws(()=>stagePath(target,storage,'../other'));
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
test('cross-volume staging resolves the real target volume through a redirected folder',t=>{
  const {stagePath,volumeRoot,isOwnedStage}=require('../app/update-staging.cjs');
  if(process.platform!=='linux'||!fs.existsSync('/dev/shm')||fs.statSync(os.tmpdir()).dev===fs.statSync('/dev/shm').dev){t.skip('Hosted Windows exercises actual C:/D: installs');return}
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-stage-'));
  const other=fs.mkdtempSync('/dev/shm/frame-stage-');
  try{
    const redirected=path.join(folder,'Desktop');fs.symlinkSync(other,redirected,'dir');
    const target=path.join(redirected,'Frame Builder.exe'),id='d'.repeat(24);fs.writeFileSync(target,'existing');
    const stage=stagePath(target,folder,id);
    assert.equal(stage,path.join(volumeRoot(other),'.frame-builder-update-'+id));
    assert.notEqual(path.dirname(stage),redirected);
    assert.throws(()=>stagePath(target,folder,id,volumeRoot(other)),/outside the Desktop/);
    assert(isOwnedStage({target,storage:folder,id,stage}));
    assert.deepEqual(fs.readdirSync(other),['Frame Builder.exe']);
  }finally{fs.rmSync(folder,{recursive:true,force:true});fs.rmSync(other,{recursive:true,force:true})}
});

test('successful retry clears superseded failure records only after staging is gone',async()=>{
  const {finishInstallJobs,hashFile}=require('../app/update-housekeeping.cjs');
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-retry-cleanup-'));
  const storage=path.join(folder,'updates'),id='e'.repeat(24),target=path.join(folder,'Frame Builder.exe');
  const stage=path.join(storage,'.frame-builder-update-'+id);
  fs.mkdirSync(stage,{recursive:true});
  fs.writeFileSync(target,'new');fs.writeFileSync(path.join(stage,'previous.exe'),'old');
  const sha256=await hashFile(target),oldSha256=await hashFile(path.join(stage,'previous.exe'));
  const jobFile=path.join(storage,'install-'+id+'.json'),resultFile=path.join(storage,'result-'+id+'.json');
  fs.writeFileSync(jobFile,JSON.stringify({appId:'com.techsavage3d.canvasframe',id,target,storage,stage,sha256,oldSha256,version:'3.51.18'}));
  fs.writeFileSync(resultFile,JSON.stringify({id,state:'rolled-back',helperPid:-1}));
  try{
    assert.equal(await finishInstallJobs(storage),null);assert(fs.existsSync(jobFile));assert(fs.existsSync(stage));
    fs.rmSync(stage,{recursive:true});
    fs.writeFileSync(target,'unrecognized replacement');
    assert.equal(await finishInstallJobs(storage),null);assert(fs.existsSync(jobFile));
    fs.writeFileSync(target,'new');
    assert.equal(await finishInstallJobs(storage),null);
    assert(!fs.existsSync(jobFile));assert(!fs.existsSync(resultFile));
    assert.equal(fs.readFileSync(target,'utf8'),'new');
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
});

// Organization move bridge: the repository moves from TechSavage1989 to TechSavageWorks.
const NEW_OWNER='https://github.com/TechSavageWorks/Frame-Builder';
const OLD_OWNER='https://github.com/TechSavage1989/Frame-Builder';
test('org move: both repository owners are trusted for asset and release links, other owners are not',()=>{
  const {releaseUrl}=require('../app/update-core.cjs');
  const moved={...asset,url:asset.url.replace(OLD_OWNER,NEW_OWNER)};
  assert.equal(allowedUrl(asset.url,'asset'),asset.url);
  assert.equal(allowedUrl(moved.url,'asset'),moved.url);
  for(const u of [asset.url.replace('TechSavage1989','evil'),asset.url.replace('TechSavage1989','TechSavageWorks.evil'),
    asset.url.replace('TechSavage1989/Frame-Builder','TechSavageWorks/Oops'),'https://github.com/evil/TechSavageWorks/Frame-Builder/releases/download/v3.51.7/x.exe',
    'http://github.com/TechSavageWorks/Frame-Builder/releases/download/v3.51.7/x.exe','https://github.com:444/TechSavageWorks/Frame-Builder/releases/download/v3.51.7/x.exe'])
    assert.throws(()=>allowedUrl(u,'asset'),/Unsafe asset URL|Untrusted release asset URL/,u);
  assert.equal(validateManifest(manifest,'3.51.6','v3.51.7').asset.url,asset.url);
  assert.equal(validateManifest({...manifest,asset:moved},'3.51.6','v3.51.7').asset.url,moved.url);
  assert.throws(()=>validateManifest({...manifest,asset:{...asset,url:asset.url.replace('TechSavage1989','evil')}},'3.51.6','v3.51.7'),/Asset release or name mismatch/);
  assert.throws(()=>validateManifest({...manifest,asset:{...moved,url:moved.url.replace('/v3.51.7/','/v3.51.6/')}},'3.51.6','v3.51.7'),/Asset release or name mismatch/);
  assert.equal(releaseUrl(OLD_OWNER+'/releases/tag/v3.51.7','v3.51.7'),OLD_OWNER+'/releases/tag/v3.51.7');
  assert.equal(releaseUrl(NEW_OWNER+'/releases/tag/v3.51.7','v3.51.7'),NEW_OWNER+'/releases/tag/v3.51.7');
  assert.equal(releaseUrl('https://github.com/evil/Frame-Builder/releases/tag/v3.51.7','v3.51.7'),null);
  assert.equal(validateManifest({...manifest,hasMoreNotes:true,readMore:NEW_OWNER+'/releases/tag/v3.51.7'},'3.51.6','v3.51.7').readMore,NEW_OWNER+'/releases/tag/v3.51.7');
  assert.equal(validateManifest({...manifest,hasMoreNotes:true,readMore:'https://github.com/evil/Frame-Builder/releases/tag/v3.51.7'},'3.51.6','v3.51.7').readMore,null);
});
function releaseFor(base){
  return {tag_name:'v3.51.7',assets:[{name:'update-manifest.json',browser_download_url:base+'/releases/download/v3.51.7/update-manifest.json'},
    {name:asset.name,size:asset.size,browser_download_url:base+'/releases/download/v3.51.7/'+asset.name}]};
}
for(const [label,base,manifestUrl] of [['before the move (old owner)',OLD_OWNER,asset.url],
  ['after the move (feed reports new owner, manifest keeps old-owner URL)',NEW_OWNER,asset.url],
  ['after the move (manifest written with new owner)',NEW_OWNER,asset.url.replace(OLD_OWNER,NEW_OWNER)]])
  test('org move: update check succeeds '+label,async()=>{
    const fetched=[];
    const c=new UpdateCheck({installed:'3.51.6',fetcher:async url=>{fetched.push(url);return url.endsWith('/latest')?{data:releaseFor(base)}:{data:{...manifest,asset:{...asset,url:manifestUrl}}}}});
    const result=await c.check();
    assert.equal(result.state,'available',result.message);
    assert.equal(fetched[1],base+'/releases/download/v3.51.7/update-manifest.json');
    assert.equal(result.info.asset.url,manifestUrl);
  });
test('org move: a release reported under any other owner is still rejected',async()=>{
  const evil='https://github.com/evil/Frame-Builder';
  const manifestOnly=new UpdateCheck({installed:'3.51.6',fetcher:async url=>url.endsWith('/latest')?{data:releaseFor(evil)}:{data:manifest}});
  assert.match((await manifestOnly.check()).message,/Untrusted or missing manifest asset URL/);
  const exeOnly=releaseFor(NEW_OWNER);exeOnly.assets[1].browser_download_url=evil+'/releases/download/v3.51.7/'+asset.name;
  const mixed=new UpdateCheck({installed:'3.51.6',fetcher:async url=>url.endsWith('/latest')?{data:exeOnly}:{data:manifest}});
  assert.match((await mixed.check()).message,/Release executable metadata mismatch/);
  const wrongSize=releaseFor(NEW_OWNER);wrongSize.assets[1].size=asset.size+1;
  const sized=new UpdateCheck({installed:'3.51.6',fetcher:async url=>url.endsWith('/latest')?{data:wrongSize}:{data:manifest}});
  assert.match((await sized.check()).message,/Release executable metadata mismatch/);
});
test('org move: API redirect to /repositories/<id> and asset redirects to the new owner are followed',async()=>{
  const body=JSON.stringify({tag_name:'v3.51.7'});
  const api=stubHTTPS([{status:301,headers:{location:'https://api.github.com/repositories/123456789/releases/latest'}},{body}]);
  assert.deepEqual((await fetchJson('https://api.github.com/repos/TechSavage1989/Frame-Builder/releases/latest',null,0,api)).data,{tag_name:'v3.51.7'});
  assert.equal(api.calls,2);
  const manifestRedirect=stubHTTPS([{status:301,headers:{location:NEW_OWNER+'/releases/download/v3.51.7/update-manifest.json'}},
    {status:302,headers:{location:'https://release-assets.githubusercontent.com/github-production-release-asset/1/manifest'}},{body:'{"ok":true}'}]);
  assert.deepEqual((await fetchJson(OLD_OWNER+'/releases/download/v3.51.7/update-manifest.json',null,0,manifestRedirect)).data,{ok:true});
  const evilRedirect=stubHTTPS([{status:301,headers:{location:'https://evil.example/repositories/1/releases/latest'}}]);
  await assert.rejects(fetchJson('https://api.github.com/repos/TechSavage1989/Frame-Builder/releases/latest',null,0,evilRedirect),/Untrusted update endpoint/);
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'frame-builder-move-test-'));
  const small=Buffer.alloc(512);small.write('MZ');small.writeUInt32LE(128,60);small.write('PE\0\0',128);small.writeUInt16LE(0x8664,132);
  const record={...asset,size:small.length,sha256:crypto.createHash('sha256').update(small).digest('hex')};
  try{
    const file=path.join(folder,'moved.exe');
    await streamAsset(asset.url,file,record,undefined,stubHTTPS([{status:301,headers:{location:asset.url.replace(OLD_OWNER,NEW_OWNER)}},
      {status:302,headers:{location:'https://release-assets.githubusercontent.com/github-production-release-asset/1/exe'}},{body:small}]));
    assert.equal(await checkDownloadedFile(file,record),file);
  }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
