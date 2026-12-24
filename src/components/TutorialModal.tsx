import React, { useState } from 'react';
import { Button, Modal } from './ui';

export function TutorialModal({
  open,
  onClose,
  title,
  image,
  steps,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  image?: string;
  steps: string[];
}) {
  // 사진 파일이 없거나 읽지 못하면 사진 칸만 숨기고 단계 설명을 보여 준다.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!image && failedSrc !== image;

  return (
    <Modal open={open} onClose={onClose} title={title} wide={showImage}>
      <div className="stack" style={{ gap: 10 }}>
        {showImage ? (
          <div
            style={{
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid var(--border)',
              background: 'var(--surface-2)',
            }}
          >
            <img
              src={image}
              alt={title}
              decoding="async"
              onError={() => setFailedSrc(image ?? null)}
              style={{ width: '100%', height: 'auto', maxHeight: '56vh', objectFit: 'contain', display: 'block' }}
            />
          </div>
        ) : null}
        <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
          {steps.map((s, i) => (
            <li key={i} className="small">
              {s}
            </li>
          ))}
        </ol>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button variant="primary" onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function TutorialButton({
  label = '튜토리얼',
  onClick,
}: {
  label?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn btn-sm btn-ghost"
      style={{ padding: '0 10px', fontSize: 12 }}
      aria-label={label}
    >
      ? {label}
    </button>
  );
}
