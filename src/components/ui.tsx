import React, { useEffect, useId, useRef, useState } from 'react';
import type { Badge, ValidationIssueLike } from './ui-types';

export function Card({
  title,
  subtitle,
  right,
  children,
  className = '',
  collapsible,
  defaultOpen = true,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** 제목이 있으면 기본으로 접기 토글을 제공한다. 초기 상태는 항상 펼침. */
  collapsible?: boolean;
  /** 초기 펼침 여부. 기본값 true. */
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const canCollapse = collapsible ?? Boolean(title);
  return (
    <section className={`card ${className} ${canCollapse && !open ? 'card-closed' : ''}`}>
      {(title || right) && (
        <header className="card-head">
          <div className="card-head-main">
            {canCollapse ? (
              <button
                type="button"
                className="card-toggle"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setOpen((o) => !o)}
              >
                <span className="card-chevron" aria-hidden="true">
                  {open ? '▾' : '▸'}
                </span>
                {title && <h2 className="card-title">{title}</h2>}
              </button>
            ) : (
              title && <h2 className="card-title">{title}</h2>
            )}
            {subtitle && open && <p className="card-sub">{subtitle}</p>}
          </div>
          {right && <div className="card-right">{right}</div>}
        </header>
      )}
      <div className={`card-body-wrap ${canCollapse ? (open ? 'open' : '') : 'open'}`}>
        <div className="card-body" id={bodyId}>{children}</div>
      </div>
    </section>
  );
}

export function Button({
  children,
  onClick,
  variant = 'default',
  size = 'md',
  disabled,
  title,
  type = 'button',
  full,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'ghost' | 'danger' | 'good';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  title?: string;
  type?: 'button' | 'submit';
  full?: boolean;
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${full ? 'btn-full' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  );
}

/** 빈 목록·빈 화면을 같은 모양으로 보여 준다. */
export function EmptyState({
  title,
  text,
  children,
}: {
  title: React.ReactNode;
  text?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <b>{title}</b>
      {text ? <p>{text}</p> : null}
      {children ? <div className="row">{children}</div> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`} htmlFor={htmlFor}>
      <span className="field-label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

/**
 * 숫자 입력의 단일 구현.
 * 포커스 시 기존 값을 비우고, 블러/Enter에서만 확정한다.
 * → 0/1 같은 앞자리가 남아 "07673"처럼 이어 찍히는 문제를 막는다.
 */
export function NumericInput({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  ariaLabel,
  disabled,
  className = 'input',
  placeholder,
  decimals,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  /** 소수 표시 자릿수. 기본값은 step>=1이면 0, 아니면 1. */
  decimals?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft !== null ? draft : Number.isFinite(value) ? String(value) : '';

  const commit = (raw: string) => {
    const text = raw.trim();
    setDraft(null);
    if (!text || text === '-' || text === '.' || text === '-.') return;
    const n = Number(text.replace(',', '.'));
    if (!Number.isFinite(n)) return;
    const clamped = Math.min(max, Math.max(min, n));
    const digits = decimals ?? (step >= 1 ? 0 : 1);
    const factor = 10 ** Math.max(0, digits);
    const rounded = step >= 1 && digits === 0 ? Math.round(clamped) : Math.round(clamped * factor) / factor;
    if (rounded !== value) onChange(rounded);
  };

  return (
    <input
      className={className}
      type="text"
      inputMode={step >= 1 ? 'numeric' : 'decimal'}
      enterKeyHint="done"
      autoComplete="off"
      value={shown}
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      onFocus={(e) => {
        setDraft('');
        e.currentTarget.select();
      }}
      onChange={(e) => {
        let raw = e.target.value.replace(/[^\d.,-]/g, '');
        const sep = raw.search(/[.,]/);
        if (sep >= 0) raw = raw.slice(0, sep + 1) + raw.slice(sep + 1).replace(/[.,]/g, '');
        raw = raw.replace(/^0+(?=\d)/, '');
        setDraft(raw);
      }}
      onBlur={() => commit(draft ?? '')}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function NumberInput({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  suffix,
  ariaLabel,
  disabled,
  decimals,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  ariaLabel?: string;
  disabled?: boolean;
  decimals?: number;
}) {
  return (
    <span className="num-wrap">
      <NumericInput
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        ariaLabel={ariaLabel}
        disabled={disabled}
        decimals={decimals}
      />
      {suffix && <span className="num-suffix">{suffix}</span>}
    </span>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  max = 9,
  ariaLabel,
  disabled,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  return (
    <span className="stepper">
      <button
        type="button"
        className="step-btn"
        aria-label={`${ariaLabel ?? '값'} 감소`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        title={value <= min ? `최소 ${min}` : undefined}
      >
        −
      </button>
      <NumericInput
        className="step-input"
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={1}
        ariaLabel={ariaLabel}
        disabled={disabled}
      />
      <button
        type="button"
        className="step-btn"
        aria-label={`${ariaLabel ?? '값'} 증가`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        title={value >= max ? `최대 ${max}` : undefined}
      >
        +
      </button>
    </span>
  );
}

export function RangeInput({
  value,
  onChange,
  min = 1,
  max = 9,
  step = 1,
  ariaLabel,
  disabled,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  ariaLabel?: string;
  disabled?: boolean;
  suffix?: string;
}) {
  return (
    <div className="range-row">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="range-value">
        {value}
        {suffix}
      </span>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="toggle-row">
      <div>
        <div className="toggle-label">{label}</div>
        {hint && <div className="field-hint">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="knob" />
      </button>
    </div>
  );
}

export function Segment<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  ariaLabel?: string;
  /** lg는 화면에서 크게 보여 주는 하위 탭에 쓴다. */
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <div className={`segment segment-${size} ${className}`.trim()} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          className={`seg-btn ${o.value === value ? 'active' : ''}`}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  children,
  tone = 'default',
  active,
  onClick,
  title,
}: {
  children: React.ReactNode;
  tone?: 'default' | 'est' | 'unconfirmed' | 'ok' | 'warn' | 'bad';
  active?: boolean;
  onClick?: () => void;
  title?: string;
}) {
  const cls = `chip chip-${tone} ${active ? 'active' : ''} ${onClick ? 'clickable' : ''}`;
  if (onClick) {
    return (
      <button type="button" className={cls} onClick={onClick} aria-pressed={active} title={title}>
        {children}
      </button>
    );
  }
  return (
    <span className={cls} title={title}>
      {children}
    </span>
  );
}

export function EstChip({ kind = 'est' }: { kind?: 'est' | 'unconfirmed' }) {
  return (
    <Chip tone={kind} title={kind === 'est' ? '공식 확인되지 않은 가정 모델입니다.' : '게임 내부 값이 공개되지 않은 항목입니다.'}>
      {kind === 'est' ? '추정' : '미확인'}
    </Chip>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
  xwide,
  headerRight,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
  /** 읽기 창처럼 크게 보여야 하는 창. */
  xwide?: boolean;
  /** 제목 오른쪽(닫기 버튼 왼쪽)에 둘 버튼. */
  headerRight?: React.ReactNode;
}) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    // 창을 닫으면 창을 연 요소로 초점을 돌려준다.
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    // 첫 입력 요소에 자동 포커스
    const t = window.setTimeout(() => {
      const el = bodyRef.current?.querySelector<HTMLElement>('input,textarea,select,button');
      el?.focus();
    }, 50);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className={`modal ${wide ? 'modal-wide' : ''} ${xwide ? 'modal-xl' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          {headerRight ? <div className="modal-head-extra">{headerRight}</div> : null}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </header>
        <div className="modal-body" ref={bodyRef}>{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Empty({ title, desc, action }: { title: string; desc?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {desc && <p className="empty-desc">{desc}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'ok' | 'warn' | 'bad' | 'muted';
}) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function BadgePill({ badge, big }: { badge: Badge; big?: boolean }) {
  return (
    <div className={`badge-pill badge-${badge.tone} ${big ? 'badge-big' : ''}`}>
      <div className="badge-verdict">{badge.verdictText}</div>
      <div className="badge-prob">
        달성 확률 <strong>{badge.probabilityText}</strong>
      </div>
      {badge.reasons.length > 0 && (
        <ul className="badge-reasons">
          {badge.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function IssueList({ issues }: { issues: ValidationIssueLike[] }) {
  if (!issues.length) return null;
  return (
    <ul className="issues" role="alert">
      {issues.map((i, idx) => (
        <li key={`${i.code}-${idx}`}>
          <span className="issue-code">{i.code}</span> {i.message}
        </li>
      ))}
    </ul>
  );
}

export function Disclosure({ summary, children, open }: { summary: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="disclosure" open={open}>
      <summary>{summary}</summary>
      <div className="disclosure-body">
        <div className="disclosure-body-inner">{children}</div>
      </div>
    </details>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress-wrap">
      <div className="progress" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
      </div>
      {label && <div className="progress-label">{label}</div>}
    </div>
  );
}
