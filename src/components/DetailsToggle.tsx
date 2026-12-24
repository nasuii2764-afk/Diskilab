import React, { useState } from 'react';

export default function DetailsToggle({
  label,
  defaultOpen = false,
  children,
}: {
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="details-toggle">
      <button
        type="button"
        className="details-toggle-btn"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`details-toggle-chevron ${open ? 'open' : ''}`} aria-hidden="true">
          ▸
        </span>
        <span>{label}</span>
      </button>
      <div className={`details-toggle-body ${open ? 'open' : ''}`}>
        <div className="details-toggle-inner">{children}</div>
      </div>
    </div>
  );
}
