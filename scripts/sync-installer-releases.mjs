import fs from 'node:fs/promises';
import path from 'node:path';
import {inspectApk,sha256} from '../installer/lib/apk.mjs';
import {latestRelease} from '../installer/lib/releases.mjs';

const catalogPath='installer/catalog.json',catalog=JSON.parse(await fs.readFile(catalogPath,'utf8'));
const repositories={geelysound:'Aowa048/geely-sound-updates',yandexmusiclite:'KorenskoyR/YandexMusicLite'};
let failed=false;
for(const app of catalog.apps){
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
