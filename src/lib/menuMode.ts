export type Platform = 'native' | 'electron' | 'web';

export type MenuMode = 'sidebar' | 'hover' | 'bottom' | 'drawer' | 'dial';

export interface MenuModeOption {
  value: MenuMode;
  label: string;
  hint: string;
}

/** 플랫폼마다 고를 수 있는 메뉴 접근 방식. */
export const MENU_MODE_OPTIONS: Record<Platform, MenuModeOption[]> = {
  native: [
    {
      value: 'bottom',
      label: '하단 탭 + 더보기',
      hint: '아래에 주요 탭 5개를 두고, 나머지 메뉴는 더보기로 엽니다.',
    },
    {
      value: 'dial',
      label: '오른쪽 반원 다이얼',
      hint: '오른쪽의 반원 다이얼을 돌려 탭을 넘깁니다. 한 번 누르면 전체 메뉴가 열립니다.',
    },
    {
      value: 'drawer',
      label: '왼쪽 위 메뉴 버튼',
      hint: '왼쪽 위 메뉴 버튼을 누르면 메뉴가 왼쪽에서 나옵니다.',
    },
  ],
  electron: [
    {
      value: 'sidebar',
      label: '왼쪽 사이드바',
      hint: '창 왼쪽에 메뉴를 세로로 둡니다.',
    },
  ],
  web: [
    {
      value: 'dial',
      label: '오른쪽 반원 다이얼',
      hint: '오른쪽의 반원 다이얼을 돌려 탭을 넘깁니다. 한 번 누르면 전체 메뉴가 열립니다. 휴대폰·태블릿 웹의 기본 방식입니다.',
    },
    {
      value: 'hover',
      label: '마우스 올리면 펼쳐지는 메뉴',
      hint: '위쪽 주요 탭에 마우스를 올리면 전체 메뉴가 아래로 내려옵니다.',
    },
    {
      value: 'sidebar',
      label: '왼쪽 사이드바',
      hint: '왼쪽에 메뉴를 세로로 둡니다. 좁은 화면에서는 왼쪽 위 메뉴 버튼으로 엽니다.',
    },
  ],
};

export const DEFAULT_MENU_MODE: Record<Platform, MenuMode> = {
  native: 'bottom',
  electron: 'sidebar',
  web: 'sidebar',
};

const MENU_MODE_KEY = 'diski.menuAccess.v1';

export function detectPlatform(): Platform {
  const value = document.documentElement.dataset.platform;
  return value === 'native' || value === 'electron' ? value : 'web';
}

/** PC가 아닌 기기(휴대폰·태블릿)에서 웹을 여는지 본다. */
export function isNonPcBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini|IEMobile/i.test(ua)) return true;
  // iPadOS는 PC용 UA를 쓰면서 터치 점수를 함께 보낸다.
  if (/Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1) return true;
  if ((navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile) return true;
  try {
    if (typeof window.matchMedia === 'function') {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const fine = window.matchMedia('(any-pointer: fine)').matches;
      if (coarse && !fine) return true;
    }
  } catch {
    // 기기 정보를 물을 수 없으면 PC로 본다.
  }
  return false;
}

/** 화면 공유를 쓸 수 있는지 본다. APK는 화면 공유를 지원하지 않는다. */
export function supportsScreenShare(platform: Platform = detectPlatform()): boolean {
  if (platform === 'native') return false;
  if (platform === 'electron') return true;
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'
  );
}

/** 저장값이 없을 때 쓰는 기본 메뉴 방식. PC가 아닌 웹은 다이얼이다. */
export function defaultMenuMode(platform: Platform): MenuMode {
  if (platform === 'web' && isNonPcBrowser()) return 'dial';
  return DEFAULT_MENU_MODE[platform];
}

export function loadMenuMode(platform: Platform): MenuMode {
  try {
    const raw = localStorage.getItem(MENU_MODE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<Platform, string>>;
      const value = parsed?.[platform];
      if (typeof value === 'string' && MENU_MODE_OPTIONS[platform].some((option) => option.value === value)) {
        return value as MenuMode;
      }
    }
  } catch {
    // 저장이 막힌 브라우저에서는 기본값을 씁니다.
  }
  return defaultMenuMode(platform);
}

export function saveMenuMode(platform: Platform, mode: MenuMode): void {
  try {
    let store: Partial<Record<Platform, string>> = {};
    try {
      const raw = localStorage.getItem(MENU_MODE_KEY);
      store = raw ? (JSON.parse(raw) as Partial<Record<Platform, string>>) : {};
    } catch {
      store = {};
    }
    store[platform] = mode;
    localStorage.setItem(MENU_MODE_KEY, JSON.stringify(store));
  } catch {
    // 저장이 막힌 브라우저에서는 이번 화면에서만 동작합니다.
  }
}
