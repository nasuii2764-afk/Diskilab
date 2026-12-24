import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

type ToastTone = 'ok' | 'warn' | 'error';

interface ToastItem {
  id: number;
  text: string;
  tone: ToastTone;
}

export interface ToastApi {
  show: (text: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
let toastSeq = 0;

/** 짧은 알림을 화면 아래에 잠깐 보여 준다. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const show = useCallback((text: string, tone: ToastTone = 'ok') => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const id = toastSeq + 1;
    toastSeq = id;
    // 너무 많이 쌓이면 오래된 것부터 버린다.
    setItems((prev) => [...prev.slice(-2), { id, text: trimmed, tone }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {items.map((item) => (
          <div key={item.id} className={`toast toast-${item.tone}`}>
            {item.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Provider가 없어도 앱이 멈추지 않게 무음 처리한다. */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  return ctx ?? { show: () => undefined };
}
