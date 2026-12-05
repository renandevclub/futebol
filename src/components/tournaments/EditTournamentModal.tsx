'use client';

import React, { useState, useEffect } from 'react';
import { Trophy, Trash2, Save, DollarSign, GitBranch, BarChart3 } from 'lucide-react';
import { updateTournament, deleteTournament } from '@/lib/tournamentsHelper';
import { Tournament, TournamentFormat, TournamentStatus, SportType } from '@/types/database';
import { BottomSheet } from '@/components/BottomSheet';
import { TournamentConfirmSheet } from './TournamentConfirmSheet';
import { toast } from 'sonner';

interface EditTournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  onTournamentUpdated?: () => void;
  onTournamentDeleted?: () => void;
}

export const EditTournamentModal: React.FC<EditTournamentModalProps> = ({
  isOpen,
  onClose,
  tournament,
  onTournamentUpdated,
  onTournamentDeleted,
}) => {
  const [name, setName] = useState(tournament.name);
  const [description, setDescription] = useState(tournament.description || '');
  const [sportType, setSportType] = useState<SportType>(tournament.sport_type || 'futebol');
  const [format, setFormat] = useState<TournamentFormat>(tournament.format);
  const [maxTeams, setMaxTeams] = useState<number>(tournament.max_teams);
  const [playersPerTeam, setPlayersPerTeam] = useState<number>(tournament.players_per_team);
  const [startDate, setStartDate] = useState(tournament.start_date || '');
  const [endDate, setEndDate] = useState(tournament.end_date || '');
  const [entryFee, setEntryFee] = useState<number>(tournament.entry_fee || 0);
  const [societyCost, setSocietyCost] = useState<number>(tournament.society_cost || 0);
  const [rules, setRules] = useState(tournament.rules || '');
  const [status, setStatus] = useState<TournamentStatus>(tournament.status);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    if (tournament) {
      setName(tournament.name);
      setDescription(tournament.description || '');
      setSportType(tournament.sport_type || 'futebol');
      setFormat(tournament.format);
      setMaxTeams(tournament.max_teams);
      setPlayersPerTeam(tournament.players_per_team);
      setStartDate(tournament.start_date || '');
      setEndDate(tournament.end_date || '');
      setEntryFee(tournament.entry_fee || 0);
      setSocietyCost(tournament.society_cost || 0);
      setRules(tournament.rules || '');
      setStatus(tournament.status);
    }
  }, [tournament]);

  const estimatedCollection = maxTeams * (Number(entryFee) || 0);
  const estimatedPrizePool = Math.max(0, estimatedCollection - (Number(societyCost) || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Informe o nome do campeonato.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateTournament(tournament.id, {
        name: name.trim(),
        description: description.trim() || null,
        sport_type: sportType,
        format,
        max_teams: Number(maxTeams),
        players_per_team: Number(playersPerTeam),
        start_date: startDate || null,
        end_date: endDate || null,
        entry_fee: Number(entryFee) || 0,
        society_cost: Number(societyCost) || 0,
        rules: rules.trim() || null,
        status,
      });

      if (res.success) {
        onClose();
        onTournamentUpdated?.();
      } else {
        toast.error(res.error || 'Erro ao atualizar campeonato.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await deleteTournament(tournament.id);
      if (res.success) {
        onClose();
        onTournamentDeleted?.();
      } else {
        toast.error(res.error || 'Erro ao excluir campeonato.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={isSubmitting || isDeleting ? () => {} : onClose}
        zIndexClass="z-[60]"
        maxWidth="max-w-2xl"
        title="Editar Campeonato"
        subtitle="Regras, limites, custos e configurações"
        badge="Admin"
        badgeColor="emerald"
        icon={
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setIsDeleteConfirmOpen(true)}
              disabled={isDeleting || isSubmitting}
              className="h-12 px-3.5 sm:px-4 rounded-2xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 shrink-0"
              aria-label="Excluir campeonato"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{isDeleting ? 'Excluindo...' : 'Excluir'}</span>
            </button>

            <div className="flex items-center gap-2 flex-1 justify-end">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting || isDeleting}
                className="h-12 px-4 sm:px-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="edit-tournament-form"
                disabled={isSubmitting || isDeleting}
                className="h-12 px-5 sm:px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg shadow-emerald-500/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSubmitting ? 'Salvando...' : 'Salvar'}</span>
              </button>
            </div>
          </div>
        }
      >
        <form id="edit-tournament-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Status */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Status Atual da Competição
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'registration_open', label: 'Abertas', dot: 'bg-emerald-500' },
                { id: 'registration_closed', label: 'Encerradas', dot: 'bg-amber-500' },
                { id: 'in_progress', label: 'Em Andamento', dot: 'bg-sky-500' },
                { id: 'finished', label: 'Finalizado', dot: 'bg-slate-400' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatus(s.id as TournamentStatus)}
                  className={`h-11 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    status === s.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Nome e Descrição */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Nome do Campeonato *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Descrição
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium resize-none"
              />
            </div>
          </div>

          {/* Modalidade e Formato */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Modalidade
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSportType('futebol')}
                  className={`h-11 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    sportType === 'futebol'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>⚽ Futebol</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSportType('volei')}
                  className={`h-11 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    sportType === 'volei'
                      ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-2 ring-amber-500/20'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>🏐 Vôlei</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Formato da Competição
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('knockout')}
                  className={`h-11 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    format === 'knockout'
                      ? 'border-amber-500 bg-amber-500/12 text-amber-600 dark:text-amber-400 ring-2 ring-amber-500/20'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                  <span>Mata-Mata</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('round_robin')}
                  className={`h-11 px-3 rounded-2xl border text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    format === 'round_robin'
                      ? 'border-sky-500 bg-sky-500/12 text-sky-600 dark:text-sky-400 ring-2 ring-sky-500/20'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Pontos Corridos</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quantidade de Equipes e Jogadores */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Máximo de Equipes *
                </label>
                <span className="text-[11px] font-bold text-emerald-500">
                  {format === 'round_robin' ? 'Pares e Ímpares' : 'Qualquer valor'}
                </span>
              </div>
              <div className="space-y-2">
                <input
                  type="number"
                  min={2}
                  max={32}
                  required
                  value={maxTeams}
                  onChange={(e) =>
                    setMaxTeams(Math.max(2, Math.min(32, Number(e.target.value) || 2)))
                  }
                  className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-black"
                />

                <div className="flex flex-wrap gap-1.5">
                  {[3, 4, 5, 6, 7, 8, 9, 10, 12, 16].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setMaxTeams(num)}
                      className={`min-w-[36px] h-9 px-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        maxTeams === num
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Jogadores por Equipe (Máx.)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={playersPerTeam}
                onChange={(e) => setPlayersPerTeam(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-black"
              />
            </div>
          </div>

          {/* Datas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Data de Início
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Data de Encerramento (Previsão)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>
          </div>

          {/* Configurações Financeiras */}
          <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <DollarSign className="w-4 h-4" />
              <span>Financeiro & Premiação</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Taxa de Inscrição por Time (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={entryFee}
                  onChange={(e) => setEntryFee(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Custo Total Society / Arena (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={societyCost}
                  onChange={(e) => setSocietyCost(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-emerald-500/20 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Total Arrecadado Est.:</span>
                <span className="font-black text-slate-900 dark:text-white text-sm">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    estimatedCollection
                  )}
                </span>
              </div>
              <div>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold block">
                  Premiação Líquida Est.:
                </span>
                <span className="font-black text-emerald-500 text-sm">
                  {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                    estimatedPrizePool
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Regulamento */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Regulamento e Informações Adicionais
            </label>
            <textarea
              rows={3}
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              placeholder="Regras disciplinares, critérios de desempate, horários e tolerância..."
              className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium resize-none"
            />
          </div>
        </form>
      </BottomSheet>

      <TournamentConfirmSheet
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        title="Excluir Campeonato?"
        description={`Todas as equipes, partidas e estatísticas de "${tournament.name}" serão apagadas permanentemente. Para confirmar, digite exatamente o nome do campeonato abaixo:`}
        confirmLabel="Excluir Permanentemente"
        tone="danger"
        inputLabel="Nome do campeonato"
        inputPlaceholder={tournament.name}
        requiredMatchText={tournament.name}
        onConfirm={confirmDelete}
      />
    </>
  );
};
