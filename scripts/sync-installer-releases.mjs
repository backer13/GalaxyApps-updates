import fs from 'node:fs/promises';
import path from 'node:path';
import {inspectApk,sha256} from '../installer/lib/apk.mjs';
import {latestRelease} from '../installer/lib/releases.mjs';

import os from 'node:os';
import {execFileSync} from 'node:child_process';

const wingie='https://ex5app.wingie.ru/apps/71';
const signer='c8a2e9bccf597c2fb6dc66bee293fc13f2fc47ec77bc6b2b0d52c11f51192ab8';

async function verifySigner(bytes){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'carlyx-'));
 try{
  let jar=process.env.APKSIGNER_JAR;
  if(!jar){
   const tools=path.join(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT,'build-tools');
   const versions=(await fs.readdir(tools)).filter(v=>/^\d+\.\d+\.\d+$/.test(v)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
   jar=path.join(tools,versions.at(-1),'lib','apksigner.jar');
  }
  const apk=path.join(dir,'base.apk');
  await fs.writeFile(apk,bytes);
  const out=execFileSync('java',['-jar',jar,'verify','--print-certs',apk],{encoding:'utf8',timeout:30000});
  const certs=[...out.matchAll(/^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)\s*$/gm)];
  if(certs.length!==1 || certs[0][1]!==signer)throw Error('Unexpected CarLyx signer');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}

async function mirrorCarlyx(app){
 const page=await fetch(wingie,{redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!page.ok)throw Error('Wingie HTTP '+page.status);
 const raw=(await page.text()).match(/<script\b[^>]*\bid=["']store-app-data["'][^>]*>([\s\S]*?)<\/script>/i);
 if(!raw)throw Error('Missing Wingie app metadata');
 const data=JSON.parse(raw[1]);
 if(data.id!==71 || data.package!=='dev.ex5.telemetry' || data.package!==app.package ||
    data.apk_url!=='/apps/71/base.apk' || !Number.isSafeInteger(data.version_code) ||
    !Number.isSafeInteger(data.size) || data.size<=0 || data.size>95*1024*1024 ||
    !/^[a-f0-9]{64}$/.test(data.sha256sum))throw Error('Invalid CarLyx metadata');
 if(data.version_code===app.versionCode && data.version_name===app.version &&
    data.sha256sum===app.sha256 && data.size===app.bytes)return null;
 if(data.version_code<=app.versionCode)throw Error('Refusing downgrade or changed build with same versionCode');
 const response=await fetch(wingie+'/base.apk',{redirect:'error',signal:AbortSignal.timeout(180000)});
 if(!response.ok)throw Error('CarLyx APK HTTP '+response.status);
 const chunks=[];
 let size=0;
 for await(const chunk of response.body){
  size+=chunk.length;
  if(size>data.size)throw Error('Oversized CarLyx APK');
  chunks.push(chunk);
 }
 const bytes=Buffer.concat(chunks);
 if(size!==data.size || await sha256(bytes)!==data.sha256sum)throw Error('CarLyx APK size/hash mismatch');
 await verifySigner(bytes);
 const {package:pkg,version,versionCode,minSdk}=inspectApk(bytes);
 if(pkg!==app.package || version!==data.version_name || versionCode!==data.version_code ||
    minSdk>28)throw Error('CarLyx APK metadata mismatch or Android 9 no longer supported');
 return {bytes,entry:{...app,file:'assets/apps/carlyx-latest.apk',version,versionCode,minSdk,bytes:size,sha256:data.sha256sum}};
}


const catalogPath='installer/catalog.json',catalog=JSON.parse(await fs.readFile(catalogPath,'utf8'));
const repositories={geelysound:'Aowa048/geely-sound-updates',yandexmusiclite:'KorenskoyR/YandexMusicLite'};
let failed=false;
for(const app of catalog.apps){
 if(app.id==='carlyx'){
  try{
   const update=await mirrorCarlyx(app);
   if(update){
    await fs.writeFile(path.join('installer',update.entry.file),update.bytes);
    Object.assign(app,update.entry);
    await fs.writeFile(catalogPath,JSON.stringify(catalog,null,2)+'\n');
    console.log('CarLyx: mirrored '+app.version+', SHA256 '+app.sha256);
   }else console.log('CarLyx: already current '+app.version);
  }catch(error){failed=true;console.error('CarLyx: '+error.message);}
  continue;
 }
 if(!repositories[app.id]||app.github!==repositories[app.id])continue;
 try{
  const release=await latestRelease(app.github,(url,options)=>fetch(url,{...options,headers:{Accept:'application/vnd.github+json',...(process.env.GITHUB_TOKEN?{Authorization:'Bearer '+process.env.GITHUB_TOKEN}:{})}}));
  if(app.githubAssetId===release.assetId&&app.bytes===release.bytes&&(!release.sha256||app.sha256===release.sha256)&&app.version===release.version){console.log(app.name+': already current '+app.version);continue;}
  if(release.bytes>95*1024*1024)throw Error('APK exceeds GitHub repository file limit');
  const response=await fetch(release.downloadUrl,{signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('APK download HTTP '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer()),digest=await sha256(bytes);
  if(bytes.length!==release.bytes||release.sha256&&digest!==release.sha256)throw Error('Release APK size/hash mismatch');
  const metadata=inspectApk(bytes);if(metadata.package!==app.package)throw Error('Release APK package changed');
  const file='assets/apps/'+app.id+'-latest.apk',target=path.join('installer',file);
  const next={...app,...{file,version:metadata.version,versionCode:metadata.versionCode,minSdk:metadata.minSdk,bytes:bytes.length,sha256:digest,githubAssetId:release.assetId,sourceUrl:release.releaseUrl}};
  if(app.sourceArchive)next.sourceArchive=release.sourceArchive;
  let licenseText;
  if(app.licenseUrl){const license=await fetch(release.licenseUrl.replace('https://github.com/','https://raw.githubusercontent.com/').replace('/blob/','/'),{signal:AbortSignal.timeout(30000)});if(!license.ok)throw Error('Corresponding source license unavailable');licenseText=await license.text();next.licenseUrl=release.licenseUrl;}
  await fs.writeFile(target,bytes);
  if(licenseText!==undefined)await fs.writeFile('installer/licenses/YandexMusicLite-GPL-3.0.txt',licenseText);
  Object.assign(app,next);
  // Persist each successful app independently; a failure never replaces its last working entry.
  await fs.writeFile(catalogPath,JSON.stringify(catalog,null,2)+'\n');
  console.log(app.name+': mirrored '+metadata.version+', SHA256 '+digest);
 }catch(error){failed=true;console.error(app.name+': '+error.message);}
}
if(failed)process.exitCode=1;
