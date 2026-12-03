import React, { useEffect, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import { isImeKeyEvent } from '../lib/security';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'info';
}

/** Small confirm dialog. Animated with CSS (see .mcg-dialog), themed with the site tokens so it works in dark mode. */
export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen, onClose, onConfirm, title, message, confirmText = 'Confirm', cancelText = 'Cancel', type = 'info',
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    cancelRef.current?.focus(); // safest default for a destructive question
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isImeKeyEvent(e)) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const danger = type === 'danger';
  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center p-4 sm:items-center">
      <div onClick={onClose} className="mcg-fade absolute inset-0 bg-black/50" aria-hidden />
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-modal-title" aria-describedby="confirm-modal-body"
        className="mcg-dialog relative w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        <div className="flex gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${danger ? 'bg-danger/10 text-danger' : 'bg-brand-soft text-brand'}`}><AlertCircle className="h-5 w-5" aria-hidden /></span>
          <div className="min-w-0">
            <h3 id="confirm-modal-title" className="text-[17px] font-semibold text-ink">{title}</h3>
            <p id="confirm-modal-body" className="mt-1 text-[14px] leading-relaxed text-ink-muted">{message}</p>
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          <button ref={cancelRef} type="button" onClick={onClose}
            className="min-h-11 flex-1 rounded-xl border border-line text-[15px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-brand">
            {cancelText}
          </button>
          <button type="button" onClick={() => { onConfirm(); onClose(); }}
            className={`min-h-11 flex-1 rounded-xl text-[15px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${danger ? 'bg-danger hover:opacity-90' : 'bg-brand hover:bg-brand-hover'}`}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
