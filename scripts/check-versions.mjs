// 출시 버전이 모든 파일에서 같은지 확인한다.
// Android 프로젝트(android/)는 이 저장소에 없을 수 있으므로, 없으면 건너뛴다고 알리고 나머지를 검사한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const abs = (rel) => path.join(root, rel);
const exists = (rel) => fs.existsSync(abs(rel));
const read = (rel) => fs.readFileSync(abs(rel), 'utf8');
const problems = [];
const warnings = [];

const pkg = JSON.parse(read('package.json'));
const version = pkg.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) problems.push(`package.json version ${version} must be X.Y.Z`);

const lock = JSON.parse(read('package-lock.json'));
if (lock.version !== version) problems.push(`package-lock.json version ${lock.version} != ${version}`);
if (lock.packages?.['']?.version !== version) {
  problems.push(`package-lock.json packages[""].version ${lock.packages?.['']?.version} != ${version}`);
}

// Android (선택): android/app/build.gradle 이 있을 때만 검사한다.
let androidNote = 'skipped (android/ not present)';
if (exists('android/app/build.gradle')) {
  const gradle = read('android/app/build.gradle');
  const versionName = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
  const versionCode = Number(gradle.match(/versionCode\s+(\d+)/)?.[1]);
  if (versionName !== version) problems.push(`android versionName ${versionName} != ${version}`);
  if (!Number.isInteger(versionCode) || versionCode <= 0) problems.push('android versionCode is missing');
  else if (versionCode < 40) problems.push(`android versionCode ${versionCode} must be at least 40`);
  if (!/applicationId "net\.diski\.app"/.test(gradle)) problems.push('Android applicationId changed');
  if (!/storeFile file\(System\.getenv\("DISKI_KEYSTORE_PATH"\) \?: "diski-release\.keystore"\)/.test(gradle)) {
    problems.push('Android release signing is not pinned to a stable keystore');
  }
  androidNote = `versionName ${versionName}, versionCode ${versionCode}`;
} else {
  warnings.push('android/app/build.gradle is not in this repository; skipped Android version checks.');
}

const nsi = read('electron/installer.nsi');
const nsiVersion = nsi.match(/!define APP_VERSION\s+"([^"]+)"/)?.[1];
if (nsiVersion !== version) problems.push(`installer.nsi APP_VERSION ${nsiVersion} != ${version}`);
if (!/VIProductVersion\s+"\$\{APP_VERSION4\}"/.test(nsi) || !/VIAddVersionKey\s+"ProductVersion"\s+"\$\{APP_VERSION\}"/.test(nsi)) {
  problems.push('installer.nsi does not embed the Windows version resource');
}

// 실제 배포 경로: release.yml은 v* 태그에서 Windows zip을 만들어 GitHub Release에 올린다.
const release = read('.github/workflows/release.yml');
if (!/tags:\s*\n\s*-\s*'v\*'/.test(release)) problems.push("release.yml does not trigger on v* tags");
if (!/npx electron-builder --win --dir --x64/.test(release)) problems.push('release.yml does not build the Windows app');
if (!/Diski-\$version-win-x64\.zip/.test(release)) problems.push('release.yml zip name does not use the package version');
if (!/softprops\/action-gh-release/.test(release)) problems.push('release.yml does not publish a GitHub Release');

const windows = read('.github/workflows/windows.yml');
if (!/npx electron-builder --win --dir --x64/.test(windows)) problems.push('windows.yml does not build the Windows unpacked app');

const pages = read('.github/workflows/pages.yml');
if (!/path:\s*dist/.test(pages)) problems.push('pages.yml does not upload dist');

for (const warning of warnings) console.warn(`Warning: ${warning}`);
if (problems.length) {
  console.error('Version check failed:');
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
console.log(`Version check passed: ${version} (Android ${androidNote}).`);
