import React, { useEffect, useState } from 'react';
import { Button, Field, Modal } from './ui';

/**
 * 삭제·이름 변경 같은 확인을 앱 안에서 받는다.
 * 브라우저 기본 창(prompt/confirm) 대신 쓴다.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = '확인',
  cancelLabel = '취소',
  danger = false,
  inputLabel,
  inputValue,
  inputPlaceholder,
  inputMaxLength = 40,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** 값이 있으면 이름 입력칸을 보여 준다. */
  inputLabel?: string;
  inputValue?: string;
  inputPlaceholder?: string;
  inputMaxLength?: number;
  onConfirm: (value: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(inputValue ?? '');

  useEffect(() => {
    if (open) setValue(inputValue ?? '');
  }, [open, inputValue]);

  const trimmed = value.trim();
  const needsInput = inputLabel != null;
  const disabled = needsInput && trimmed.length === 0;

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={disabled}
            onClick={() => {
              onConfirm(needsInput ? trimmed.slice(0, inputMaxLength) : '');
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="stack">
        {message ? <p style={{ margin: 0 }}>{message}</p> : null}
        {needsInput ? (
          <Field label={inputLabel}>
            <input
              className="input"
              value={value}
              maxLength={inputMaxLength}
              placeholder={inputPlaceholder}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !disabled) onConfirm(trimmed.slice(0, inputMaxLength));
              }}
            />
          </Field>
        ) : null}
      </div>
    </Modal>
  );
}
