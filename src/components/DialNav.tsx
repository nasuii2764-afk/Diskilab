import React, { useEffect, useRef, useState } from 'react';

export interface DialTab {
  id: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  beta?: boolean;
}

/** 반원(180°)을 탭 수-1 만큼 나눠 눈금 간격을 정한다. */
const stepDegFor = (count: number) => (count > 1 ? 180 / (count - 1) : 180);
/** 손가락 회전을 이 비율로 바꿔 탭이 바뀌는 속도를 정한다. */
const SENSITIVITY = 1.1;
/** 이보다 적게 돌리면 누른 것으로 보고 전체 메뉴를 연다. */
const TAP_DEG = 6;
/** 표시점이 반원 곡선 안쪽을 따라 움직이는 비율. */
const DOT_INSET = 0.78;
/** 손가락이 너무 중심에 가까우면 각도가 튀므로 기준점을 잡지 않는다. */
const MIN_RADIUS = 6;
const isNativePlatform =
  typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();

function normalizeAngle(delta: number): number {
  let d = delta % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/**
 * 오른쪽 가장자리의 반원(괄호 모양) 다이얼.
 * 다이얼을 돌리면 탭이 차례로 바뀌고, 놓을 때 그 탭으로 이동한다.
 * 한 번 누르면 전체 메뉴가 열린다.
 */
export default function DialNav({
  tabs,
  active,
  accents,
  onSelect,
}: {
  tabs: DialTab[];
  active: string;
  accents: Record<string, string>;
  onSelect: (id: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [dialVisible, setDialVisible] = useState(true);
  const [preview, setPreview] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const drag = useRef<{ lastAngle: number | null; accum: number; index: number } | null>(null);
  const draggingRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const rotationRef = useRef(0);
  const centerRef = useRef({ x: 0, y: 0 });

  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === active));
  const stepDeg = stepDegFor(tabs.length);
  // 1번 눈금이 중앙에 오면 더 내려갈 수 없고, 12번 눈금이 중앙에 오면 더 올라갈 수 없다.
  const minRotation = 90 - (tabs.length - 1) * stepDeg;
  const maxRotation = 90;
  const clampRotation = (value: number) => Math.max(minRotation, Math.min(maxRotation, value));

  const clampIndex = (value: number) => Math.max(0, Math.min(tabs.length - 1, value));

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };
  const scheduleHide = () => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => setDialVisible(false), 2500);
  };
  const revealDial = () => {
    setDialVisible(true);
    scheduleHide();
  };
  const indexFromRotation = (value: number) => clampIndex(Math.round((90 - value) / stepDeg));

  useEffect(() => {
    // 드래그 중에는 회전값을 active에 맞춰 덮어쓰지 않는다.
    if (draggingRef.current) return;
    const rest = clampRotation(90 - activeIndex * stepDeg);
    rotationRef.current = rest;
    setRotation(rest);
    setPreview(activeIndex);
  }, [activeIndex, stepDeg]);
  const activeTab = tabs[activeIndex] ?? tabs[0];
  const previewIndex = Math.max(0, Math.min(tabs.length - 1, preview));

  useEffect(() => {
    setHudVisible(true);
    const id = window.setTimeout(() => setHudVisible(false), 2200);
    return () => window.clearTimeout(id);
  }, [activeIndex, previewIndex]);
  const previewTab = tabs[previewIndex] ?? activeTab;
  const dialAccent = accents[previewTab?.id ?? active] || 'var(--accent)';

  useEffect(() => {
    revealDial();
    return () => clearHideTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheetOpen]);

  const pointFromCenter = (clientX: number, clientY: number) => {
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    return {
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      radius: Math.hypot(dx, dy),
    };
  };

  const previewFromRotation = (value: number) => indexFromRotation(value);

  const vibrate = async () => {
    if (isNativePlatform) {
      // APK(Capacitor WebView)에서는 navigator.vibrate가 동작하지 않을 수 있어 Haptics를 사용한다.
      try {
        const { Haptics } = await import('@capacitor/haptics');
        void Haptics.vibrate({ duration: 6 });
      } catch {
        // Haptics를 쓸 수 없는 환경에서는 무시한다.
      }
      return;
    }
    // 웹·EXE에서는 네이티브 플러그인을 불러오지 않는다.
    try {
      navigator.vibrate?.(6);
    } catch {
      // 진동이 없는 기기에서는 그냥 넘어간다.
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    revealDial();
    const rect = event.currentTarget.getBoundingClientRect();
    centerRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const point = pointFromCenter(event.clientX, event.clientY);
    drag.current = {
      lastAngle: point.radius >= MIN_RADIUS ? point.angle : null,
      accum: 0,
      index: activeIndex,
    };
    draggingRef.current = true;
    setPreview(activeIndex);
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const point = pointFromCenter(event.clientX, event.clientY);
    if (point.radius < MIN_RADIUS) {
      state.lastAngle = null;
      return;
    }
    if (state.lastAngle == null) {
      state.lastAngle = point.angle;
      return;
    }
    const delta = normalizeAngle(point.angle - state.lastAngle) * SENSITIVITY;
    state.lastAngle = point.angle;
    const prevRotation = rotationRef.current;
    const nextRotation = clampRotation(prevRotation + delta);
    const actual = nextRotation - prevRotation;
    state.accum += actual;
    rotationRef.current = nextRotation;
    setRotation(nextRotation);

    const next = previewFromRotation(nextRotation);
    if (preview !== next) {
      vibrate();
      // 드래그 중 가리키는 탭을 즉시 화면에 보여준다.
      const picked = tabs[next];
      if (picked) onSelect(picked.id);
    }
    setPreview(next);
  };

  const finishDrag = (select: boolean) => {
    const state = drag.current;
    drag.current = null;
    draggingRef.current = false;
    setDragging(false);
    if (!state) return;
    if (Math.abs(state.accum) < TAP_DEG) {
      setPreview(activeIndex);
      const rest = clampRotation(90 - activeIndex * stepDeg);
      rotationRef.current = rest;
      setRotation(rest);
      if (select) setSheetOpen(true);
      scheduleHide();
      return;
    }
    if (!select) {
      setPreview(activeIndex);
      const rest = clampRotation(90 - activeIndex * stepDeg);
            rotationRef.current = rest;
      setRotation(rest);
      scheduleHide();
      return;

    }
    const picked = tabs[previewIndex];
    if (picked) {
      onSelect(picked.id);
    }
    const rest = clampRotation(90 - previewIndex * stepDeg);
    rotationRef.current = rest;
    setRotation(rest);
    scheduleHide();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSheetOpen(true);
      return;
    }
    let step = 0;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step = 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step = -1;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = clampIndex(activeIndex + step);
    const next = tabs[nextIndex];
    if (!next) return;
    const rest = clampRotation(90 - nextIndex * stepDeg);
    rotationRef.current = rest;
    setRotation(rest);
    vibrate();
    onSelect(next.id);
  };

  const dotRad = ((180 + rotation) * Math.PI) / 180;
  const dotX = 100 * (1 + DOT_INSET * Math.cos(dotRad));
  const dotY = 50 * (1 + DOT_INSET * Math.sin(dotRad));

  const ticks = tabs.map((tab, index) => {
    const tickRotation = 90 - index * stepDeg + rotation;
    const tickRad = ((180 + tickRotation) * Math.PI) / 180;
    const distance = Math.min(90, Math.abs(tickRotation));
    const length = 8 + 12 * (1 - distance / 90);
    return {
      index,
      left: 100 * (1 + DOT_INSET * Math.cos(tickRad)),
      top: 50 * (1 + DOT_INSET * Math.sin(tickRad)),
      length,
      tab,
    };
  });

  return (
    <>
      <div
        className={`dial-wrap ${dragging ? 'dragging' : ''} ${dialVisible ? '' : 'hidden'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => finishDrag(true)}
        onPointerCancel={() => finishDrag(false)}
      >
      <div
        className={`dial-rail ${dragging ? 'dragging' : ''}`}
        role="slider"
        tabIndex={0}
        aria-label="반원 다이얼. 시계 방향이나 반시계 방향으로 돌려 탭을 바꿉니다. 한 번 누르면 전체 메뉴가 열립니다."
        aria-valuemin={1}
        aria-valuemax={tabs.length}
        aria-valuenow={activeIndex + 1}
        aria-valuetext={activeTab?.label}
        style={{ ['--dial-accent' as string]: accents[active] || 'var(--accent)', pointerEvents: 'none' }}
        onKeyDown={onKeyDown}
      >
        <span
          className="dial-knob"
          style={{
            ['--dial-accent' as string]: dialAccent,
          }}
          aria-hidden="true"
        >
          <span className="dial-knob-rotor" />
          <span className="dial-knob-ico">{previewTab ? <previewTab.Icon /> : null}</span>
        </span>
      </div>

      <div
        className="dial-ticks"
        aria-hidden="true"
        style={{ pointerEvents: 'none' }}
      >
        {ticks.map((tick) => (
          <span
            key={`tick-${tick.index}`}
            className={`dial-tick ${tick.index === previewIndex ? 'active' : ''}`}
            style={{
              ['--dot-x' as string]: `${tick.left.toFixed(2)}%`,
              ['--dot-y' as string]: `${tick.top.toFixed(2)}%`,
              ['--nav-accent' as string]: accents[tick.tab?.id ?? active],
              width: `${tick.length.toFixed(1)}px`,
              height: tick.index === previewIndex ? '4px' : '3px',
              marginLeft: `${(-tick.length / 2).toFixed(1)}px`,
              marginTop: tick.index === previewIndex ? '-2px' : '-1.5px',
            }}
          />
        ))}
      </div>

      {hudVisible ? (
        <div className="dial-hud show" aria-hidden={false}>
          <div className="dial-bubble">
            <span className="dial-bubble-ico" aria-hidden="true" style={{ ['--nav-accent' as string]: accents[previewTab?.id ?? active] }}>
              {previewTab ? <previewTab.Icon /> : null}
            </span>
            <span className="dial-bubble-text">
              <b>{previewTab?.label}</b>
              <small>
                {tabs.length ? `${previewIndex + 1} / ${tabs.length}` : ''}
              </small>
            </span>
          </div>
        </div>
      ) : null}
      </div>

      {sheetOpen ? (
        <div className="more-backdrop" role="presentation" onClick={() => setSheetOpen(false)}>
          <div
            className="more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="전체 메뉴"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="more-handle" aria-hidden="true" />
            <div className="more-head">
              <b>전체 메뉴</b>
              <button type="button" className="more-close" onClick={() => setSheetOpen(false)} aria-label="닫기">
                ×
              </button>
            </div>
            <div className="more-grid dial-sheet-grid">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`more-item ${active === item.id ? 'active' : ''}`}
                  style={{ ['--nav-accent' as string]: accents[item.id] }}
                  onClick={() => {
                    setSheetOpen(false);
                    vibrate();
                    onSelect(item.id);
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
  );
}
