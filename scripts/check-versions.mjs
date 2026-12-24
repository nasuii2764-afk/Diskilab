// 출시 버전이 모든 파일에서 같은지 확인한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const problems = [];

const pkg = JSON.parse(read('package.json'));
const version = pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) problems.push(`package.json version ${version} must be X.Y.Z`);

const lock = JSON.parse(read('package-lock.json'));
if (lock.version !== version) problems.push(`package-lock.json version ${lock.version} != ${version}`);
if (lock.packages?.['']?.version !== version) {
  problems.push(`package-lock.json packages[""].version ${lock.packages?.['']?.version} != ${version}`);
}

const gradle = read('android/app/build.gradle');
const versionName = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
const versionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
if (versionName !== version) problems.push(`android versionName ${versionName} != ${version}`);
if (!Number.isInteger(versionCode) || versionCode <= 0) problems.push('android versionCode is missing');
else if (versionCode < 40) problems.push(`android versionCode ${versionCode} must be at least 40`);

const nsi = read('electron/installer.nsi');
const nsiVersion = nsi.match(/!define APP_VERSION\s+"([^"]+)"/)?.[1];
if (nsiVersion !== version) problems.push(`installer.nsi APP_VERSION ${nsiVersion} != ${version}`);
if (!/VIProductVersion\s+"\$\{APP_VERSION4\}"/.test(nsi) || !/VIAddVersionKey\s+"ProductVersion"\s+"\$\{APP_VERSION\}"/.test(nsi)) {
  problems.push('installer.nsi does not embed the Windows version resource');
}

const workflow = read('.github/workflows/release.yml');
const dispatchTag = workflow.match(/default:\s*'v([^']+)'/)?.[1];
if (dispatchTag !== version) problems.push(`release.yml workflow_dispatch default tag v${dispatchTag} != v${version}`);

const gradleSource = read('android/app/build.gradle');
if (!/assembleRelease/.test(workflow)) problems.push('release.yml does not build the signed release APK');
if (!/applicationId "net\.diski\.app"/.test(gradleSource)) problems.push('Android applicationId changed');
if (!/storeFile file\(System\.getenv\("DISKI_KEYSTORE_PATH"\) \?: "diski-release\.keystore"\)/.test(gradleSource)) {
  problems.push('Android release signing is not pinned to a stable keystore');
}

if (problems.length) {
  console.error('Version check failed:');
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
console.log(`Version check passed: ${version} (Android versionCode ${versionCode}).`);
