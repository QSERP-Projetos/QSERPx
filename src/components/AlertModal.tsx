import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  IoCheckmarkCircleOutline,
  IoCloseCircleOutline,
  IoInformationCircleOutline,
  IoWarningOutline,
} from 'react-icons/io5';
import { ModalHeaderActions } from './ModalHeaderActions';

export type AlertVariant = 'error' | 'warning' | 'info' | 'success';

type AlertModalProps = {
  open: boolean;
  title?: string;
  message: string;
  variant?: AlertVariant;
  onClose: () => void;
};

const DEFAULT_TITLES: Record<AlertVariant, string> = {
  error: 'Validação / Erro',
  warning: 'Atenção',
  info: 'Aviso',
  success: 'Confirmação',
};

function renderVariantIcon(variant: AlertVariant) {
  switch (variant) {
    case 'error':
      return <IoCloseCircleOutline size={22} className="qs-alert-icon qs-alert-icon--error" aria-hidden="true" />;
    case 'warning':
      return <IoWarningOutline size={22} className="qs-alert-icon qs-alert-icon--warning" aria-hidden="true" />;
    case 'success':
      return <IoCheckmarkCircleOutline size={22} className="qs-alert-icon qs-alert-icon--success" aria-hidden="true" />;
    default:
      return <IoInformationCircleOutline size={22} className="qs-alert-icon qs-alert-icon--info" aria-hidden="true" />;
  }
}

export function AlertModal({ open, title, message, variant = 'warning', onClose }: AlertModalProps) {
  const okButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => okButtonRef.current?.focus(), 0);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  if (!open || !message) return null;

  const resolvedTitle = title?.trim() || DEFAULT_TITLES[variant];

  return createPortal(
    <div
      className="modal-backdrop qs-alert-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="qs-alert-title"
      aria-describedby="qs-alert-message"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <article className="modal-card qs-alert-card">
        <header className="modal-card__header">
          <div className="qs-alert-header-title">
            {renderVariantIcon(variant)}
            <h2 id="qs-alert-title">{resolvedTitle}</h2>
          </div>
          <ModalHeaderActions onClose={onClose} expandable={false} />
        </header>

        <div className="modal-body qs-alert-body">
          <p id="qs-alert-message" className="qs-alert-message">
            {message}
          </p>
        </div>

        <footer className="modal-card__footer">
          <button type="button" ref={okButtonRef} className="primary-button" onClick={onClose}>
            OK
          </button>
        </footer>
      </article>
    </div>,
    document.body,
  );
}
