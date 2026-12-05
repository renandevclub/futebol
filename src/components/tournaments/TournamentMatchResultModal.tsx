'use client';

import React, { useState } from 'react';
import { Trophy, Check, AlertCircle, Shield } from 'lucide-react';
import {
  TournamentMatch,
  TournamentMatchEventType,
  TournamentMatchStatus,
} from '@/types/database';
import { saveMatchResult } from '@/lib/tournamentsHelper';
import { BottomSheet } from '@/components/BottomSheet';
import { toast } from 'sonner';

interface TournamentMatchResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: TournamentMatch;
  isKnockout?: boolean;
  onMatchSaved?: () => void;
}

interface MatchEventDraft {
  team_id: string;
  player_id?: string;
  assist_player_id?: string;
  event_type: TournamentMatchEventType;
  minute?: number;
}

export const TournamentMatchResultModal: React.FC<TournamentMatchResultModalProps> = ({
  isOpen,
  onClose,
  match,
  isKnockout = false,
  onMatchSaved,
}) => {
  const [homeScore, setHomeScore] = useState<number>(match.home_score || 0);
  const [awayScore, setAwayScore] = useState<number>(match.away_score || 0);
  const [penaltyHome, setPenaltyHome] = useState<string>(
    match.penalty_home_score != null ? String(match.penalty_home_score) : ''
  );
  const [penaltyAway, setPenaltyAway] = useState<string>(
    match.penalty_away_score != null ? String(match.penalty_away_score) : ''
  );
  const [status, setStatus] = useState<TournamentMatchStatus>(match.status || 'finished');
  const [notes, setNotes] = useState<string>(match.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [events] = useState<MatchEventDraft[]>(
    (match.events || []).map((e) => ({
      team_id: e.team_id,
      player_id: e.player_id || undefined,
      assist_player_id: e.assist_player_id || undefined,
      event_type: e.event_type,
      minute: e.minute || undefined,
    }))
  );

  const isTie = homeScore === awayScore;
  const showPenalties = isKnockout && isTie;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (showPenalties && (penaltyHome === '' || penaltyAway === '')) {
      toast.error(
        'Em partidas eliminatórias que terminam empatadas, informe o placar dos pênaltis.'
      );
      return;
    }

    if (showPenalties && Number(penaltyHome) === Number(penaltyAway)) {
      toast.error('A disputa de pênaltis não pode terminar empatada.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await saveMatchResult({
        match_id: match.id,
        home_score: Number(homeScore),
        away_score: Number(awayScore),
        penalty_home_score: penaltyHome !== '' ? Number(penaltyHome) : undefined,
        penalty_away_score: penaltyAway !== '' ? Number(penaltyAway) : undefined,
        status,
        notes: notes.trim() || undefined,
        events,
      });

      if (res.success) {
        onClose();
        onMatchSaved?.();
      } else {
        toast.error(res.error || 'Erro ao salvar resultado da partida.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      zIndexClass="z-[60]"
      maxWidth="max-w-lg"
      title="Registrar Placar"
      subtitle={`${match.phase} • Súmula da Partida`}
      icon={
        <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
          <Trophy className="w-5 h-5" />
        </div>
      }
      footer={
        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-12 px-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="tournament-match-result-form"
            disabled={isSubmitting}
            className="h-12 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg shadow-emerald-500/25 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Salvando...</span>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar Placar</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <form id="tournament-match-result-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Placar Principal */}
        <div className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-5 items-center gap-2 sm:gap-3 text-center">
            {/* Mandante */}
            <div className="col-span-2 space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-black shadow-xs overflow-hidden">
                {match.home_team?.badge_url ? (
                  <img
                    src={match.home_team.badge_url}
                    alt={match.home_team.name}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Shield className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white line-clamp-2 min-h-[32px] flex items-center justify-center">
                {match.home_team?.name || 'A definir'}
              </h4>
              <input
                type="number"
                min={0}
                max={99}
                required
                value={homeScore}
                onChange={(e) => setHomeScore(Number(e.target.value))}
                className="w-16 sm:w-20 mx-auto text-center py-2 rounded-2xl bg-white dark:bg-slate-900 border-2 border-emerald-500 text-2xl font-black text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
              />
            </div>

            {/* VS */}
            <div className="col-span-1 space-y-1">
              <span className="text-xs font-black text-slate-400 uppercase">VS</span>
              <div className="h-0.5 bg-slate-200 dark:bg-slate-800 w-6 mx-auto" />
            </div>

            {/* Visitante */}
            <div className="col-span-2 space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-black shadow-xs overflow-hidden">
                {match.away_team?.badge_url ? (
                  <img
                    src={match.away_team.badge_url}
                    alt={match.away_team.name}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Shield className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white line-clamp-2 min-h-[32px] flex items-center justify-center">
                {match.away_team?.name || 'A definir'}
              </h4>
              <input
                type="number"
                min={0}
                max={99}
                required
                value={awayScore}
                onChange={(e) => setAwayScore(Number(e.target.value))}
                className="w-16 sm:w-20 mx-auto text-center py-2 rounded-2xl bg-white dark:bg-slate-900 border-2 border-emerald-500 text-2xl font-black text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Pênaltis */}
          {showPenalties && (
            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-black text-amber-500 text-center">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Empate no Mata-Mata • Placar dos Pênaltis</span>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-500 truncate max-w-full">
                    {match.home_team?.name || 'Mandante'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    placeholder="0"
                    value={penaltyHome}
                    onChange={(e) => setPenaltyHome(e.target.value)}
                    className="w-16 h-11 text-center rounded-xl border border-amber-500/50 bg-white dark:bg-slate-900 font-black text-base text-slate-900 dark:text-white"
                  />
                </div>
                <span className="font-bold text-slate-400 pt-4">×</span>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-500 truncate max-w-full">
                    {match.away_team?.name || 'Visitante'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    placeholder="0"
                    value={penaltyAway}
                    onChange={(e) => setPenaltyAway(e.target.value)}
                    className="w-16 h-11 text-center rounded-xl border border-amber-500/50 bg-white dark:bg-slate-900 font-black text-base text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Status */}
        <div>
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
            Status da Partida
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setStatus('finished')}
              className={`h-11 rounded-xl text-xs font-black cursor-pointer transition-all ${
                status === 'finished'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              Finalizada
            </button>
            <button
              type="button"
              onClick={() => setStatus('in_progress')}
              className={`h-11 rounded-xl text-xs font-black cursor-pointer transition-all ${
                status === 'in_progress'
                  ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              Em Andamento
            </button>
            <button
              type="button"
              onClick={() => setStatus('scheduled')}
              className={`h-11 rounded-xl text-xs font-black cursor-pointer transition-all ${
                status === 'scheduled'
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              Agendada
            </button>
          </div>
        </div>

        {/* Observações */}
        <div>
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
            Observações / Relato do Árbitro (Opcional)
          </label>
          <textarea
            rows={2}
            placeholder="Destaques, substituições, ocorrências disciplinares..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-xs font-medium resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </form>
    </BottomSheet>
  );
};
