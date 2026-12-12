// A modal sheet: a bottom sheet on phones, a centred card on wide screens. Esc or the ✕ closes it (when closable).
import React, { useEffect } from 'react';
import { X } from '../ui/icons';

export const Sheet: React.FC<{ open: boolean; onClose?: () => void; title?: React.ReactNode; wide?: boolean; paper?: boolean; children: React.ReactNode; z?: number; id?: string; label?: string }> =
  ({ open, onClose, title, wide, paper, children, z = 50, id, label }) => {
    useEffect(() => {
      if (!open || !onClose) return;
      const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
      window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    }, [open, onClose]);
    if (!open) return null;
    return (
      <div className="fixed inset-0 flex items-end sm:items-center justify-center scrim animate-fade-in" style={{ zIndex: z }} onClick={onClose} role="dialog" aria-modal="true" aria-label={label || (typeof title === 'string' ? title : undefined)} id={id}>
        <div onClick={e => e.stopPropagation()}
          className={`${paper ? 'paper' : 'panel text-ink-200'} w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl animate-rise overflow-hidden`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          {(title || onClose) && (
            <div className={`flex items-center justify-between gap-3 px-4 pt-3 pb-2 ${paper ? 'border-b border-paper-300' : 'border-b border-ink-700'}`}>
              <h2 className="font-display text-2xl leading-tight">{title}</h2>
              {onClose && <button type="button" className={`btn btn-icon ${paper ? 'btn-paper' : 'btn-ghost'}`} onClick={onClose} aria-label="Close"><X className="w-5 h-5" /></button>}
            </div>
          )}
          <div className="overflow-y-auto px-4 py-3 flex-1">{children}</div>
        </div>
      </div>
    );
  };
