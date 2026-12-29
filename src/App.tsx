import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import HomeTab from './screens/HomeTab';
const PresetTab = lazy(() => import('./screens/PresetTab'));
const FillDraftModal = lazy(() => import('./components/FillDraftModal'));
const MyPartyTab = lazy(() => import('./screens/MyPartyTab'));
const PartySynergyTab = lazy(() => import('./screens/PartySynergyTab'));
import { type CompareViewState } from './screens/PerformanceCompareTab';
const MyDisksTab = lazy(() => import('./screens/MyDisksTab'));
const DiskEnhanceTab = lazy(() => import('./screens/DiskEnhanceTab'));
const PerformanceCompareTab = lazy(() => import('./screens/PerformanceCompareTab'));
const SimulationTab = lazy(() => import('./screens/SimulationTab'));
const SettingsTab = lazy(() => import('./screens/SettingsTab'));
const HistoryTab = lazy(() => import('./screens/HistoryTab'));
const HelpTab = lazy(() => import('./screens/HelpTab'));
const InfoTab = lazy(() => import('./screens/InfoTab'));
const DamageCalcTab = lazy(() => import('./screens/DamageCalcTab'));
const ScoreCalcTab = lazy(() => import('./screens/ScoreCalcTab'));
const PartyDiskTab = lazy(() => import('./screens/PartyDiskTab'));
import { Button } from './components/ui';
import DialNav from './components/DialNav';
import { detectPlatform, loadMenuMode, saveMenuMode, type MenuMode, type Platform } from './lib/menuMode';
import { loadAccount, saveAccount, saveSettings, type Account } from './lib/account';
import type { PresetBuild } from './lib/types';
import {
  HomeIcon,
  PresetIcon,
  MyDiskIcon,
  EnhanceIcon,
  CompareIcon,
  PartyIcon,
  SynergyIcon,
  SettingsIcon,
  DiceIcon,
  HistoryIcon,
  HelpIcon,
  InfoIcon,
  CalcIcon,
} from './components/TabIcons';

type TabId = 'home' | 'preset' | 'party' | 'partydisk' | 'synergy' | 'disks' | 'enhance' | 'sim' | 'compare' | 'calc' | 'score' | 'history' | 'info' | 'help' | 'settings';

/** 탭 강조색은 테마의 대표 색 하나로 통일해 화면이 차분하고 일관되게 보이게 한다. */
const TAB_ACCENT: Record<TabId, string> = {
  home: 'var(--accent)',
  preset: 'var(--accent)',
  party: 'var(--accent)',
  partydisk: 'var(--accent)',
  synergy: 'var(--accent)',
  disks: 'var(--accent)',
  enhance: 'var(--accent)',
  sim: 'var(--accent)',
  compare: 'var(--accent)',
  calc: 'var(--accent)',
  score: 'var(--accent)',
  history: 'var(--accent)',
  help: 'var(--accent)',
  info: 'var(--accent)',
  settings: 'var(--accent)',
};

const SIMPLE_TABS = new Set<TabId>([
  'home', 'preset', 'party', 'disks', 'calc',
]);

const CUSTOM_TABS_KEY = 'diski.customTopbarTabs.v1';

const TABS: {
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  /** 새 기능 표시. 메뉴에서 연하게 보여 준다. */
  beta?: boolean;
}[] = [
  { id: 'home', label: '홈', Icon: HomeIcon },
  { id: 'preset', label: '프리셋', Icon: PresetIcon },
  { id: 'party', label: '나의 파티', Icon: PartyIcon },
  { id: 'partydisk', label: '디스크 추천', Icon: PartyIcon, beta: true },
  { id: 'disks', label: '마이 디스크', Icon: MyDiskIcon },
  { id: 'calc', label: '피해 계산기', Icon: CalcIcon },
  { id: 'score', label: '점수 계산기', Icon: CalcIcon, beta: true },
  { id: 'compare', label: '피해 비교 및 추천', Icon: CompareIcon },
  { id: 'sim', label: '디스크 시뮬', Icon: DiceIcon, beta: true },
  { id: 'enhance', label: '강화 확률', Icon: EnhanceIcon },
  { id: 'synergy', label: '파티 시너지', Icon: SynergyIcon, beta: true },
  { id: 'history', label: '기록/통계', Icon: HistoryIcon },
  { id: 'info', label: '정보', Icon: InfoIcon },
  { id: 'help', label: '도움말', Icon: HelpIcon },
  { id: 'settings', label: '설정', Icon: SettingsIcon },
];

/** 탭 위에 붙는 페이지 제목과 한 줄 설명. 기능과 관계없는 안내 문구다. */
const PAGE_META: Partial<Record<TabId, { title: string; subtitle: string }>> = {
  preset: { title: '프리셋', subtitle: '캐릭터별 디스크 6칸 세팅을 만들고 저장합니다.' },
  disks: { title: '마이 디스크', subtitle: '보유한 디스크를 등록하고 정리합니다. 이 기기에만 저장됩니다.' },
  enhance: { title: '강화 확률', subtitle: '디스크 강화 성공 확률과 기대 명중을 계산합니다.' },
  party: { title: '나의 파티', subtitle: '프리셋 3개를 한 파티로 묶어 관리합니다.' },
  partydisk: { title: '디스크 추천', subtitle: '단일 캐릭터 또는 파티(3명)의 최적 디스크 조합을 찾습니다.' },
  synergy: { title: '파티 시너지', subtitle: '파티 조합의 시너지와 피해 기여를 비교합니다.' },
  compare: { title: '피해 비교 및 추천', subtitle: '디스크 교체·프리셋 비교로 피해 차이를 확인하고 최적 조합을 찾습니다.' },
  calc: { title: '피해 계산기', subtitle: '강공·명파·단조·이상 계산기와 이상계수 도우미로 실제 표기 데미지를 계산합니다.' },
  score: { title: '점수 계산기', subtitle: '노말/절망 강습전 피해 점수를 총점으로 변환합니다.' },
  history: { title: '기록/통계', subtitle: '저장된 디스크와 프리셋을 한눈에 봅니다.' },
  info: { title: '정보', subtitle: 'ZZZ 3.4~3.5 기준 참고 데이터입니다. 게임 패치로 수치가 바뀌면 달라질 수 있습니다.' },
  help: { title: '도움말', subtitle: 'Diski 사용법과 자주 묻는 내용입니다.' },
};

const AUTOSAVE_KEY = 'diski.autosave';
const LAST_VIEW_KEY = 'diski.lastView.v1';
const SESSION_KEY = 'diski.session.active';

interface LastView {
  tab: TabId;
  compare?: CompareViewState;
}

function loadAutoSave(): boolean {
  try {
    return localStorage.getItem(AUTOSAVE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function isTabId(value: unknown): value is TabId {
  return typeof value === 'string' && TABS.some((tab) => tab.id === value);
}

function loadLastView(): LastView | null {
  try {
    const raw = localStorage.getItem(LAST_VIEW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastView>;
    if (!isTabId(parsed.tab)) return null;
    const compare = parsed.compare;
    const safeCompare =
      compare &&
      typeof compare.presetId === 'string' &&
      typeof compare.replacementId === 'string' &&
      Number.isFinite(compare.slot) &&
      compare.slot >= 1 &&
      compare.slot <= 6 &&
      Number.isFinite(compare.enemyDef)
        ? {
            presetId: compare.presetId,
            slot: compare.slot,
            replacementId: compare.replacementId,
            enemyDef: compare.enemyDef,
          }
        : undefined;
    return { tab: parsed.tab, compare: safeCompare };
  } catch {
    return null;
  }
}

export default function App() {
  const [account, setAccount] = useState<Account>(loadAccount);
  const [tab, setTab] = useState<TabId>('home');
  const [moreOpen, setMoreOpen] = useState(false);
  const [platform] = useState<Platform>(() => detectPlatform());
  const [menuMode, setMenuMode] = useState<MenuMode>(() => loadMenuMode(detectPlatform()));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [hoverPinned, setHoverPinned] = useState(false);
  const customTopbarTabs: TabId[] =
    account.settings.customTopbarTabs && account.settings.customTopbarTabs.length > 0
      ? account.settings.customTopbarTabs.filter(isTabId)
      : TABS.map((tabItem) => tabItem.id);
  const [topbarAddOpen, setTopbarAddOpen] = useState(false);
  const [topbarAddPos, setTopbarAddPos] = useState<{ top: number; right: number } | null>(null);
  const [simpleShake, setSimpleShake] = useState(false);
  const hoverTimer = useRef<number | null>(null);
  const moreSheetRef = useRef<HTMLDivElement | null>(null);
  const moreTouchStartY = useRef<number | null>(null);
  const [autoSave, setAutoSave] = useState<boolean>(loadAutoSave);
  const [accountSaveFailed, setAccountSaveFailed] = useState(false);
  const [manualSaveNotice, setManualSaveNotice] = useState('');
  const [settingsSaveFailed, setSettingsSaveFailed] = useState(false);
  const [compareDiskId, setCompareDiskId] = useState<string | null>(null);
  const [fillOpen, setFillOpen] = useState(false);
  const [diskSearchStatus, setDiskSearchStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const fillFallbackRef = useRef<(() => void) | null>(null);
  const [compareState, setCompareState] = useState<CompareViewState | null>(null);
  const [calcLaunch, setCalcLaunch] = useState<{ sourceId: string; nonce: number } | null>(null);
  const [restorePrompt, setRestorePrompt] = useState<LastView | null>(null);
  const [restoreChecked, setRestoreChecked] = useState(false);
  const mountedRef = useRef(false);
  const lastTabRef = useRef<TabId>(tab);
  const tabDirRef = useRef(1);
  if (lastTabRef.current !== tab) {
    tabDirRef.current =
      TABS.findIndex((item) => item.id === tab) >= TABS.findIndex((item) => item.id === lastTabRef.current) ? 1 : -1;
    lastTabRef.current = tab;
  }
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (autoSave) {
      const ok = saveAccount(account);
      setAccountSaveFailed((prev) => (prev === !ok ? prev : !ok));
    }
  }, [account, autoSave]);

  // 설정은 자동 저장이 꺼져 있어도 즉시 보관한다 (프리셋·초안은 건드리지 않는다).
  useEffect(() => {
    const ok = saveSettings(account.settings);
    setSettingsSaveFailed((prev) => (prev === !ok ? prev : !ok));
  }, [account.settings]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = account.settings.theme;
    root.dataset.motion = account.settings.reducedMotion ? 'reduced' : 'normal';
    root.dataset.chart = account.settings.chartAnimate ? 'on' : 'off';
    const scale = account.settings.fontSize === 'small' ? 0.9 : account.settings.fontSize === 'large' ? 1.1 : 1;
    root.style.fontSize = `${scale * 100}%`;
  }, [account.settings]);

  // 간단 모드에서도 설정 화면은 열 수 있어야 한다.
  useEffect(() => {
    if (account.settings.simpleMode && !SIMPLE_TABS.has(tab) && tab !== 'settings') setTab('home');
  }, [account.settings.simpleMode, tab]);

  // 이전 버전에서 브라우저에 따로 저장한 탭 구성을 계정으로 한 번 옮긴다.
  useEffect(() => {
    if (account.settings.customTopbarTabs !== undefined) return;
    try {
      const raw = localStorage.getItem(CUSTOM_TABS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every((value) => isTabId(value))) {
        patch({ settings: { ...account.settings, customTopbarTabs: parsed } });
      }
    } catch {
      // 옮기기에 실패해도 기본 탭을 그대로 씁니다.
    }
  }, [account.settings.customTopbarTabs]);

  useEffect(() => {
    if (!topbarAddOpen) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      // 메뉴는 body로 포털 렌더하므로 메뉴 자신도 '안쪽'으로 본다.
      if (!target?.closest('.topnav-add-wrap, .topnav-add-menu')) setTopbarAddOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTopbarAddOpen(false);
    };
    const close = () => setTopbarAddOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [topbarAddOpen]);

  // 새로고침은 sessionStorage 표시로 구분한다. 새로고침에서는 이전 화면을 복원하지 않는다.
  useEffect(() => {
    let isRefresh = false;
    try {
      isRefresh = sessionStorage.getItem(SESSION_KEY) === '1';
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // 저장이 막힌 브라우저에서는 새 세션으로 취급한다.
    }
    const saved = loadLastView();
    if (!isRefresh && saved && saved.tab !== 'home') setRestorePrompt(saved);
    setRestoreChecked(true);
  }, []);

  // 복원 질문이 떠 있는 동안에는 현재 홈 화면으로 저장값을 덮어쓰지 않는다.
  useEffect(() => {
    if (!restoreChecked || restorePrompt) return;
    const view: LastView = { tab, ...(compareState ? { compare: compareState } : {}) };
    try {
      localStorage.setItem(LAST_VIEW_KEY, JSON.stringify(view));
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 동작한다.
    }
  }, [tab, compareState, restoreChecked, restorePrompt]);

  useEffect(() => {
    if (tab !== 'compare') setCompareDiskId(null);
  }, [tab]);

  // 더보기 시트가 열리면 배경 스크롤을 막고 첫 항목에 포커스를 준다.
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = window.setTimeout(() => {
      const sheet = moreSheetRef.current;
      if (!sheet) return;
      const first = sheet.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      first?.focus();
    }, 30);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prev;
    };
  }, [moreOpen]);

  // 드로어가 열리면 배경 스크롤을 막고 Esc로 닫는다.
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  // 호버 메뉴를 눌러서 고정한 상태에서는 바깥을 누르거나 Esc를 누르면 닫는다.
  useEffect(() => {
    if (!hoverPinned) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.hovernav')) {
        setHoverPinned(false);
        setHoverOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHoverPinned(false);
        setHoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [hoverPinned]);

  useEffect(() => () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
  }, []);

  // 숫자 키로 탭을 바꾼다. 입력 중에는 동작하지 않는다.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      const index = Number(event.key);
      if (!Number.isInteger(index) || index < 1 || index > 9) return;
      const visible = account.settings.simpleMode ? TABS.filter((item) => SIMPLE_TABS.has(item.id)) : TABS;
      const next = visible[index - 1];
      if (!next) return;
      event.preventDefault();
      setTab(next.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [account.settings.simpleMode]);

  const setAutoSaveValue = (next: boolean) => {
    setAutoSave(next);
    try {
      localStorage.setItem(AUTOSAVE_KEY, next ? 'on' : 'off');
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 바뀝니다.
    }
  };

  const toggleAutoSave = () => setAutoSaveValue(!autoSave);

  useEffect(() => {
    if (autoSave) setManualSaveNotice('');
  }, [autoSave]);

  const selectTab = (next: TabId) => {
    setTab(next);
    setDrawerOpen(false);
    setHoverPinned(false);
    setHoverOpen(false);
  };

  const changeMenuMode = (next: MenuMode) => {
    setMenuMode(next);
    saveMenuMode(platform, next);
    setDrawerOpen(false);
    setHoverPinned(false);
    setHoverOpen(false);
  };

  const openHover = () => {
    if (hoverTimer.current) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    setHoverOpen(true);
  };

  const closeHoverSoon = (delay = 160) => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null;
      if (!hoverPinned) setHoverOpen(false);
    }, delay);
  };

  const replaceAccount = (next: Account) => {
    setAccount(next);
    saveAccount(next);
  };

  const reloadAccount = () => {
    setAccount(loadAccount());
  };

  const restoreLastView = () => {
    if (!restorePrompt) return;
    setTab(restorePrompt.tab);
    if (restorePrompt.compare) setCompareState(restorePrompt.compare);
    setRestorePrompt(null);
  };

  const startFromHome = () => {
    setTab('home');
    setRestorePrompt(null);
  };

  const openCompareForDraft = () => {
    setCompareState((current) => ({
      presetId: '__draft__',
      slot: current?.slot ?? 4,
      replacementId: '',
      enemyDef: current?.enemyDef ?? 952.8,
    }));
    setTab('compare');
  };

  const patch = (next: Partial<Account>) => setAccount((cur) => ({ ...cur, ...next }));
  const updateCustomTopbarTabs = (next: TabId[] | ((prev: TabId[]) => TabId[])) => {
    const resolved = typeof next === 'function' ? next(customTopbarTabs) : next;
    patch({ settings: { ...account.settings, customTopbarTabs: resolved } });
  };
  const applyCompareBuild = (presetId: string, nextBuild: PresetBuild) => {
    setAccount((cur) => {
      if (presetId === '__draft__') return { ...cur, draft: nextBuild };
      return {
        ...cur,
        presets: cur.presets.map((preset) =>
          preset.id === presetId
            ? { ...preset, build: nextBuild, updatedAt: Date.now() }
            : preset,
        ),
      };
    });
  };
  const openInCalculator = (presetId: string) => {
    setCalcLaunch({
      sourceId: presetId === '__draft__' ? '__draft__' : `preset:${presetId}`,
      nonce: Date.now(),
    });
    setTab('calc');
  };
  const restoreLabel = restorePrompt
    ? TABS.find((item) => item.id === restorePrompt.tab)?.label ?? '이전 화면'
    : '';

  const storageError = accountSaveFailed || settingsSaveFailed;
  const pageMeta = PAGE_META[tab];
  const tabIsBeta = TABS.find((item) => item.id === tab)?.beta === true;
  const visibleTabs = useMemo(
    () => (account.settings.simpleMode ? TABS.filter((item) => SIMPLE_TABS.has(item.id)) : TABS),
    [account.settings.simpleMode],
  );
  const topbarVisibleTabs = useMemo(
    () => customTopbarTabs
      .map((id) => visibleTabs.find((tabItem) => tabItem.id === id))
      .filter((item): item is (typeof TABS)[number] => Boolean(item)),
    [customTopbarTabs, visibleTabs],
  );
  const topbarShownTabs = useMemo(
    () => (topbarVisibleTabs.length > 0 ? topbarVisibleTabs : visibleTabs),
    [topbarVisibleTabs, visibleTabs],
  );
  const topbarAvailableTabs = useMemo(
    () => visibleTabs.filter((item) => !topbarShownTabs.some((shown) => shown.id === item.id)),
    [visibleTabs, topbarShownTabs],
  );
  const primaryTabs = visibleTabs.slice(0, 5);
  const showTopnav = false;
  const showHovernav = menuMode === 'hover';
  const showBottom = menuMode === 'bottom' || menuMode === 'hover';
  const showDial = menuMode === 'dial';
  const showSideNav = menuMode === 'sidebar' || menuMode === 'drawer';

  const renderNavItems = (cls: string) =>
    visibleTabs.map((item) => (
      <button
        key={item.id}
        type="button"
        role="tab"
        className={`${cls} ${tab === item.id ? 'active' : ''}`}
        style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id] }}
        aria-current={tab === item.id ? 'page' : undefined}
        aria-selected={tab === item.id}
        tabIndex={tab === item.id ? 0 : -1}
        onClick={() => selectTab(item.id)}
        onKeyDown={(event) => {
          const idx = visibleTabs.findIndex((t) => t.id === item.id);
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            const next = visibleTabs[(idx + 1) % visibleTabs.length];
            selectTab(next.id);
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            const prev = visibleTabs[(idx - 1 + visibleTabs.length) % visibleTabs.length];
            selectTab(prev.id);
          }
        }}
      >
        <span className="nav-ico" aria-hidden="true">
          <item.Icon />
        </span>
        <span>{item.label}</span>
        {item.beta ? <span className="beta-tag">베타</span> : null}
      </button>
    ));

  return (
    <div className={`app menu-${menuMode} platform-${platform}`}>
      <a className="skip-link" href="#main-content">본문으로 건너뛰기</a>
      <header className="topbar">
        {showSideNav ? (
          <button
            type="button"
            className="menu-btn icon-btn"
            aria-label="메뉴 열기"
            aria-expanded={drawerOpen}
            aria-controls="app-menu"
            onClick={() => setDrawerOpen(true)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        ) : null}
        <a
          className="brand"
          href="#/"
          aria-label="Diski 홈으로"
          onClick={(event) => {
            event.preventDefault();
            setTab('home');
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <img src="./brand-mark.png" alt="" width={30} height={30} style={{ display: 'block' }} />
          </span>
          <span className="brand-text">
            <b>Diski</b>
          </span>
        </a>
        {showTopnav ? (
          <nav className="topnav custom-topbar" aria-label="주 메뉴" role="tablist">
            {topbarShownTabs.map((item) => (
              <div key={item.id} className={`topnav-tab ${tab === item.id ? 'active' : ''}`} style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id], display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                <button
                  type="button"
                  className="topnav-item"
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => selectTab(item.id)}
                >
                  <span className="nav-ico" aria-hidden="true">
                    <item.Icon />
                  </span>
                  <span>{item.label}</span>
                  {item.beta ? <span className="beta-tag">베타</span> : null}
                </button>
                <button
                  type="button"
                  className="topnav-close"
                  aria-label={`${item.label} 탭 닫기`}
                  style={{ marginLeft: 4, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-dim)', fontSize: 18, lineHeight: 1, padding: '2px 6px', borderRadius: 6, minWidth: 24, minHeight: 24 }}
                  onClick={(event) => {
                    event.stopPropagation();
                    const remaining = topbarShownTabs.filter((shown) => shown.id !== item.id);
                    updateCustomTopbarTabs((prev) => prev.filter((id) => id !== item.id));
                    if (tab === item.id) setTab(remaining[0]?.id ?? 'home');
                  }}
                >
                  ×
                </button>
              </div>
            ))}
            <div className="topnav-add-wrap" style={{ position: 'relative' }}>
              <button
                type="button"
                className="topnav-add"
                aria-label="탭 추가"
                aria-expanded={topbarAddOpen}
                style={{ border: '1px dashed var(--border)', background: 'transparent', cursor: 'pointer', color: 'var(--text-dim)', borderRadius: 8, padding: '4px 8px', fontSize: 16, lineHeight: 1 }}
                onClick={(event) => {
                  if (topbarAddOpen) {
                    setTopbarAddOpen(false);
                    return;
                  }
                  // 위쪽 탭 바는 가로 스크롤 영역이라 메뉴가 잘리지 않도록 body에 fixed로 띄운다.
                  const rect = event.currentTarget.getBoundingClientRect();
                  setTopbarAddPos({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
                  setTopbarAddOpen(true);
                }}
              >
                +
              </button>
              {topbarAddOpen && topbarAddPos && topbarAvailableTabs.length > 0
                ? createPortal(
                    <div className="topnav-add-menu" role="menu" aria-label="탭 추가" style={{ position: 'fixed', top: topbarAddPos.top, right: topbarAddPos.right, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 6, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 200, minWidth: 160 }}>
                      {topbarAvailableTabs.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          className="topnav-add-item"
                          onClick={() => {
                            updateCustomTopbarTabs((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
                            setTopbarAddOpen(false);
                          }}
                        >
                          <span className="nav-ico" aria-hidden="true">
                            <item.Icon />
                          </span>
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>,
                    document.body,
                  )
                : null}
            </div>
          </nav>
        ) : null}
        {showHovernav ? (
          <nav
            className={`hovernav ${hoverOpen ? 'open' : ''}`}
            aria-label="주 메뉴" role="tablist"
            onMouseEnter={openHover}
            onMouseLeave={() => {
              if (!hoverPinned) closeHoverSoon();
            }}
            onFocus={openHover}
            onBlur={(event) => {
              const next = event.relatedTarget as Node | null;
              if (!event.currentTarget.contains(next) && !hoverPinned) closeHoverSoon(220);
            }}
          >
            <div className="hovernav-row">
              {primaryTabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`hovernav-item ${tab === item.id ? 'active' : ''}`}
                  style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id] }}
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => selectTab(item.id)}
                >
                  <span className="nav-ico" aria-hidden="true">
                    <item.Icon />
                  </span>
                  <span>{item.label}</span>
                  {item.beta ? <span className="beta-tag">베타</span> : null}
                </button>
              ))}
              <button
                type="button"
                className="hovernav-more"
                aria-expanded={hoverOpen}
                aria-haspopup="true"
                onClick={() => {
                  if (hoverPinned && hoverOpen) {
                    setHoverPinned(false);
                    setHoverOpen(false);
                  } else {
                    setHoverPinned(true);
                    openHover();
                  }
                }}
              >
                <span>전체 메뉴</span>
                <span className="hovernav-caret" aria-hidden="true">
                  ▾
                </span>
              </button>
            </div>
            <div className="menudrop" role="menu" aria-label="전체 메뉴">
              <div className="menudrop-grid">
                {visibleTabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    className={`menudrop-item ${tab === item.id ? 'active' : ''}`}
                    style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id] }}
                    onClick={() => selectTab(item.id)}
                  >
                    <span className="menudrop-ico" aria-hidden="true">
                      <item.Icon />
                    </span>
                    <span className="menudrop-label">{item.label}</span>
                    {item.beta ? <span className="beta-tag">베타</span> : null}
                  </button>
                ))}
              </div>
            </div>
          </nav>
        ) : null}
        <div className="topbar-right">
          <button
            type="button"
            className={`autosave-toggle ${autoSave ? 'on' : ''}`}
            role="switch"
            aria-checked={autoSave}
            aria-label="자동 저장 켜기/끄기"
            title={autoSave ? '자동 저장 켜짐 — 누르면 끕니다' : '자동 저장 꺼짐 — 누르면 켭니다'}
            onClick={toggleAutoSave}
          >
            <span className="autosave-label">자동 저장</span>
            <span className="autosave-state">{autoSave ? '켜짐' : '꺼짐'}</span>
            <span className={`switch ${autoSave ? 'on' : ''}`} aria-hidden="true">
              <span className="knob" />
            </span>
          </button>
        </div>
      </header>

      {storageError ? (
        <div className="save-off-bar save-error-bar" role="alert">
          기기에 저장하지 못했습니다. 저장 공간이 부족하거나 저장소가 막혀 있습니다. 설정에서 백업을 내보낸 뒤 공간을 확보하세요.
        </div>
      ) : null}
      {!autoSave ? (
        <div className="save-off-bar" role="status">
          자동 저장이 꺼져 있습니다. 켜거나 아래 저장 버튼을 누르기 전까지 바꾼 프리셋·마이 디스크·파티는 기기에 저장되지 않습니다.
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ marginLeft: 8 }}
            onClick={() => {
              const ok = saveAccount(account);
              setAccountSaveFailed(!ok);
              setManualSaveNotice(ok ? '지금 기기에 저장했습니다.' : '기기에 저장하지 못했습니다.');
            }}
          >
            지금 저장
          </button>
          {manualSaveNotice ? <span style={{ marginLeft: 8 }}>{manualSaveNotice}</span> : null}
        </div>
      ) : null}

      <div className="layout">
        {showSideNav ? (
          <>
            <nav
              id="app-menu"
              className={`sidebar ${menuMode === 'drawer' ? 'drawer' : ''} ${drawerOpen ? 'open' : ''}`}
              aria-label="주 메뉴" role="tablist"
            >
              <div className="nav-head">
                <b>Diski</b>
                <button
                  type="button"
                  className="drawer-close icon-btn"
                  aria-label="메뉴 닫기"
                  onClick={() => setDrawerOpen(false)}
                >
                  ×
                </button>
              </div>
              {renderNavItems('nav-item')}
              {account.settings.simpleMode ? (
                <button
                  type="button"
                  className="nav-item"
                  aria-label="설정 열기"
                  onClick={() => {
                    setSimpleShake(true);
                    setTab('settings');
                    setDrawerOpen(false);
                  }}
                >
                  <span className="nav-ico" aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>
                    +
                  </span>
                </button>
              ) : null}
            </nav>
            {drawerOpen ? <div className="nav-backdrop" role="presentation" onClick={() => setDrawerOpen(false)} /> : null}
          </>
        ) : null}
        <main
          id="main-content"
          role="main"
          className={`main solo-main tab-${tab}`}
          style={{ ['--page-accent' as string]: TAB_ACCENT[tab] }}
        >
        <Suspense fallback={null}>
        <div key={tab} className={`tab-view dir-${tabDirRef.current > 0 ? 'next' : 'prev'}`}>
        {pageMeta ? (
          <div className="page-head">
            <div>
              <h1>
                {pageMeta.title}
                {tabIsBeta ? <span className="beta-tag">베타</span> : null}
              </h1>
              <p>{pageMeta.subtitle}</p>
            </div>
          </div>
        ) : null}
        {tab === 'home' ? (
          <HomeTab
            account={account}
            onNavigate={(next) => setTab(next as TabId)}
          />
        ) : null}
        {tab === 'preset' ? (
          <PresetTab
            account={account}
            onChange={patch}
            fillOpen={fillOpen}
            setFillOpen={setFillOpen}
            diskSearchStatus={diskSearchStatus}
            setDiskSearchStatus={setDiskSearchStatus}
            fillFallbackRef={fillFallbackRef}
            onNavigate={(next, options) => {
              if (next === 'compare') {
                if (options?.mode === 'preset') {
                  setCompareState((current) => ({
                    presetId: options.presetId ?? '__draft__',
                    slot: current?.slot ?? 4,
                    replacementId: '',
                    enemyDef: current?.enemyDef ?? 952.8,
                    mode: 'preset',
                    presetIdB: options.presetIdB ?? '__draft__',
                  }));
                  setTab('compare');
                } else if (options?.draft) {
                  openCompareForDraft();
                } else {
                  setTab(next);
                }
              } else {
                setTab(next);
              }
            }}
          />
        ) : null}
        {tab === 'party' ? (
          <MyPartyTab account={account} onChange={patch} onNavigate={(next) => setTab(next as TabId)} />
        ) : null}
        {tab === 'synergy' ? <PartySynergyTab account={account} onChange={patch} /> : null}
        {tab === 'partydisk' ? <PartyDiskTab account={account} onChange={patch} /> : null}
        {tab === 'disks' ? (
          <MyDisksTab
            account={account}
            onChange={patch}
            onNavigate={(nextTab, diskId) => {
              setCompareDiskId(diskId ?? null);
              setTab(nextTab);
            }}
          />
        ) : null}
        {tab === 'enhance' ? <DiskEnhanceTab account={account} onChange={patch} /> : null}
        {tab === 'sim' ? (
          <SimulationTab
            initialValid={
              account.presets.find((p) => p.id === account.activePresetId)?.valid ??
              account.presets[0]?.valid
            }
          />
        ) : null}
        {tab === 'compare' ? (
          <PerformanceCompareTab
            account={account}
            initialDiskId={compareDiskId}
            initialState={compareState}
            onStateChange={setCompareState}
            onApplyBuild={applyCompareBuild}
            onOpenInCalculator={openInCalculator}
          />
        ) : null}
        {tab === 'calc' ? (
          <DamageCalcTab
            key={calcLaunch?.nonce ?? 'calc'}
            account={account}
            onChange={patch}
            initialSourceId={calcLaunch?.sourceId}
          />
        ) : null}
        {tab === 'score' ? <ScoreCalcTab /> : null}
        {tab === 'history' ? <HistoryTab account={account} /> : null}
        {tab === 'info' ? <InfoTab /> : null}
        {tab === 'help' ? <HelpTab account={account} onNavigate={(next) => setTab(next as TabId)} /> : null}
        {tab === 'settings' ? (
          <SettingsTab
            account={account}
            onChange={patch}
            onReplace={replaceAccount}
            onReload={reloadAccount}
            autoSave={autoSave}
            onAutoSaveChange={setAutoSaveValue}
            platform={platform}
            menuMode={menuMode}
            onMenuModeChange={changeMenuMode}
            simpleShake={simpleShake}
            onSimpleShakeDone={() => setSimpleShake(false)}
          />
        ) : null}
        </div>
        </Suspense>
        <p className="footer-note">
          ZZZ 3.4~3.5 기준 · 게임 표시와 다르면 값을 고치세요.
        </p>
      </main>
      </div>

      {showBottom ? (
        <>
      <nav className="bottom-nav" aria-label="주 메뉴" role="tablist">
        {(() => {
          const primary = visibleTabs.slice(0, 5);
          const hasMore = visibleTabs.length > 5;
          return (
            <>
              {primary.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`bottom-nav-btn ${tab === item.id ? 'active' : ''}`}
                  style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id] }}
                  onClick={() => selectTab(item.id)}
                  aria-current={tab === item.id ? 'page' : undefined}
                >
                  <span className="nav-ico" aria-hidden="true">
                    <item.Icon />
                  </span>
                  <span>{item.label}</span>
                  {item.beta ? <span className="beta-tag">베타</span> : null}
                </button>
              ))}
              {account.settings.simpleMode ? (
                <button
                  type="button"
                  className="bottom-nav-btn"
                  aria-label="설정 열기"
                  onClick={() => {
                    setSimpleShake(true);
                    setTab('settings');
                  }}
                >
                  <span className="nav-ico" aria-hidden="true" style={{ fontSize: 22, lineHeight: 1 }}>
                    +
                  </span>
                </button>
              ) : null}
              {!account.settings.simpleMode && hasMore ? (
                <button
                  type="button"
                  className={`bottom-nav-btn ${moreOpen ? 'active' : ''}`}
                  onClick={() => setMoreOpen(true)}
                  aria-label="더 많은 메뉴"
                >
                  <span className="nav-ico" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
                      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
                      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
                    </svg>
                  </span>
                  <span>더보기</span>
                </button>
              ) : null}
            </>
          );
        })()}
      </nav>

      {moreOpen ? (
        <div className="more-backdrop" role="presentation" onClick={() => setMoreOpen(false)}>
          <div
            ref={moreSheetRef}
            className="more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="더 많은 메뉴"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              moreTouchStartY.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchMove={(e) => {
              // 드래그 중에는 시트를 따라가게 한다.
              const startY = moreTouchStartY.current;
              if (startY == null) return;
              const dy = (e.touches[0]?.clientY ?? startY) - startY;
              if (dy > 0 && moreSheetRef.current) {
                moreSheetRef.current.style.transform = `translateY(${dy}px)`;
              }
            }}
            onTouchEnd={(e) => {
              const startY = moreTouchStartY.current;
              moreTouchStartY.current = null;
              if (startY == null || !moreSheetRef.current) return;
              const endY = e.changedTouches[0]?.clientY ?? startY;
              const dy = endY - startY;
              moreSheetRef.current.style.transform = '';
              if (dy > 90) setMoreOpen(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMoreOpen(false);
                return;
              }
              if (e.key !== 'Tab') return;
              const sheet = moreSheetRef.current;
              if (!sheet) return;
              const focusables = Array.from(
                sheet.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
              ).filter((el) => !el.hasAttribute('disabled'));
              if (focusables.length === 0) return;
              const first = focusables[0];
              const last = focusables[focusables.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }}
          >
            <div className="more-handle" aria-hidden="true" />
            <div className="more-head">
              <b>더보기</b>
              <button type="button" className="more-close" onClick={() => setMoreOpen(false)} aria-label="닫기">
                ×
              </button>
            </div>
            <div className="more-grid">
              {visibleTabs
                .slice(5)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`more-item ${tab === item.id ? 'active' : ''}`}
                    style={{ ['--nav-accent' as string]: TAB_ACCENT[item.id] }}
                    onClick={() => {
                      setTab(item.id);
                      setMoreOpen(false);
                    }}
                  >
                    <span className="more-ico" aria-hidden="true">
                      <item.Icon />
                    </span>
                    <span className="more-label">{item.label}</span>
                    {item.beta ? <span className="beta-tag">베타</span> : null}
                  </button>
                ))}
            </div>
          </div>
        </div>
      ) : null}
        </>
      ) : null}

      {showDial ? (
        <DialNav tabs={visibleTabs} active={tab} accents={TAB_ACCENT} onSelect={(id) => selectTab(id as TabId)} />
      ) : null}

      <Suspense fallback={null}>
        <FillDraftModal
            open={fillOpen}
            onClose={() => setFillOpen(false)}
            build={account.draft}
            myDisks={account.myDisks ?? []}
            onApply={(next) => patch({ draft: next })}
            onViewPreset={() => setTab('preset')}
            onFallbackRecent={fillFallbackRef.current ?? undefined}
            onStatusChange={setDiskSearchStatus}
          />
        </Suspense>

      {restorePrompt ? (
        <div className="restore-backdrop" role="presentation">
          <div className="restore-card" role="dialog" aria-modal="true" aria-label="지난 화면 복원">
            <h2>지난 화면을 이어서 볼까요?</h2>
            <p>
              마지막으로 보던 화면은 <b>{restoreLabel}</b>입니다.
            </p>
            <div className="restore-actions">
              <Button variant="primary" onClick={startFromHome}>
                홈에서 시작
              </Button>
              <Button variant="primary" onClick={restoreLastView}>
                이어서 보기
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
