# Diski v0.9.89 — Evaluation Brief for AI Review

> This document is the single source of truth for evaluating Diski version 0.9.89.
> It contains the download links, the full feature description, the technical
> architecture, and the recent change log. Only version 0.9.89 is in scope.

---

## 1. Download links (v0.9.89 only)

| Platform | File | Link |
|---|---|---|
| Windows (EXE installer) | `Diski-0.9.89-setup.exe` | https://github.com/weps-nascar-10s/Diski/releases/download/v0.9.89/Diski-0.9.89-setup.exe |
| Android (APK) | `Diski-0.9.89.apk` | https://github.com/weps-nascar-10s/Diski/releases/download/v0.9.89/Diski-0.9.89.apk |
| Web (all platforms) | (hosted) | https://weps-nascar-10s.github.io/Diski/ |
| Source (tag) | `v0.9.89` | https://github.com/weps-nascar-10s/Diski/tree/v0.9.89 |
| All assets | release page | https://github.com/weps-nascar-10s/Diski/releases/tag/v0.9.89 |

> Note: The release workflow builds the EXE (Windows) and APK (Android) from the
> `v0.9.89` tag. The web build is deployed to GitHub Pages from `main`. The
> SHA-256 checksums are provided in the release notes because the binaries are
> not code-signed.

---

## 2. Product overview

Diski is a helper application for the game **Zenless Zone Zero (ZZZ 3.4)**.
It reads disk (drive disc) stats from the game screen, stores them, and
computes hit-rate and damage differences so the player can pick the better
disk. It also estimates the probability of reaching a target hit-rate when
enhancing a disk.

Supported platforms:
- Windows (EXE, via Electron)
- Android (APK, via Capacitor)
- Web (PWA, any browser)

Core value proposition:
1. Read disk stats from a photo / screenshot / screen share (OCR).
2. Store disks per character preset.
3. Compare damage before/after a disk swap.
4. Estimate enhancement success probability.

All data stays on the device. No image or stat is sent to a server. OCR runs
locally in the browser/Electron via ONNX (PaddleOCR) and Tesseract.

---

## 3. Full feature list (detailed)

### 3.1 Disk reading (OCR)
- **Input methods** (available depending on platform):
  - Camera (live preview, device camera).
  - Image file (screenshot upload).
  - Screen share (desktop window capture; EXE/Web only, hidden on APK).
- **Full-image OCR for camera/file**: the whole photo is analyzed for maximum
  accuracy. Both PaddleOCR and Tesseract are run and merged (`recognizeText`).
- **Screen-share fast path**: coordinate/region-based quick read (8 regions)
  for low latency; marked with a "추천 (recommended)" badge on EXE/Web.
- **Reading regions (8)**: disk name (set), disk number (slot), enhancement
  level, main option (name + value), sub-option 1..4 (name + value).
- **Name/value split**: each line is split into left name and right numeric
  value at a configurable share (default 62% / 55%).
- **Enhancement level inference**: if level is not read, it is estimated from
  the enhancement count (e.g. +15 when count >= 4).
- **Confidence handling**: low-confidence reads are flagged "확인 필요
  (needs check)" and the UI asks the user to verify.
- **Sub-option count handling**: if 2 or fewer sub-options are read, a warning
  is shown and registration is blocked until corrected.

### 3.2 Region management
- **Auto-detect regions**: pick a disk-detail screenshot; PaddleOCR flattens
  the result into bounding boxes; the app matches set name / slot number /
  level / main option / sub-options and proposes 8 crops. The user accepts or
  rejects.
- **Sticker-style region editor (v0.9.89)**: on the captured image, 8 region
  boxes are shown as draggable/resizable stickers. Drag inside to move, drag
  the bottom-right corner to resize. Press "저장 (save)" to store the
  normalized regions into the profile for the current resolution.
- **Per-resolution profiles**: regions are stored per screen resolution
  (default base 1280x720). Each resolution keeps its own crop set.
- **No manual number input**: the old coordinate text inputs were removed;
  regions are edited visually only.

### 3.3 Presets
- Save a character + target hit-rate + disk set as one preset.
- Multiple presets per device.
- Backup/restore presets via file.

### 3.4 My disks
- Store registered disks per slot (1-6).
- Register from OCR or manual input.
- Edit, delete, reorder.

### 3.5 Hit-rate / damage calculation
- Compute hit-rate contribution per disk.
- Compare two disks (before/after swap) and show damage delta.
- Simple mode hides advanced settings and auto-matches targets.

### 3.6 Enhancement probability
- Estimate probability of reaching a target hit-rate given current disks and
  enhancement budget.
- Show expected enhancement count.

### 3.7 Settings
- **Usage**: simple mode toggle, auto-save toggle.
- **Display**: base theme "White Green" (light green + white, default);
  sub-themes "Indigo", "White", "Black", "Green"; decimal places, font
  size, reduced motion, chart animation.
  Legacy saved default theme values migrate to "White Green".
- **Menu access**: per-platform choice stored in `diski.menuAccess.v1`.
  - APK (native): bottom tabs + more / semicircle (parenthesis-shaped)
    rotary dial / top-left menu button (drawer).
  - EXE (electron): top tab bar / left sidebar.
  - Web: semicircle (parenthesis-shaped) rotary dial (default on phones/tablets) / top tab bar
    (default on PC) / hover dropdown mega menu / left sidebar (narrow screens
    fall back to a drawer behind a top-left menu button).
- **Photo reading**: local only, no server upload.
- **Reading regions**: auto-detect button + tutorial; visual edit hint.
- **Data**: storage size, version, backup status, export/import, reset.

### 3.8 History / stats tab
- Empty state with guidance until data exists.

### 3.9 Help / tutorial tab
- 7 tutorial sections, each with a photo slot and a placeholder ("사진 준비
  중") when the photo is missing:
  1. 사진 찍는 법 (how to take the photo)
  2. OCR 읽는 법 (how OCR reads)
  3. 인식 위치 수정 (region editing, v0.9.89)
  4. 자동 영역 찾기 (auto-detect)
  5. EXE/웹 화면 공유 (screen share)
  6. 문제 해결 (troubleshooting)
  7. (and more)
- Tutorials are reachable near each feature via a "튜토리얼" button.

### 3.10 Onboarding
- 3-step guide card on first run: read disk, save preset, check hit/damage.
- Simple-mode quick-start card.

### 3.11 PWA / offline
- Service worker (`public/sw.js`) caches assets; registered in `main.tsx`.
- Works offline for reading already-cached content.

### 3.12 Mobile UX
- **Menu modes** (chosen in Settings → 메뉴 접근 방식):
  - `topbar`: fixed header; desktop has logo + auto-save row and a horizontal
    tab row; mobile falls back to bottom tabs.
  - `hover` (web): top row with 5 main tabs + "전체 메뉴"; hovering opens a
    dropdown panel with all tabs (click pins it). Mobile falls back to bottom
    tabs.
  - `sidebar`: left sidebar (236px) on desktop; on narrow screens a top-left
    menu button opens a slide-in drawer.
  - `bottom` (APK): bottom tab bar with 5 tabs + "더보기"; active tab has an
    accent bar on top.
  - `drawer` (APK): top-left menu button opens a slide-in drawer.
  - `dial` (APK and non-PC web): tall, narrow semicircle dial shaped like
    "(" (50×220 px) fixed at the right edge, overlaid on top of the page
    without shifting or narrowing the main content; turn it clockwise or
    counter-clockwise around its centre to
    cycle tabs (36° per tab, pointer rotation scaled by 0.65 so it is not
    too sensitive, wraps around); a small marker dot follows the inside of
    the curve; a bubble shows the preview tab and count; release selects;
    tap opens the full menu sheet; arrow keys work too.
- **Motion**: tab view transitions (slide on native, short fade on electron,
  fade on web), drawer/backdrop slide, hover dropdown drop, dial rotation and
  preview bubble, knob pulse, bottom tab indicator. All disabled by the
  "애니메이션 줄이기" setting and `prefers-reduced-motion`.
- "더보기" opens a modern bottom sheet (grid, blur, swipe-to-close, focus
  trap).
- Skip link for keyboard users.
- 16px base font on mobile, tabular-nums for numbers.

### 3.13 Tabs (8 menus, matching README)
1. 홈 (Home) — usage, terms, photo-reading guide, save/backup guide.
2. 프리셋 (Presets) — character/engine/disk set save; sub-tabs list/edit.
3. 목표 명중 설정 (Target hit) — valid sub-options + per-disk target.
4. 마이 디스크 (My disks) — stored disks, filter, push to preset.
5. 강화도우미 (Enhance helper) — screen-share read + enhance advice.
6. 디스크 시뮬 (Disk sim, BETA) — random/level-start enhancement sim.
7. 디스크 비교 (Disk compare) — swap damage delta.
8. 설정 (Settings) — theme, auto-save, backup, reset.

---

## 4. Technical architecture

- **Stack**: React 19, TypeScript 5.9, Vite 7.
- **OCR**: `ppu-paddle-ocr` (ONNX Runtime Web) + Tesseract.js fallback,
  merged in `src/lib/recognition.ts` (`recognizeText`).
- **Layout clustering**: `src/lib/ocrLayout.ts` (`adjustCropForUiScale`,
  crop helpers).
- **Auto-detect**: `src/lib/ocrAutoDetect.ts` (bounding-box matching).
- **State**: React state + localStorage (account, presets, my disks, OCR
  profiles, settings).
- **Desktop wrapper**: Electron 45 (`electron/main.cjs`, NSIS installer).
- **Mobile wrapper**: Capacitor 7 (`android/`).
- **Tests**: Vitest, 118 tests across 12 files.
- **Build**: `npm run build` (tsc -b && vite build).

Key files (v0.9.89):
- `src/App.tsx` — tabs, menu modes, more-sheet.
- `src/lib/menuMode.ts` — platform menu options, non-PC web detection,
  default menu mode, load/save.
- `src/components/DialNav.tsx` — semicircle (parenthesis-shaped) rotary dial navigation.
- `src/lib/defs.ts`, `src/lib/types.ts`, `src/lib/account.ts` — settings and
  theme defaults/migration.
- `scripts/make-icons.py` — regenerates square, no-rounded-corner web, EXE,
  APK, and in-app icons from `design/logo/d-rabbit-light.png`.
- `src/components/DiskOcrDialog.tsx` — OCR dialog, region editor, tutorial
  button.
- `src/screens/SettingsTab.tsx` — settings, auto-detect, (manual inputs
  removed).
- `src/screens/HelpTab.tsx` — tutorials.
- `src/screens/HistoryTab.tsx` — history/stats empty state.
- `src/lib/ocrAutoDetect.ts` — auto-detect module (new).
- `src/lib/paddleOcr.ts` — PaddleOCR wrapper + `paddleOcrReadItems`.
- `src/styles.css` — modern UI + more-sheet + polish + region editor.

---

## 5. Recent change log (v0.9.89)

1. Removed the right-side content padding in dial menu mode. The dial is
   now an overlay on top of the page, so the main content is not pushed or
   narrowed to the left on web and mobile.
2. Bumped version to 0.9.89 across all version files.

### v0.9.88
1. Made the right-side semicircle dial taller: 50×220 px half-ellipse
   shaped like "(" attached to the right edge (26% of screen height,
   narrow so it does not cover much of the screen).
2. Lowered dial sensitivity: pointer rotation is scaled by 0.65, so one
   tab needs about 55° of finger rotation and the first tab switches at
   about 28° (previously 18°). A marker dot now follows the inside of the
   curve instead of rotating a dashed ring.
3. Updated checklist and AI eval notes.
4. Bumped version to 0.9.88 across all version files.

### v0.9.87
1. Changed the right-side dial from a full circle to a half-circle shaped
   like "(" (parenthesis), attached to the right edge. Turning it clockwise
   or counter-clockwise still cycles tabs (36° per tab, wraps around). Tap
   opens the full menu; arrow keys work too. Option label is now
   "오른쪽 반원 다이얼".
2. Removed rounded corners from all icons. Web/PWA/favicon, EXE, APK
   launcher, and the in-app brand mark now match the APK adaptive icon:
   a full-bleed light-green square with the round rabbit face in the centre.
   Removed the Android round icon entry.
3. Removed unnecessary theme wording: the legacy-default phrase and the
   extra hint line above the theme picker.
4. Bumped version to 0.9.87 across all version files.

### v0.9.86
1. Replaced the vertical slide dial with a round rotary dial at the right
   side of the screen. Turn it clockwise or counter-clockwise around its
   centre to cycle tabs (36° per tab, wraps around). Release selects the tab,
   a tap opens the full menu, and arrow keys work too.
2. Added a rotating ring/notch, centre tab icon, and a small preview bubble
   with the tab name and position while turning.
3. Updated the option label and hints to "오른쪽 원형 다이얼".
4. Bumped version to 0.9.86 across all version files.

### v0.9.85
1. New default app theme "White Green": light green accents on white
   (green is a small share of the screen). The previous dark-indigo theme is
   kept as sub-theme "Indigo"; White/Black/Green remain sub-themes.
2. Settings theme picker split into base theme and sub-themes, using colour
   tone names. Legacy saved default theme values move to "White Green".
3. Web default menu mode on non-PC devices is now the dial; PC web keeps the
   top tab bar. Dial is also selectable on web.
4. Recoloured the rabbit logo into light green + white and regenerated all
   platform assets: website favicon/PWA/OG icons, EXE icon tile, APK legacy,
   round, and adaptive icons, plus a dedicated in-app brand mark.
5. Light background colours in manifest, theme-color, Capacitor, Electron,
   and the Electron result window.
6. Bumped version to 0.9.85 across all version files.

### v0.9.84
1. Per-platform menu access modes selectable in Settings (stored per platform):
   APK — bottom tabs / right-edge dial drag / top-left drawer; EXE — top tab
   bar / left sidebar; Web — top tab bar / hover dropdown mega menu / left
   sidebar.
2. Added `DialNav`: right-edge dial gesture with scrolling HUD, haptics, tap
   for full menu, keyboard arrows.
3. Added hover mega menu for web (hover to open, click pins, Esc/outside
   closes).
4. Added basic motion per platform: tab transitions (native slide, electron
   fade, web fade), drawer slide + backdrop fade, dropdown drop, dial HUD and
   knob pulse, bottom tab indicator animation; honors reduced-motion.
5. Added "메뉴 접근 방식" settings card.
6. Bumped version to 0.9.89 across all version files.

### v0.9.83
1. Desktop menu moved from the left sidebar to a fixed top header: row 1 has
   the logo and auto-save toggle, row 2 has the horizontal tab bar.
2. Removed the "메뉴 위치" (menu position) setting and the sidebar code.
3. Content column is centered with max width 1200px.
4. Mobile bottom tab bar: active tab now shows an accent bar on top.
5. Bumped version to 0.9.89 across all version files.

### v0.9.82
1. Added sticker-style region editor on the captured image (drag to move,
   corner drag to resize, save to profile).
2. Renamed "좌표 뽑기" to "인식 위치 수정".
3. Removed the live coordinate-picker UI (button, copy, save picked crops).
4. Removed settings manual coordinate inputs (number fields, resolution
   selector, split inputs, save/reset buttons); kept auto-detect + hint.
5. Enlarged OCR dialog window (modal-wide 1100px / 95dvh).
6. Updated HelpTab tutorial entry to "인식 위치 수정".
7. Updated help text "좌표" → "영역".
8. Bumped version to 0.9.89 across all version files.
9. Bumped service-worker cache to `diski-v10`.

---

## 6. Known limitations

- Tutorial photos are not bundled; the app shows a "사진 준비 중" placeholder
  until the user adds files under `public/tutorial/`.
- Auto-detect matching heuristics need real-game-screen validation.
- APK has no screen share (camera/file only).
- Binaries are not code-signed; SHA-256 checksums are provided in release
  notes.
- Region editor drag uses pointer events; very small screens may be cramped.

---

## 7. Evaluation focus suggestions

- Does the region editor feel like stickers (drag/resize) and save correctly?
- Is the larger OCR dialog comfortable on mobile?
- Is removing manual coordinate input acceptable given the visual editor?
- Are the tutorial placeholders acceptable until photos are added?
- Any regressions in OCR accuracy after the OCR path changes?
- Accessibility: focus trap in more-sheet, skip link, keyboard navigation.

---

*Generated for AI evaluation of Diski v0.9.89.*
