import React from 'react';

type IconProps = { className?: string };

const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function HomeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <path d="M3.2 10.6 12 3.1l8.8 7.5" />
      <path d="M5.4 9.4v11.1h13.2V9.4" />
      <path d="M9.6 20.5v-5.6h4.8v5.6" />
    </svg>
  );
}

export function PresetIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="M8 7.5h8M8 11h5" />
      <path d="m15.6 13.5.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CalculatorIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="4.8" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4" />
    </svg>
  );
}

export function MyDiskIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="6.4" opacity="0.35" />
      <text
        x="12"
        y="14.7"
        textAnchor="middle"
        fontSize="7.1"
        fontWeight="800"
        fontFamily="'Segoe UI', system-ui, sans-serif"
        fill="currentColor"
        stroke="none"
      >
        MY
      </text>
    </svg>
  );
}

export function EnhanceIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="10.4" cy="12" r="6.6" />
      <circle cx="10.4" cy="12" r="2" />
      <path d="M18.2 3.4v4.2M16.1 5.5h4.2" />
      <path d="m18.9 13.8.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" />
    </svg>
  );
}

export function DiceIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.4" />
      <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="15.5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CompareIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <path d="M12 2.4 20.6 6v6.1c0 4.6-3.6 7.6-8.6 9.5-5-1.9-8.6-4.9-8.6-9.5V6L12 2.4Z" />
      <text
        x="12"
        y="15.2"
        textAnchor="middle"
        fontSize="6.2"
        fontWeight="800"
        fontFamily="'Segoe UI', system-ui, sans-serif"
        fill="currentColor"
        stroke="none"
      >
        VS
      </text>
    </svg>
  );
}

export function HistoryIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <path d="M4 19h16" />
      <path d="M6 16V9M11 16V5M16 16v-4" />
      <path d="M4 5h4l2-2h4l2 2h4" opacity="0.4" />
    </svg>
  );
}

export function PartyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="7" cy="8" r="2.6" />
      <circle cx="12" cy="7" r="2.8" />
      <circle cx="17" cy="8" r="2.6" />
      <path d="M3.5 19c0-2.5 1.6-4.2 3.5-4.2s3.5 1.7 3.5 4.2" />
      <path d="M8.5 19c0-2.8 1.6-4.6 3.5-4.6s3.5 1.8 3.5 4.6" />
      <path d="M13 19c0-2.5 1.6-4.2 3.5-4.2s3.5 1.7 3.5 4.2" />
    </svg>
  );
}

export function SynergyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 6v12M6 12h12" />
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function HelpIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2a2.5 2.5 0 0 1 4.3 1.7c0 1.6-2.3 2.3-2.3 3.6" />
      <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InfoIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v7" />
      <circle cx="12" cy="7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CalcIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...line}>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M8.5 7.5h7" />
      <path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" strokeWidth="2.4" />
      <path d="M8.5 18.5h7" />
    </svg>
  );
}
