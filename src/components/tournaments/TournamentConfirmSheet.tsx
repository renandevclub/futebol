'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Check, Info } from 'lucide-react';
import { BottomSheet } from '@/components/BottomSheet';

export interface TournamentConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'emerald' | 'amber' | 'danger' | 'blue';
  inputLabel?: string;
  inputPlaceholder?: string;
  requiredMatchText?: string;
  onConfirm: (inputValue: string) => void | Promise<void>;
}

export const TournamentConfirmSheet: React.FC<TournamentConfirmSheetProps> = ({
  isOpen,
  onClose,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'emerald',
  inputLabel,
  inputPlaceholder,
  requiredMatchText,
  onConfirm,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setInputValue('');
      setIsProcessing(false);
    }
  }, [isOpen]);

  const isMatchValid =
    !requiredMatchText || inputValue.trim() === requiredMatchText.trim();

  const toneConfig = {
    emerald: {
      iconBg: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/25',
      buttonBg: 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/25',
      Icon: Check,
    },
    amber: {
      iconBg: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
      buttonBg: 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-amber-500/25',
      Icon: AlertTriangle,
    },
    danger: {
      iconBg: 'bg-rose-500/15 text-rose-500 border-rose-500/25',
      buttonBg: 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/25',
      Icon: AlertTriangle,
    },
    blue: {
      iconBg: 'bg-sky-500/15 text-sky-500 border-sky-500/25',
      buttonBg: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/25',
      Icon: Info,
    },
  }[tone];

  const IconComp = toneConfig.Icon;

  const handleConfirmClick = async () => {
    if (!isMatchValid || isProcessing) return;
    setIsProcessing(true);
    try {
      await onConfirm(inputValue);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={isProcessing ? () => {} : onClose}
      zIndexClass="z-[70]"
      maxWidth="max-w-md"
      title={title}
      icon={
        <div
          className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${toneConfig.iconBg}`}
        >
          <IconComp className="w-5 h-5" />
        </div>
      }
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="h-12 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={!isMatchValid || isProcessing}
            className={`h-12 px-4 rounded-2xl text-xs font-black shadow-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed ${toneConfig.buttonBg}`}
          >
            <span>{isProcessing ? 'Processando...' : confirmLabel}</span>
          </button>
        </div>
      }
    >
      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed whitespace-pre-line">
        {description}
      </p>

      {(inputLabel !== undefined || requiredMatchText) && (
        <div className="space-y-1.5 pt-1">
          {inputLabel && (
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {inputLabel}
            </label>
          )}
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={inputPlaceholder || ''}
            className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          {requiredMatchText && !isMatchValid && inputValue.length > 0 && (
            <p className="text-[11px] font-bold text-rose-500">
              Digite exatamente: {requiredMatchText}
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
};
