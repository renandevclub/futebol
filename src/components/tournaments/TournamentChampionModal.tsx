'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, X, Sparkles, Crown } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Tournament, TournamentTeam } from '@/types/database';
import { formatCurrency } from '@/lib/financeHelper';

interface TournamentChampionModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  championTeam?: TournamentTeam | null;
  runnerUpTeam?: TournamentTeam | null;
  prizeAmount?: number;
}

export const TournamentChampionModal: React.FC<TournamentChampionModalProps> = ({
  isOpen,
  onClose,
  tournament,
  championTeam,
  runnerUpTeam,
  prizeAmount = 0,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    const duration = 3.2 * 1000;
    const animationEnd = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#fbbf24', '#10b981', '#0ea5e9', '#fde047'],
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#fbbf24', '#10b981', '#0ea5e9', '#fde047'],
      });

      if (Date.now() < animationEnd) {
        requestAnimationFrame(frame);
      }
    };
    frame();
  }, [isOpen]);

  if (!isOpen || !championTeam) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex flex-col justify-end sm:items-center sm:justify-center sm:p-4 bg-slate-950/85 backdrop-blur-md">
        <div
          className="flex-1 sm:hidden"
          aria-hidden="true"
          onClick={onClose}
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Campeão: ${championTeam.name}`}
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full sm:max-w-lg bg-gradient-to-b from-amber-500/20 via-slate-900 to-slate-950 border-t sm:border border-amber-500/35 rounded-t-[2rem] sm:rounded-3xl shadow-2xl p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center overflow-hidden max-h-[90dvh] overflow-y-auto"
        >
          <div className="pt-0 pb-3 sm:hidden flex justify-center">
            <div className="w-12 h-1.5 rounded-full bg-amber-400/30" />
          </div>

          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 bg-amber-500/20 blur-3xl pointer-events-none rounded-full" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar celebração"
            className="absolute top-4 right-4 w-11 h-11 rounded-2xl text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <motion.div
            initial={{ scale: 0.6, rotate: -14 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', delay: 0.12, bounce: 0.45 }}
            className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-300 text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/40 mb-4"
          >
            <Trophy className="w-10 h-10" />
          </motion.div>

          <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-black uppercase tracking-widest inline-flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5" /> Campeão Consagrado
          </span>

          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            {championTeam.name}
          </h2>

          <p className="text-xs text-amber-200/80 font-medium mt-1">
            Conquistou o título do <strong>{tournament.name}</strong>
          </p>

          <div className="my-6">
            <div className="relative w-28 h-28 mx-auto rounded-3xl bg-slate-800/80 border-2 border-amber-400/50 p-3 shadow-2xl shadow-amber-500/20 flex items-center justify-center">
              <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md">
                <Crown className="w-5 h-5" />
              </div>
              {championTeam.badge_url ? (
                <img
                  src={championTeam.badge_url}
                  alt={championTeam.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-4xl">🏆</span>
              )}
            </div>
            <p className="text-xs font-bold text-slate-400 mt-2">
              Técnico Campeão:{' '}
              <strong className="text-white">{championTeam.coach?.nome || 'Responsável'}</strong>
            </p>
          </div>

          {(prizeAmount > 0 || runnerUpTeam) && (
            <div className="grid grid-cols-2 gap-3 mb-6">
              {prizeAmount > 0 && (
                <div
                  className={`p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center ${
                    !runnerUpTeam ? 'col-span-2' : ''
                  }`}
                >
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block mb-0.5">
                    Premiação
                  </span>
                  <span className="text-lg font-black text-amber-300">
                    {formatCurrency(prizeAmount)}
                  </span>
                </div>
              )}

              {runnerUpTeam && (
                <div
                  className={`p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-center ${
                    prizeAmount <= 0 ? 'col-span-2' : ''
                  }`}
                >
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">
                    Vice-Campeão
                  </span>
                  <span className="text-sm font-black text-slate-200 truncate block">
                    🥈 {runnerUpTeam.name}
                  </span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/25 transition-all cursor-pointer"
          >
            Fechar e Celebrar
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
