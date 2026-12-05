'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Calendar,
  Users,
  Plus,
  Search,
  ChevronRight,
  Crown,
  BarChart3,
  GitBranch,
  X,
  Clock,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLeague } from '@/context/LeagueContext';
import {
  fetchLeagueTournaments,
  formatTournamentStatus,
  formatTournamentFormat,
} from '@/lib/tournamentsHelper';
import { formatCurrency } from '@/lib/financeHelper';
import { AVAILABLE_TEAM_COLORS } from '@/lib/teamsHelper';
import { Tournament, TournamentStatus } from '@/types/database';
import { subscribeToTables } from '@/lib/realtime';
import { CreateTournamentModal } from './CreateTournamentModal';
import { TournamentDetailModal } from './TournamentDetailModal';

type FilterTab = 'all' | TournamentStatus;

const formatShortDate = (dateStr?: string | null) => {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const triggerHaptic = () => {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(12);
    } catch {
      // Ignora caso o navegador bloqueie vibração
    }
  }
};

export const TournamentListSection: React.FC = () => {
  const { user, isSuperAdmin } = useAuth();
  const { currentLeague, canManageLeague } = useLeague();

  const isAdmin =
    Boolean(isSuperAdmin) ||
    (currentLeague ? canManageLeague(currentLeague.id, currentLeague) : false);
  const isLeagueVolei = currentLeague?.sport_type === 'volei';

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterTab>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modais
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);

  const loadTournaments = useCallback(async (showSkeleton = true) => {
    if (!currentLeague?.id) return;
    if (showSkeleton) setIsLoading(true);
    try {
      const data = await fetchLeagueTournaments(currentLeague.id);
      setTournaments(data);
    } finally {
      setIsLoading(false);
    }
  }, [currentLeague?.id]);

  useEffect(() => {
    void loadTournaments(true);

    return subscribeToTables(
      'tournaments_realtime_sync',
      [{ table: 'tournaments' }, { table: 'tournament_teams' }],
      () => {
        void loadTournaments(false);
      }
    );
  }, [loadTournaments]);

  // Contagem por status
  const statusCounts = useMemo(() => {
    const counts = {
      all: tournaments.length,
      registration_open: 0,
      registration_closed: 0,
      in_progress: 0,
      finished: 0,
    };
    tournaments.forEach((t) => {
      if (t.status in counts) {
        counts[t.status] += 1;
      }
    });
    return counts;
  }, [tournaments]);

  // Opções de filtro (mantém a faixa organizada e sem quebrar linha)
  const filterOptions = useMemo(() => {
    const items: Array<{
      id: FilterTab;
      label: string;
      count: number;
      dotClass?: string;
      activeClass: string;
    }> = [
      {
        id: 'all',
        label: 'Todos',
        count: statusCounts.all,
        activeClass: 'bg-slate-900 dark:bg-white text-white dark:text-slate-900',
      },
      {
        id: 'registration_open',
        label: 'Inscrições Abertas',
        count: statusCounts.registration_open,
        dotClass: 'bg-emerald-500',
        activeClass: 'bg-emerald-500 text-white',
      },
      ...(statusCounts.registration_closed > 0
        ? [
            {
              id: 'registration_closed' as FilterTab,
              label: 'Encerradas',
              count: statusCounts.registration_closed,
              dotClass: 'bg-amber-500',
              activeClass: 'bg-amber-500 text-slate-950',
            },
          ]
        : []),
      {
        id: 'in_progress',
        label: 'Em Andamento',
        count: statusCounts.in_progress,
        dotClass: 'bg-sky-500',
        activeClass: 'bg-sky-600 text-white',
      },
      {
        id: 'finished',
        label: 'Finalizados',
        count: statusCounts.finished,
        dotClass: 'bg-slate-400',
        activeClass: 'bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-950',
      },
    ];
    return items;
  }, [statusCounts]);

  // Filtragem
  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      return (
        t.name.toLowerCase().includes(term) ||
        t.description?.toLowerCase().includes(term) ||
        t.rules?.toLowerCase().includes(term)
      );
    });
  }, [tournaments, statusFilter, searchTerm]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-4">
      {/* ═══════════════════════════════════════════════════════════════
          APP HEADER COMPACTO ESTILO MOBILE NATIVO
      ═══════════════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800/90 p-4 sm:p-5 shadow-xs">
        <div
          className={`pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full blur-2xl opacity-35 ${
            isLeagueVolei ? 'bg-amber-500/20' : 'bg-emerald-500/20'
          }`}
        />

        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl text-white flex items-center justify-center shadow-lg shrink-0 ${
                isLeagueVolei
                  ? 'bg-gradient-to-tr from-amber-500 to-orange-400 shadow-amber-500/25'
                  : 'bg-gradient-to-tr from-emerald-500 to-teal-400 shadow-emerald-500/25'
              }`}
            >
              <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                  Torneios
                </h3>
                {!isLoading && tournaments.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                    {tournaments.length}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                Competições • {currentLeague?.name}
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setIsCreateModalOpen(true);
              }}
              className={`h-11 px-3.5 sm:px-4 rounded-2xl text-white text-xs font-black shadow-lg transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                isLeagueVolei
                  ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/25'
                  : 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25'
              }`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Novo</span>
              <span className="hidden sm:inline">Novo Campeonato</span>
            </button>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          BUSCA & FILTROS HORIZONTAIS (SEM QUEBRA DE LINHA)
      ═══════════════════════════════════════════════════════════════ */}
      <div className="space-y-3">
        {/* Barra de Busca Nativa (44px touch height + botão limpar limpo) */}
        <div className="flex items-center gap-2.5 h-11 px-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs focus-within:ring-2 focus-within:ring-emerald-500/60 focus-within:border-emerald-500 transition-all">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Pesquisar campeonato..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Pesquisar campeonato"
            className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpar busca"
              className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Chips de Filtro com Scroll Horizontal Fluido e Pill Deslizante */}
        <div
          role="tablist"
          aria-label="Filtrar campeonatos por status"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar scrollbar-none snap-x snap-mandatory py-0.5"
        >
          {filterOptions.map((option) => {
            const isSelected = statusFilter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  triggerHaptic();
                  setStatusFilter(option.id);
                }}
                className={`relative shrink-0 snap-start min-h-[42px] px-3.5 py-2 rounded-2xl text-xs font-black whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors border ${
                  isSelected
                    ? 'border-transparent'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="tournamentFilterActivePill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className={`absolute inset-0 rounded-2xl shadow-sm ${option.activeClass}`}
                  />
                )}

                <span
                  className={`relative z-10 flex items-center gap-1.5 ${
                    isSelected ? 'text-inherit' : ''
                  }`}
                >
                  {option.dotClass && (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isSelected ? 'bg-current opacity-90' : option.dotClass
                      }`}
                    />
                  )}
                  <span
                    className={
                      isSelected && option.id === 'all'
                        ? 'text-white dark:text-slate-900'
                        : isSelected && option.id === 'registration_closed'
                        ? 'text-slate-950'
                        : isSelected && option.id === 'finished'
                        ? 'text-white dark:text-slate-950'
                        : isSelected
                        ? 'text-white'
                        : ''
                    }
                  >
                    {option.label}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-lg text-[10px] font-black tabular-nums leading-none ${
                      isSelected
                        ? 'bg-black/15 dark:bg-black/20 text-current'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {option.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          LISTA DE CAMPEONATOS
      ═══════════════════════════════════════════════════════════════ */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="h-6 w-24 rounded-full bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-800" />
              </div>
              <div className="space-y-2">
                <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-3.5 w-full rounded bg-slate-200 dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80" />
                <div className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80" />
                <div className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80" />
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : filteredTournaments.length === 0 ? (
        <div className="p-8 sm:p-12 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto shadow-xs">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-black text-slate-800 dark:text-slate-100">
              Nenhum campeonato encontrado
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              {searchTerm || statusFilter !== 'all'
                ? 'Nenhum torneio corresponde aos filtros aplicados no momento.'
                : 'Ainda não há torneios organizados nesta liga.'}
            </p>
          </div>
          {(searchTerm || statusFilter !== 'all') ? (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
              }}
              className="h-11 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <X className="w-4 h-4" />
              <span>Limpar filtros</span>
            </button>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="h-11 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg shadow-emerald-500/25 transition-all cursor-pointer inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Criar Primeiro Campeonato</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTournaments.map((t) => {
            const status = formatTournamentStatus(t.status);
            const format = formatTournamentFormat(t.format);
            const allTeams = t.teams || [];
            const approvedTeamsList = allTeams.filter(
              (team) => team.registration_status === 'approved'
            );
            const pendingCount = allTeams.filter(
              (team) => team.registration_status === 'pending'
            ).length;
            const approvedTeams = approvedTeamsList.length || t.teams_count || 0;
            const remainingTeams = Math.max(0, t.max_teams - approvedTeams);
            const progressPct = Math.min(
              100,
              Math.round((approvedTeams / Math.max(1, t.max_teams)) * 100)
            );
            const estimatedPrize = Math.max(
              0,
              t.max_teams * t.entry_fee - t.society_cost
            );
            const myTeam = user?.id
              ? allTeams.find((team) => team.coach_id === user.id) || null
              : null;
            const formattedStartDate = formatShortDate(t.start_date);
            const formattedEndDate = formatShortDate(t.end_date);

            const topStripeClass =
              t.status === 'registration_open'
                ? 'from-emerald-500 via-teal-400 to-emerald-500'
                : t.status === 'in_progress'
                ? 'from-sky-500 via-cyan-400 to-sky-500'
                : t.status === 'registration_closed'
                ? 'from-amber-500 via-orange-400 to-amber-500'
                : 'from-amber-400 via-yellow-300 to-amber-500';

            return (
              <motion.div
                key={t.id}
                role="button"
                tabIndex={0}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.15 }}
                onClick={() => {
                  triggerHaptic();
                  setSelectedTournamentId(t.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerHaptic();
                    setSelectedTournamentId(t.id);
                  }
                }}
                className="group relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500/45 shadow-sm hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between overflow-hidden text-left"
              >
                {/* Barra de acento superior */}
                <div className={`h-1 w-full bg-gradient-to-r ${topStripeClass}`} />

                <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-3.5">
                    {/* Linha 1: Status + Formato + Modalidade */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border whitespace-nowrap ${status.bg} ${status.text} ${status.border}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.dot} ${
                              t.status === 'registration_open' || t.status === 'in_progress'
                                ? 'animate-pulse'
                                : ''
                            }`}
                          />
                          <span>{status.label}</span>
                        </span>

                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 whitespace-nowrap">
                          {t.format === 'knockout' ? (
                            <GitBranch className="w-3 h-3 text-amber-500 shrink-0" />
                          ) : (
                            <BarChart3 className="w-3 h-3 text-sky-500 shrink-0" />
                          )}
                          <span>{format.label}</span>
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        <span>{t.sport_type === 'volei' ? '🏐' : '⚽'}</span>
                        <span>{t.sport_type === 'volei' ? 'Vôlei' : 'Futebol'}</span>
                      </span>
                    </div>

                    {/* Selos contextuais: Minha equipe ou Pendências do Admin */}
                    {(myTeam || (isAdmin && pendingCount > 0)) && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {myTeam && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Sua equipe: {myTeam.name}
                              {myTeam.registration_status === 'pending' ? ' (Pendente)' : ''}
                            </span>
                          </span>
                        )}
                        {isAdmin && pendingCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] font-black text-amber-600 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pendingCount} {pendingCount === 1 ? 'equipe pendente' : 'equipes pendentes'}
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Título, Data e Descrição */}
                    <div className="space-y-1.5">
                      <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {t.name}
                      </h4>

                      {formattedStartDate && (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>
                            {formattedStartDate}
                            {formattedEndDate ? ` até ${formattedEndDate}` : ''}
                          </span>
                        </div>
                      )}

                      {t.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium line-clamp-2 leading-relaxed">
                          {t.description}
                        </p>
                      )}
                    </div>

                    {/* Campeão Conquistado */}
                    {t.champion_team && (
                      <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-500/25 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-xs shrink-0 overflow-hidden">
                          {t.champion_team.badge_url ? (
                            <img
                              src={t.champion_team.badge_url}
                              alt={t.champion_team.name}
                              className="w-full h-full object-contain p-1 bg-slate-900"
                            />
                          ) : (
                            <Crown className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block">
                            Campeão Oficial
                          </span>
                          <span className="text-xs font-black text-slate-900 dark:text-white truncate block">
                            {t.champion_team.name}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Grade Compacta de Métricas do Campeonato */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Inscrição
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 block truncate">
                          {t.entry_fee > 0 ? formatCurrency(t.entry_fee) : 'Grátis'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                          Elenco
                        </span>
                        <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 block truncate">
                          Até {t.players_per_team}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                          Premiação
                        </span>
                        <span className="text-xs sm:text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block truncate">
                          {formatCurrency(estimatedPrize)}
                        </span>
                      </div>
                    </div>

                    {/* Progresso de Vagas + Escudos Inscritos */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Vagas de Equipes</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-900 dark:text-white font-black tabular-nums">
                            {approvedTeams} / {t.max_teams}
                          </span>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              remainingTeams === 0
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {remainingTeams === 0
                              ? 'Lotado'
                              : `${remainingTeams} ${remainingTeams === 1 ? 'livre' : 'livres'}`}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            remainingTeams === 0
                              ? 'bg-amber-500'
                              : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      {/* Mini stack de equipes confirmadas */}
                      {approvedTeamsList.length > 0 && (
                        <div className="flex items-center justify-between pt-0.5">
                          <div className="flex items-center -space-x-2">
                            {approvedTeamsList.slice(0, 5).map((team) => {
                              const colorOpt = AVAILABLE_TEAM_COLORS.find(
                                (c) => c.id === team.color
                              );
                              return (
                                <div
                                  key={team.id}
                                  title={team.name}
                                  className="w-6 h-6 rounded-full border-2 border-white dark:border-slate-900 bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden text-[10px] font-black shadow-xs"
                                  style={
                                    !team.badge_url && colorOpt
                                      ? { backgroundColor: `${colorOpt.hex}30`, color: colorOpt.hex }
                                      : undefined
                                  }
                                >
                                  {team.badge_url ? (
                                    <img
                                      src={team.badge_url}
                                      alt={team.name}
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <Shield className="w-3 h-3" />
                                  )}
                                </div>
                              );
                            })}
                            {approvedTeamsList.length > 5 && (
                              <div className="w-6 h-6 rounded-full border-2 border-white dark:border-slate-900 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[9px] font-black flex items-center justify-center">
                                +{approvedTeamsList.length - 5}
                              </div>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold text-slate-400 truncate max-w-[170px]">
                            {approvedTeamsList
                              .slice(0, 2)
                              .map((team) => team.name)
                              .join(', ')}
                            {approvedTeamsList.length > 2 ? '…' : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer CTA estilo App */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-slate-400 truncate">
                      {t.status === 'registration_open' && !myTeam && remainingTeams > 0
                        ? 'Toque para inscrever seu time'
                        : t.status === 'in_progress'
                        ? 'Acompanhar tabela e jogos'
                        : 'Abrir painel do torneio'}
                    </span>

                    <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-emerald-500 text-xs font-black text-slate-700 dark:text-slate-200 group-hover:text-white transition-colors shrink-0">
                      <span>
                        {t.status === 'registration_open' && !myTeam && remainingTeams > 0
                          ? 'Ver / Inscrever'
                          : 'Ver Detalhes'}
                      </span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modais */}
      {isCreateModalOpen && (
        <CreateTournamentModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onTournamentCreated={() => {
            setIsCreateModalOpen(false);
            void loadTournaments(false);
          }}
        />
      )}

      {selectedTournamentId && (
        <TournamentDetailModal
          isOpen={Boolean(selectedTournamentId)}
          onClose={() => setSelectedTournamentId(null)}
          tournamentId={selectedTournamentId}
          onTournamentUpdated={() => {
            void loadTournaments(false);
          }}
        />
      )}
    </div>
  );
};
