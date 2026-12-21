import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertModal, type AlertVariant } from '../components/AlertModal';
import Toast from '../components/Toast';
import type { ToastType } from '../types/toast';

type ShowToastFn = (message: string, type?: ToastType, duration?: number) => void;

type AlertOptions = {
  title?: string;
  variant?: AlertVariant;
};

type ShowAlertFn = (message: string, options?: AlertOptions) => void;

type GlobalToastEventDetail = {
  message: string;
  type?: ToastType;
  duration?: number;
};

type GlobalAlertEventDetail = {
  message: string;
  title?: string;
  variant?: AlertVariant;
};

type ToastContextType = {
  showToast: ShowToastFn;
  showAlert: ShowAlertFn;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

function shouldEscalateToModal(msg: string, variant: ToastType): boolean {
  const clean = msg.trim();
  if (clean.includes('\n')) return true;
  if (clean.length > 85) return true;
  if (variant === 'error' && clean.length > 55) return true;
  return false;
}

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const [duration, setDuration] = useState(3000);

  const [alertState, setAlertState] = useState<{
    open: boolean;
    title?: string;
    message: string;
    variant: AlertVariant;
  }>({
    open: false,
    title: undefined,
    message: '',
    variant: 'warning',
  });

  const hide = useCallback(() => setVisible(false), []);
  const closeAlert = useCallback(() => {
    setAlertState((prev) => ({ ...prev, open: false }));
  }, []);

  const showAlert: ShowAlertFn = useCallback((msg, options) => {
    if (!msg?.trim()) return;
    setVisible(false);
    setAlertState({
      open: true,
      title: options?.title,
      message: msg,
      variant: options?.variant ?? 'warning',
    });
  }, []);

  const showToast: ShowToastFn = useCallback((msg, variant = 'info', timeout = 3000) => {
    if (!msg?.trim()) return;
    if (shouldEscalateToModal(msg, variant)) {
      showAlert(msg, { variant: variant === 'error' ? 'error' : variant === 'success' ? 'success' : 'warning' });
      return;
    }
    setMessage(msg);
    setType(variant);
    setDuration(timeout);
    setVisible(true);
  }, [showAlert]);

  useEffect(() => {
    const handleGlobalToast = (event: Event) => {
      const customEvent = event as CustomEvent<GlobalToastEventDetail>;
      const detail = customEvent.detail;
      if (!detail?.message) return;
      showToast(detail.message, detail.type ?? 'info', detail.duration ?? 3000);
    };

    const handleGlobalAlert = (event: Event) => {
      const customEvent = event as CustomEvent<GlobalAlertEventDetail>;
      const detail = customEvent.detail;
      if (!detail?.message) return;
      showAlert(detail.message, { title: detail.title, variant: detail.variant });
    };

    window.addEventListener('qserpx:toast', handleGlobalToast as EventListener);
    window.addEventListener('qserpx:alert', handleGlobalAlert as EventListener);
    return () => {
      window.removeEventListener('qserpx:toast', handleGlobalToast as EventListener);
      window.removeEventListener('qserpx:alert', handleGlobalAlert as EventListener);
    };
  }, [showToast, showAlert]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), duration);
    return () => window.clearTimeout(timer);
  }, [visible, duration]);

  const contextValue = useMemo(() => ({ showToast, showAlert }), [showToast, showAlert]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <Toast message={message} type={type} visible={visible} onHide={hide} />
      <AlertModal
        open={alertState.open}
        title={alertState.title}
        message={alertState.message}
        variant={alertState.variant}
        onClose={closeAlert}
      />
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
};
