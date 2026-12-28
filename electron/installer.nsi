; Diski Windows installer.
; Run from the repository root after `electron-builder --win --dir --x64`:
;   makensis /DAPP_VERSION=1.0.0 electron/installer.nsi
; The script packages the already-built win-unpacked directory, so it does not
; need Wine or the electron-builder NSIS post-processing step.

!include "MUI2.nsh"
!include "LogicLib.nsh"

!define APP_NAME "DISKI BETA"
!ifndef APP_VERSION
!define APP_VERSION "0.9.99"
!endif
; Windows 파일 속성(자세히)에 표시할 버전. VIProductVersion은 숫자 4자리 형식만 받는다.
!define APP_VERSION4 "${APP_VERSION}.0"
!define APP_EXE "DISKI BETA.exe"
!define APP_DIR "${__FILEDIR__}/../release/win-unpacked"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DiskiNet"

Name "${APP_NAME}"
OutFile "${__FILEDIR__}/../release/DISKI-BETA-${APP_VERSION}-setup.exe"
InstallDir "$PROGRAMFILES64\${APP_NAME}"
InstallDirRegKey HKLM "${UNINST_KEY}" "InstallLocation"
RequestExecutionLevel admin
Unicode true
SetCompressor zlib
BrandingText "${APP_NAME} ${APP_VERSION}"

; 설치 파일 속성에 제품 이름·버전을 기록한다. 없으면 Windows에서 버전이 비어 보인다.
VIProductVersion "${APP_VERSION4}"
VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "FileDescription" "Diski Windows installer"
VIAddVersionKey "CompanyName" "Diski"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 Diski"

!define MUI_ICON "${__FILEDIR__}/../build/icon.ico"
!define MUI_UNICON "${__FILEDIR__}/../build/icon.ico"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "Korean"
!insertmacro MUI_LANGUAGE "English"

; 앱이 실행 중이면 파일을 덮어쓸 수 없고, 강제로 끄면 저장 직전 값이 사라질 수 있다.
; 사용자가 직접 닫도록 안내하고 설치·제거를 멈춘다.
!macro CheckDiskiNotRunning
  nsExec::ExecToStack `cmd /c tasklist /FI "IMAGENAME eq ${APP_EXE}" /NH | find /I "${APP_EXE}"`
  Pop $0
  Pop $1
  ${If} $0 == 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "Diski가 실행 중입니다. 앱을 완전히 종료한 뒤 다시 시도해 주세요."
    Abort
  ${EndIf}
!macroend

Section "Diski" SecMain
  !insertmacro CheckDiskiNotRunning
  ; Program Files에 설치하므로 바로 가기도 모든 사용자 공통 위치에 만든다.
  SetShellVarContext all
  SetOutPath "$INSTDIR"
  File /r "${APP_DIR}/*"

  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Uninstall.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\${APP_EXE}" 0

  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKLM "${UNINST_KEY}" "Publisher" "Diski"
  WriteRegStr HKLM "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE}"
  WriteRegStr HKLM "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro CheckDiskiNotRunning
  SetShellVarContext all
  RMDir /r "$INSTDIR"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APP_NAME}"
  DeleteRegKey HKLM "${UNINST_KEY}"
  ; 사용자 데이터(%APPDATA%\diski)는 업데이트와 재설치를 위해 지우지 않는다.
SectionEnd
