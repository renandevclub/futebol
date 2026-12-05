'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ArrowLeft,
  Trophy,
  Calendar,
  DollarSign,
  Users,
  Shield,
  Sparkles,
  Play,
  UserPlus,
  Crown,
  Settings,
  Edit2,
  RotateCcw,
  FileText,
  BarChart3,
  GitBranch,
  Check,
  MapPin,
  Clock,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLeague } from '@/context/LeagueContext';
import {
  fetchTournamentDetails,
  fetchTournamentTeams,
  fetchTournamentMatches,
  calculateTournamentFinancialSummary,
  calculateTournamentStandings,
  approveTournamentTeam,
  rejectTournamentTeam,
  updateTeamPaymentStatus,
  generateRoundRobinFixtures,
  generateKnockoutFixtures,
  updateTournament,
  resetTournamentMatch,
  declareTournamentChampion,
  formatTournamentStatus,
  formatTournamentFormat,
} from '@/lib/tournamentsHelper';
import { formatCurrency } from '@/lib/financeHelper';
import { AVAILABLE_TEAM_COLORS } from '@/lib/teamsHelper';
import {
  Tournament,
  TournamentTeam,
  TournamentMatch,
  TournamentStandingRow,
  TournamentFinancialSummary,
  TournamentTeamPaymentStatus,
} from '@/types/database';
import { RegisterTournamentTeamModal } from './RegisterTournamentTeamModal';
import { ManageTournamentRosterModal } from './ManageTournamentRosterModal';
import { TournamentMatchResultModal } from './TournamentMatchResultModal';
import { TournamentChampionModal } from './TournamentChampionModal';
import { EditTournamentModal } from './EditTournamentModal';
import { EditTournamentTeamModal } from './EditTournamentTeamModal';
import { TournamentConfirmSheet } from './TournamentConfirmSheet';
import { subscribeToTables } from '@/lib/realtime';
import { toast } from 'sonner';

interface TournamentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  onTournamentUpdated?: () => void;
}

type DetailTab = 'overview' | 'bracket' | 'matches' | 'teams' | 'finance';

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'emerald' | 'amber' | 'danger' | 'blue';
  inputLabel?: string;
  inputPlaceholder?: string;
  onConfirm: (inputValue: string) => Promise<void> | void;
}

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
      // Ignora
    }
  }
};

export const TournamentDetailModal: React.FC<TournamentDetailModalProps> = ({
  isOpen,
  onClose,
  tournamentId,
  onTournamentUpdated,
}) => {
  const { user, isSuperAdmin } = useAuth();
  const { currentLeague, canManageLeague } = useLeague();

  const isAdmin =
    Boolean(isSuperAdmin) ||
    (currentLeague ? canManageLeague(currentLeague.id, currentLeague) : false);

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [teams, setTeams] = useState<TournamentTeam[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [selectedPhaseFilter, setSelectedPhaseFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  // Modais Secundários
  const [isRegisterTeamOpen, setIsRegisterTeamOpen] = useState(false);
  const [isAdminRegisterTeamOpen, setIsAdminRegisterTeamOpen] = useState(false);
  const [teamToEdit, setTeamToEdit] = useState<TournamentTeam | null>(null);
  const [isEditTournamentOpen, setIsEditTournamentOpen] = useState(false);
  const [rosterModalTeam, setRosterModalTeam] = useState<TournamentTeam | null>(null);
  const [matchResultToEdit, setMatchResultToEdit] = useState<TournamentMatch | null>(null);
  const [isChampionModalOpen, setIsChampionModalOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);

  const hasNestedModalOpen = Boolean(
    isRegisterTeamOpen ||
      isAdminRegisterTeamOpen ||
      teamToEdit ||
      isEditTournamentOpen ||
      rosterModalTeam ||
      matchResultToEdit ||
      isChampionModalOpen ||
      confirmState
  );

  // Travar scroll da página quando aberto
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      document.body.style.overflow = prevOverflow === 'hidden' ? '' : prevOverflow;
    };
  }, [isOpen]);

  // Fechar com ESC apenas se nenhum modal interno estiver aberto
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hasNestedModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, hasNestedModalOpen, onClose]);

  const loadData = useCallback(
    async (showLoader = true) => {
      if (!tournamentId) return;
      if (showLoader) setIsLoading(true);
      try {
        const [tData, teamsData, matchesData] = await Promise.all([
          fetchTournamentDetails(tournamentId),
          fetchTournamentTeams(tournamentId),
          fetchTournamentMatches(tournamentId),
        ]);
        setTournament(tData);
        setTeams(teamsData);
        setMatches(matchesData);
      } finally {
        setIsLoading(false);
      }
    },
    [tournamentId]
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedPhaseFilter('all');
      void loadData(true);

      return subscribeToTables(
        `tournament_detail_${tournamentId}`,
        [
          { table: 'tournaments' },
          { table: 'tournament_teams' },
          { table: 'tournament_team_players' },
          { table: 'tournament_matches' },
        ],
        () => {
          void loadData(false);
        }
      );
    }
  }, [isOpen, tournamentId, loadData]);

  const financialSummary: TournamentFinancialSummary = useMemo(() => {
    if (!tournament) {
      return {
        teams_count: 0,
        entry_fee_per_team: 0,
        total_collected: 0,
        society_cost: 0,
        prize_pool: 0,
        paid_amount: 0,
        pending_amount: 0,
        net_balance: 0,
      };
    }
    return calculateTournamentFinancialSummary(tournament, teams);
  }, [tournament, teams]);

  const standings: TournamentStandingRow[] = useMemo(() => {
    if (!tournament || tournament.format !== 'round_robin') return [];
    return calculateTournamentStandings(teams, matches);
  }, [tournament, teams, matches]);

  const matchesByPhase = useMemo(() => {
    const map: Record<string, TournamentMatch[]> = {};
    matches.forEach((m) => {
      const phaseKey = m.phase || 'Geral';
      if (!map[phaseKey]) map[phaseKey] = [];
      map[phaseKey].push(m);
    });
    return map;
  }, [matches]);

  const phaseKeys = useMemo(() => Object.keys(matchesByPhase), [matchesByPhase]);

  const visiblePhaseEntries = useMemo(() => {
    if (selectedPhaseFilter === 'all' || !matchesByPhase[selectedPhaseFilter]) {
      return Object.entries(matchesByPhase);
    }
    return [[selectedPhaseFilter, matchesByPhase[selectedPhaseFilter]] as [string, TournamentMatch[]]];
  }, [matchesByPhase, selectedPhaseFilter]);

  const userTeam = useMemo(() => {
    if (!user?.id) return null;
    return teams.find((t) => t.coach_id === user.id) || null;
  }, [teams, user?.id]);

  const isRegistrationOpen = tournament?.status === 'registration_open';
  const approvedTeamsCount = teams.filter((t) => t.registration_status === 'approved').length;
  const isFull = tournament ? approvedTeamsCount >= tournament.max_teams : false;

  // Ações de Admin
  const handleApproveTeam = async (teamId: string) => {
    if (!user?.id) return;
    const res = await approveTournamentTeam(teamId, user.id);
    if (res.success) {
      void loadData(false);
      onTournamentUpdated?.();
    }
  };

  const handleRejectTeam = (team: TournamentTeam) => {
    setConfirmState({
      title: `Recusar ${team.name}?`,
      description: 'A equipe será marcada como recusada neste campeonato.',
      confirmLabel: 'Recusar Equipe',
      tone: 'danger',
      inputLabel: 'Motivo da recusa (opcional)',
      inputPlaceholder: 'Ex: Limite de equipes atingido ou pendência...',
      onConfirm: async (reason) => {
        const res = await rejectTournamentTeam(team.id, reason.trim() || undefined);
        if (res.success) {
          void loadData(false);
          onTournamentUpdated?.();
        }
      },
    });
  };

  const handleGenerateFixtures = () => {
    if (!tournament || !currentLeague) return;
    const approved = teams.filter((t) => t.registration_status === 'approved');
    if (approved.length < 2) {
      toast.error('É necessário ter pelo menos 2 equipes aprovadas para gerar as partidas.');
      return;
    }

    setConfirmState({
      title: matches.length === 0 ? 'Gerar Tabela Oficial?' : 'Regenerar Jogos?',
      description: `Serão gerados os confrontos no formato ${
        tournament.format === 'round_robin' ? 'Pontos Corridos' : 'Mata-Mata'
      } com ${approved.length} equipes aprovadas.`,
      confirmLabel: matches.length === 0 ? 'Gerar Jogos' : 'Regenerar',
      tone: 'emerald',
      onConfirm: async () => {
        if (tournament.format === 'round_robin') {
          const res = await generateRoundRobinFixtures(tournament.id, currentLeague.id, teams);
          if (res.success) {
            void loadData(false);
            setActiveTab('matches');
            onTournamentUpdated?.();
          }
        } else {
          const res = await generateKnockoutFixtures(tournament.id, currentLeague.id, teams);
          if (res.success) {
            void loadData(false);
            setActiveTab('bracket');
            onTournamentUpdated?.();
          }
        }
      },
    });
  };

  const handleCloseRegistrations = async () => {
    if (!tournament) return;
    const res = await updateTournament(tournament.id, { status: 'registration_closed' });
    if (res.success) {
      void loadData(false);
      onTournamentUpdated?.();
    }
  };

  const handleOpenRegistrations = async () => {
    if (!tournament) return;
    const res = await updateTournament(tournament.id, { status: 'registration_open' });
    if (res.success) {
      void loadData(false);
      onTournamentUpdated?.();
    }
  };

  const handleFinishTournament = () => {
    if (!tournament) return;
    setConfirmState({
      title: 'Finalizar Campeonato?',
      description: `Deseja marcar "${tournament.name}" como Finalizado?`,
      confirmLabel: 'Finalizar',
      tone: 'amber',
      onConfirm: async () => {
        const res = await updateTournament(tournament.id, { status: 'finished' });
        if (res.success) {
          void loadData(false);
          onTournamentUpdated?.();
        }
      },
    });
  };

  const handleCrownLeaderChampion = () => {
    if (!tournament || standings.length === 0) return;
    const leader = standings[0];
    const runnerUp = standings[1] || null;
    setConfirmState({
      title: 'Consagrar Campeão Oficial?',
      description: `Confirmar "${leader.team_name}" como Campeão${
        runnerUp ? ` e "${runnerUp.team_name}" como Vice-Campeão` : ''
      } de "${tournament.name}"? O campeonato será marcado como finalizado.`,
      confirmLabel: 'Consagrar Campeão',
      tone: 'amber',
      onConfirm: async () => {
        const res = await declareTournamentChampion(
          tournament.id,
          leader.team_id,
          runnerUp?.team_id || null
        );
        if (res.success) {
          void loadData(false);
          onTournamentUpdated?.();
        }
      },
    });
  };

  const handleResetMatch = (m: TournamentMatch) => {
    setConfirmState({
      title: 'Resetar Partida?',
      description: `O placar de "${m.home_team?.name || 'Time 1'} × ${
        m.away_team?.name || 'Time 2'
      }" será zerado e o jogo voltará para o status Agendada.`,
      confirmLabel: 'Resetar Placar',
      tone: 'amber',
      onConfirm: async () => {
        const res = await resetTournamentMatch(m.id);
        if (res.success) {
          void loadData(false);
          onTournamentUpdated?.();
        }
      },
    });
  };

  const handleUpdatePayment = async (teamId: string, newStatus: TournamentTeamPaymentStatus) => {
    const res = await updateTeamPaymentStatus(teamId, newStatus);
    if (res.success) {
      void loadData(false);
    }
  };

  if (!isOpen) return null;

  const statusBadge = tournament ? formatTournamentStatus(tournament.status) : null;
  const formatInfo = tournament ? formatTournamentFormat(tournament.format) : null;
  const startDateFormatted = formatShortDate(tournament?.start_date);
  const endDateFormatted = formatShortDate(tournament?.end_date);

  const tabs: Array<{
    id: DetailTab;
    mobileLabel: string;
    desktopLabel: string;
    badgeCount?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'overview',
      mobileLabel: 'Resumo',
      desktopLabel: 'Visão Geral',
      icon: <FileText className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'bracket',
      mobileLabel: tournament?.format === 'round_robin' ? 'Tabela' : 'Chaves',
      desktopLabel: tournament?.format === 'round_robin' ? 'Classificação' : 'Chaveamento',
      icon:
        tournament?.format === 'round_robin' ? (
          <BarChart3 className="w-4 h-4 shrink-0" />
        ) : (
          <GitBranch className="w-4 h-4 shrink-0" />
        ),
    },
    {
      id: 'matches',
      mobileLabel: 'Jogos',
      desktopLabel: `Partidas (${matches.length})`,
      badgeCount: matches.length > 0 ? matches.length : undefined,
      icon: <Calendar className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'teams',
      mobileLabel: 'Times',
      desktopLabel: `Equipes (${teams.length})`,
      badgeCount: teams.length > 0 ? teams.length : undefined,
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'finance',
      mobileLabel: 'Caixa',
      desktopLabel: 'Financeiro',
      icon: <DollarSign className="w-4 h-4 shrink-0" />,
    },
  ];

  const showRegisterStickyCta = Boolean(tournament && isRegistrationOpen && !userTeam && !isFull);
  const showGenerateFixturesStickyCta = Boolean(
    tournament && isAdmin && matches.length === 0 && !showRegisterStickyCta
  );

  const renderTeamShield = (
    badgeUrl?: string | null,
    colorId?: string | null,
    name?: string,
    sizeClass = 'w-6 h-6 rounded-lg'
  ) => {
    const colorOpt = AVAILABLE_TEAM_COLORS.find((c) => c.id === colorId);
    return (
      <div
        className={`${sizeClass} bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden`}
        style={
          !badgeUrl && colorOpt
            ? { backgroundColor: `${colorOpt.hex}20`, borderColor: `${colorOpt.hex}50` }
            : undefined
        }
      >
        {badgeUrl ? (
          <img src={badgeUrl} alt={name || 'Escudo'} className="w-full h-full object-contain p-0.5" />
        ) : (
          <Shield
            className="w-3.5 h-3.5"
            style={colorOpt ? { color: colorOpt.hex } : undefined}
          />
        )}
      </div>
    );
  };

  return (
    <>
      <AnimatePresence>
        <div
          key="tournament-detail-backdrop"
          className="fixed inset-0 z-50 flex flex-col sm:items-center sm:justify-center sm:p-4 bg-slate-950/75 backdrop-blur-md"
        >
          {/* Clique fora no desktop fecha */}
          <div
            className="hidden sm:block fixed inset-0"
            aria-hidden="true"
            onClick={onClose}
          />

          <motion.div
            key="tournament-detail-modal-card"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={tournament?.name || 'Detalhes do campeonato'}
            tabIndex={-1}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full h-dvh sm:h-auto sm:max-h-[90dvh] sm:max-w-4xl bg-slate-50 dark:bg-slate-950 sm:bg-white dark:sm:bg-slate-900 sm:border sm:border-slate-200 dark:sm:border-slate-800 rounded-none sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col outline-none"
          >
            {/* ═══════════════════════════════════════════════════════════
                APP BAR NATIVA FIXA NO TOPO
            ═══════════════════════════════════════════════════════════ */}
            <div className="pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 shrink-0">
              <div className="px-3 sm:px-6 h-16 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {/* Voltar no Mobile */}
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      onClose();
                    }}
                    aria-label="Voltar para lista de torneios"
                    className="sm:hidden w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  {/* Ícone no Desktop */}
                  <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white leading-tight truncate">
                      {tournament?.name || 'Carregando torneio...'}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                      {tournament?.league?.name || currentLeague?.name}
                      {tournament
                        ? ` • ${approvedTeamsCount}/${tournament.max_teams} equipes`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin && tournament && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setIsEditTournamentOpen(true);
                      }}
                      className="w-11 h-11 sm:w-auto sm:px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      aria-label="Editar configurações do campeonato"
                      title="Editar configurações do campeonato"
                    >
                      <Settings className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span className="hidden sm:inline">Editar</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar janela"
                    className="hidden sm:flex w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Barra de Abas (5 Colunas 100% Visíveis no Mobile) */}
              <div
                role="tablist"
                aria-label="Seções do campeonato"
                className="grid grid-cols-5 sm:flex sm:items-center sm:px-6 sm:gap-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-950/60"
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        triggerHaptic();
                        setActiveTab(tab.id);
                      }}
                      className={`relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-h-[52px] sm:min-h-[46px] px-1 sm:px-3.5 py-1.5 font-black transition-colors cursor-pointer ${
                        isActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <div className="relative flex items-center justify-center">
                        {tab.icon}
                        {tab.badgeCount !== undefined && (
                          <span className="sm:hidden -top-1.5 -right-2.5 absolute min-w-[15px] h-[15px] px-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[9px] font-black flex items-center justify-center leading-none">
                            {tab.badgeCount}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] sm:hidden leading-none truncate max-w-full">
                        {tab.mobileLabel}
                      </span>
                      <span className="hidden sm:inline text-xs whitespace-nowrap">
                        {tab.desktopLabel}
                      </span>

                      {isActive && (
                        <motion.span
                          layoutId="tournamentDetailTabIndicator"
                          transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                          className="absolute bottom-0 inset-x-2 sm:inset-x-1 h-0.5 rounded-full bg-emerald-500"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════
                CONTEÚDO PRINCIPAL ROLÁVEL
            ═══════════════════════════════════════════════════════════ */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
              {isLoading && !tournament ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-24 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
                    <div className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
                    <div className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
                    <div className="h-20 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800" />
                  </div>
                </div>
              ) : !tournament ? (
                <div className="p-8 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                    Campeonato não encontrado.
                  </p>
                </div>
              ) : (
                <>
                  {/* ═══ ABA 1: VISÃO GERAL / RESUMO ═══ */}
                  {activeTab === 'overview' && (
                    <div className="space-y-4 sm:space-y-5">
                      {/* Hero Card de Identidade do Torneio */}
                      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {statusBadge && (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
                              <span>{statusBadge.label}</span>
                            </span>
                          )}
                          {formatInfo && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {tournament.format === 'knockout' ? (
                                <GitBranch className="w-3 h-3 text-amber-500" />
                              ) : (
                                <BarChart3 className="w-3 h-3 text-sky-500" />
                              )}
                              <span>{formatInfo.label}</span>
                            </span>
                          )}
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {tournament.sport_type === 'volei' ? '🏐 Vôlei' : '⚽ Futebol'}
                          </span>
                        </div>

                        {startDateFormatted && (
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                            <Calendar className="w-4 h-4 text-emerald-500 shrink-0" />
                            <span>
                              Período: {startDateFormatted}
                              {endDateFormatted ? ` até ${endDateFormatted}` : ''}
                            </span>
                          </div>
                        )}

                        {/* Barra de vagas */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-500 dark:text-slate-400">
                              Vagas preenchidas
                            </span>
                            <span className="text-slate-900 dark:text-white font-black tabular-nums">
                              {approvedTeamsCount} / {tournament.max_teams} times
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (approvedTeamsCount / Math.max(1, tournament.max_teams)) * 100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Campeão Consagrado */}
                        {tournament.champion_team && (
                          <button
                            type="button"
                            onClick={() => setIsChampionModalOpen(true)}
                            className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-yellow-500/5 border border-amber-500/30 flex items-center justify-between gap-3 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                                <Trophy className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-500 block">
                                  Campeão Consagrado
                                </span>
                                <span className="text-sm font-black text-slate-900 dark:text-white truncate block">
                                  {tournament.champion_team.name}
                                </span>
                              </div>
                            </div>
                            <span className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-[11px] font-black shrink-0">
                              Celebrar
                            </span>
                          </button>
                        )}

                        {/* Card de Acesso Rápido da Equipe do Usuário */}
                        {userTeam && (
                          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {renderTeamShield(
                                userTeam.badge_url,
                                userTeam.color,
                                userTeam.name,
                                'w-9 h-9 rounded-xl'
                              )}
                              <div className="min-w-0">
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                                  Sua Equipe ({userTeam.registration_status === 'approved' ? 'Aprovada' : userTeam.registration_status === 'pending' ? 'Pendente' : 'Recusada'})
                                </span>
                                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate block">
                                  {userTeam.name}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setRosterModalTeam(userTeam)}
                              className="h-10 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shrink-0 cursor-pointer"
                            >
                              Elenco
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Cards de Métricas Principais */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                            Premiação Líquida
                          </span>
                          <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(financialSummary.prize_pool)}
                          </span>
                        </div>

                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                            Inscrição / Time
                          </span>
                          <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {tournament.entry_fee > 0
                              ? formatCurrency(tournament.entry_fee)
                              : 'Grátis'}
                          </span>
                        </div>

                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                            Equipes Confirmadas
                          </span>
                          <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {approvedTeamsCount} / {tournament.max_teams}
                          </span>
                        </div>

                        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                            Elenco Máximo
                          </span>
                          <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {tournament.players_per_team} atletas
                          </span>
                        </div>
                      </div>

                      {/* Descrição */}
                      {tournament.description && (
                        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1.5">
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            Sobre o Campeonato
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium whitespace-pre-line leading-relaxed">
                            {tournament.description}
                          </p>
                        </div>
                      )}

                      {/* Regulamento */}
                      {tournament.rules && (
                        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1.5">
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Shield className="w-4 h-4 text-sky-500" />
                            <span>Regulamento & Critérios</span>
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium whitespace-pre-line leading-relaxed">
                            {tournament.rules}
                          </p>
                        </div>
                      )}

                      {/* Painel Administrativo */}
                      {isAdmin && (
                        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Crown className="w-4 h-4 text-amber-500" />
                            <span>Controle do Administrador</span>
                          </h4>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {isRegistrationOpen ? (
                              <button
                                type="button"
                                onClick={handleCloseRegistrations}
                                className="h-11 px-4 rounded-2xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-black cursor-pointer transition-colors"
                              >
                                Encerrar Inscrições
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleOpenRegistrations}
                                className="h-11 px-4 rounded-2xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-black cursor-pointer transition-colors"
                              >
                                Reabrir Inscrições
                              </button>
                            )}

                            {matches.length === 0 && (
                              <button
                                type="button"
                                onClick={handleGenerateFixtures}
                                className="h-11 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 transition-all"
                              >
                                <Play className="w-3.5 h-3.5" />
                                <span>Gerar Chaveamento / Rodadas</span>
                              </button>
                            )}

                            {tournament.format === 'round_robin' &&
                              standings.length > 0 &&
                              !tournament.champion_team_id && (
                                <button
                                  type="button"
                                  onClick={handleCrownLeaderChampion}
                                  className="h-11 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black cursor-pointer shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5 transition-all"
                                >
                                  <Trophy className="w-3.5 h-3.5" />
                                  <span>Consagrar Líder ({standings[0].team_name})</span>
                                </button>
                              )}

                            {tournament.status !== 'finished' && (
                              <button
                                type="button"
                                onClick={handleFinishTournament}
                                className="h-11 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-black cursor-pointer transition-colors"
                              >
                                Finalizar Campeonato
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ═══ ABA 2: CLASSIFICAÇÃO / CHAVEAMENTO ═══ */}
                  {activeTab === 'bracket' && (
                    <div className="space-y-5">
                      {tournament.format === 'round_robin' ? (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                              Classificação Geral
                            </h3>
                            <span className="text-[11px] text-slate-400 font-bold">
                              PTS &gt; V &gt; SG &gt; GP
                            </span>
                          </div>

                          {approvedTeamsCount % 2 !== 0 && approvedTeamsCount > 1 && (
                            <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-start gap-2.5">
                              <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-sky-500" />
                              <span>
                                <strong>Número ímpar ({approvedTeamsCount} equipes):</strong> Cada equipe folga exatamente 1 vez por turno.
                              </span>
                            </div>
                          )}

                          {standings.length === 0 ? (
                            <div className="p-8 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 space-y-2">
                              <BarChart3 className="w-9 h-9 mx-auto opacity-40" />
                              <p className="text-xs font-bold">
                                Nenhuma equipe aprovada para exibir na tabela.
                              </p>
                            </div>
                          ) : (
                            <div className="overflow-x-auto no-scrollbar rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 font-black uppercase text-[10px]">
                                  <tr>
                                    <th className="py-3 pl-3 pr-1.5 text-center w-9 sticky left-0 bg-slate-100 dark:bg-slate-800 z-10">
                                      #
                                    </th>
                                    <th className="py-3 px-2 min-w-[125px] sticky left-9 bg-slate-100 dark:bg-slate-800 z-10">
                                      Equipe
                                    </th>
                                    <th className="py-3 px-2.5 text-center text-emerald-600 dark:text-emerald-400">
                                      PTS
                                    </th>
                                    <th className="py-3 px-2 text-center">J</th>
                                    <th className="py-3 px-2 text-center">V</th>
                                    <th className="py-3 px-2 text-center">SG</th>
                                    <th className="py-3 px-2 text-center">E</th>
                                    <th className="py-3 px-2 text-center">D</th>
                                    <th className="py-3 px-2 text-center">GP</th>
                                    <th className="py-3 px-2 text-center">GC</th>
                                    <th className="py-3 px-3 text-center">Últimos</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-bold">
                                  {standings.map((row, idx) => (
                                    <tr
                                      key={row.team_id || `standing-${idx}`}
                                      className={`transition-colors ${
                                        idx === 0
                                          ? 'bg-amber-500/[0.06]'
                                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                      }`}
                                    >
                                      <td className="py-3 pl-3 pr-1.5 text-center sticky left-0 bg-white dark:bg-slate-900">
                                        <span
                                          className={`w-6 h-6 rounded-lg text-[11px] font-black inline-flex items-center justify-center ${
                                            idx === 0
                                              ? 'bg-amber-500 text-slate-950 shadow-xs'
                                              : idx === 1
                                              ? 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-white'
                                              : 'text-slate-500'
                                          }`}
                                        >
                                          {idx + 1}
                                        </span>
                                      </td>
                                      <td className="py-3 px-2 sticky left-9 bg-white dark:bg-slate-900 max-w-[155px]">
                                        <div className="flex items-center gap-2 min-w-0">
                                          {renderTeamShield(
                                            row.team_badge,
                                            row.team_color,
                                            row.team_name,
                                            'w-6 h-6 rounded-lg'
                                          )}
                                          <span className="text-slate-900 dark:text-white font-extrabold truncate">
                                            {row.team_name}
                                          </span>
                                        </div>
                                      </td>
                                      <td className="py-3 px-2.5 text-center text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {row.points}
                                      </td>
                                      <td className="py-3 px-2 text-center text-slate-600 dark:text-slate-300 tabular-nums">
                                        {row.played}
                                      </td>
                                      <td className="py-3 px-2 text-center text-emerald-600 dark:text-emerald-400 tabular-nums">
                                        {row.won}
                                      </td>
                                      <td className="py-3 px-2 text-center font-black text-slate-700 dark:text-slate-200 tabular-nums">
                                        {row.goal_diff > 0 ? `+${row.goal_diff}` : row.goal_diff}
                                      </td>
                                      <td className="py-3 px-2 text-center text-slate-500 tabular-nums">
                                        {row.drawn}
                                      </td>
                                      <td className="py-3 px-2 text-center text-rose-500 tabular-nums">
                                        {row.lost}
                                      </td>
                                      <td className="py-3 px-2 text-center text-slate-500 tabular-nums">
                                        {row.goals_for}
                                      </td>
                                      <td className="py-3 px-2 text-center text-slate-500 tabular-nums">
                                        {row.goals_against}
                                      </td>
                                      <td className="py-3 px-3 text-center">
                                        <div className="flex items-center justify-center gap-1">
                                          {row.form.length === 0 ? (
                                            <span className="text-slate-300 dark:text-slate-600">-</span>
                                          ) : (
                                            row.form.map((res, i) => (
                                              <span
                                                key={i}
                                                className={`w-4 h-4 rounded-full text-[9px] font-black inline-flex items-center justify-center text-white ${
                                                  res === 'W'
                                                    ? 'bg-emerald-500'
                                                    : res === 'D'
                                                    ? 'bg-slate-400'
                                                    : 'bg-rose-500'
                                                }`}
                                              >
                                                {res === 'W' ? 'V' : res === 'D' ? 'E' : 'D'}
                                              </span>
                                            ))
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* CHAVEAMENTO MATA-MATA */
                        <div className="space-y-4">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                              Chaveamento Eliminatório
                            </h3>
                            <span className="text-[11px] text-slate-400 font-bold">
                              Vencedor avança automaticamente
                            </span>
                          </div>

                          {phaseKeys.length > 1 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                              <button
                                type="button"
                                onClick={() => setSelectedPhaseFilter('all')}
                                className={`h-9 px-3 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                                  selectedPhaseFilter === 'all'
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                                }`}
                              >
                                Todas as Fases
                              </button>
                              {phaseKeys.map((pName) => (
                                <button
                                  key={pName}
                                  type="button"
                                  onClick={() => setSelectedPhaseFilter(pName)}
                                  className={`h-9 px-3 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                                    selectedPhaseFilter === pName
                                      ? 'bg-emerald-500 text-white'
                                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                                  }`}
                                >
                                  {pName}
                                </button>
                              ))}
                            </div>
                          )}

                          {matches.length === 0 ? (
                            <div className="p-8 sm:p-10 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 space-y-3">
                              <Trophy className="w-10 h-10 mx-auto opacity-35 text-amber-500" />
                              <h4 className="text-sm font-black text-slate-700 dark:text-slate-300">
                                Chaveamento ainda não gerado
                              </h4>
                              <p className="text-xs max-w-sm mx-auto">
                                Aguardando a confirmação das equipes inscritas pelo organizador para iniciar o mata-mata.
                              </p>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={handleGenerateFixtures}
                                  className="h-11 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md cursor-pointer transition-all"
                                >
                                  Gerar Chaveamento Oficial
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                              {visiblePhaseEntries.map(([phaseName, phaseMatches], phaseIdx) => (
                                <div
                                  key={phaseName || `phase-${phaseIdx}`}
                                  className="space-y-3"
                                >
                                  <div className="px-3.5 py-2 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                                    <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                      {phaseName}
                                    </span>
                                    <span className="text-[10px] font-black text-slate-500 dark:text-slate-400">
                                      {phaseMatches.length}{' '}
                                      {phaseMatches.length === 1 ? 'jogo' : 'jogos'}
                                    </span>
                                  </div>

                                  <div className="space-y-3">
                                    {phaseMatches.map((m, mIdx) => {
                                      const isHomeWinner =
                                        Boolean(m.winner_team_id) &&
                                        m.winner_team_id === m.home_team_id;
                                      const isAwayWinner =
                                        Boolean(m.winner_team_id) &&
                                        m.winner_team_id === m.away_team_id;
                                      const hasPenalties =
                                        m.penalty_home_score != null &&
                                        m.penalty_away_score != null;

                                      return (
                                        <div
                                          key={m.id || `pmatch-${mIdx}`}
                                          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2"
                                        >
                                          {/* Mandante */}
                                          <div
                                            className={`flex items-center justify-between p-2 rounded-xl transition-colors ${
                                              isHomeWinner
                                                ? 'bg-emerald-500/12 border border-emerald-500/25 font-black'
                                                : 'font-bold'
                                            }`}
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              {renderTeamShield(
                                                m.home_team?.badge_url,
                                                m.home_team?.color,
                                                m.home_team?.name
                                              )}
                                              <span className="text-xs text-slate-900 dark:text-white truncate">
                                                {m.home_team?.name || 'A definir'}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1 ml-2 shrink-0">
                                              <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                                                {m.status === 'finished' ? m.home_score : '-'}
                                              </span>
                                              {hasPenalties && (
                                                <span className="text-[10px] font-black text-amber-500">
                                                  ({m.penalty_home_score})
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          {/* Visitante */}
                                          <div
                                            className={`flex items-center justify-between p-2 rounded-xl transition-colors ${
                                              isAwayWinner
                                                ? 'bg-emerald-500/12 border border-emerald-500/25 font-black'
                                                : 'font-bold'
                                            }`}
                                          >
                                            <div className="flex items-center gap-2 min-w-0">
                                              {renderTeamShield(
                                                m.away_team?.badge_url,
                                                m.away_team?.color,
                                                m.away_team?.name
                                              )}
                                              <span className="text-xs text-slate-900 dark:text-white truncate">
                                                {m.away_team?.name || 'A definir'}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-1 ml-2 shrink-0">
                                              <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                                                {m.status === 'finished' ? m.away_score : '-'}
                                              </span>
                                              {hasPenalties && (
                                                <span className="text-[10px] font-black text-amber-500">
                                                  ({m.penalty_away_score})
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          {/* Rodapé do confronto */}
                                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                                            <span
                                              className={`font-bold ${
                                                m.status === 'in_progress'
                                                  ? 'text-rose-500'
                                                  : m.status === 'finished'
                                                  ? 'text-emerald-500'
                                                  : 'text-slate-400'
                                              }`}
                                            >
                                              {m.status === 'finished'
                                                ? 'Encerrada'
                                                : m.status === 'in_progress'
                                                ? '● Ao Vivo'
                                                : 'Agendada'}
                                            </span>

                                            {isAdmin && (
                                              <div className="flex items-center gap-1.5">
                                                {m.status === 'finished' && (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleResetMatch(m)}
                                                    className="h-9 px-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-bold cursor-pointer flex items-center gap-1"
                                                    title="Resetar partida eliminatória"
                                                  >
                                                    <RotateCcw className="w-3 h-3" />
                                                    <span>Resetar</span>
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() => setMatchResultToEdit(m)}
                                                  className="h-9 px-3 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-xs font-black cursor-pointer"
                                                >
                                                  Placar
                                                </button>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ═══ ABA 3: TODAS AS PARTIDAS ═══ */}
                  {activeTab === 'matches' && (
                    <div className="space-y-4 sm:space-y-5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                          Calendário de Jogos
                        </h3>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={handleGenerateFixtures}
                            className="h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black cursor-pointer transition-colors"
                          >
                            {matches.length === 0 ? 'Gerar Jogos' : 'Regenerar Jogos'}
                          </button>
                        )}
                      </div>

                      {phaseKeys.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPhaseFilter('all')}
                            className={`h-9 px-3 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                              selectedPhaseFilter === 'all'
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                            }`}
                          >
                            Todas ({matches.length})
                          </button>
                          {phaseKeys.map((pName) => (
                            <button
                              key={pName}
                              type="button"
                              onClick={() => setSelectedPhaseFilter(pName)}
                              className={`h-9 px-3 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                                selectedPhaseFilter === pName
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500'
                              }`}
                            >
                              {pName}
                            </button>
                          ))}
                        </div>
                      )}

                      {matches.length === 0 ? (
                        <div className="p-8 sm:p-10 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 space-y-3">
                          <Calendar className="w-10 h-10 mx-auto opacity-35 text-emerald-500" />
                          <h4 className="text-sm font-black text-slate-700 dark:text-slate-300">
                            Nenhuma partida cadastrada ainda
                          </h4>
                          <p className="text-xs max-w-sm mx-auto">
                            O organizador poderá gerar os confrontos assim que as inscrições estiverem confirmadas.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {visiblePhaseEntries.map(([phaseName, phaseMatches], pIdx) => {
                            const approvedTeams = teams.filter(
                              (t) => t.registration_status === 'approved'
                            );
                            const isOddRoundRobin =
                              tournament.format === 'round_robin' &&
                              approvedTeams.length % 2 !== 0;
                            const playingIds = new Set(
                              phaseMatches.flatMap((m) => [m.home_team_id, m.away_team_id])
                            );
                            const restingTeam = isOddRoundRobin
                              ? approvedTeams.find((t) => !playingIds.has(t.id))
                              : null;

                            return (
                              <div
                                key={phaseName || `phase-all-${pIdx}`}
                                className="space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-2">
                                    <div className="h-4 w-1 bg-emerald-500 rounded-full" />
                                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                                      {phaseName}
                                    </h4>
                                  </div>
                                  {restingTeam && (
                                    <span className="px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-400 text-[11px] font-black flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 shrink-0" />
                                      <span>Folga: {restingTeam.name}</span>
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {phaseMatches.map((m, mIdx) => {
                                    const hasPenalties =
                                      m.penalty_home_score != null &&
                                      m.penalty_away_score != null;

                                    return (
                                      <div
                                        key={m.id || `match-all-${mIdx}`}
                                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                                      >
                                        <div className="flex items-center justify-between text-[11px]">
                                          <span className="font-bold text-slate-400">{m.phase}</span>
                                          <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                              m.status === 'finished'
                                                ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                                : m.status === 'in_progress'
                                                ? 'bg-rose-500/12 text-rose-500 animate-pulse'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                            }`}
                                          >
                                            {m.status === 'finished'
                                              ? 'Finalizada'
                                              : m.status === 'in_progress'
                                              ? 'Ao Vivo'
                                              : 'Agendada'}
                                          </span>
                                        </div>

                                        {/* Confronto & Placar */}
                                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                                          <div className="flex items-center justify-end gap-2 min-w-0">
                                            <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate text-right">
                                              {m.home_team?.name || 'A definir'}
                                            </span>
                                            {renderTeamShield(
                                              m.home_team?.badge_url,
                                              m.home_team?.color,
                                              m.home_team?.name,
                                              'w-7 h-7 rounded-xl'
                                            )}
                                          </div>

                                          <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-center min-w-[60px]">
                                            <div className="font-black text-sm sm:text-base text-slate-900 dark:text-white tabular-nums leading-none">
                                              {m.status === 'finished'
                                                ? `${m.home_score} × ${m.away_score}`
                                                : 'VS'}
                                            </div>
                                            {hasPenalties && (
                                              <div className="text-[10px] font-black text-amber-500 mt-0.5 leading-none">
                                                ({m.penalty_home_score}–{m.penalty_away_score} pên)
                                              </div>
                                            )}
                                          </div>

                                          <div className="flex items-center gap-2 min-w-0">
                                            {renderTeamShield(
                                              m.away_team?.badge_url,
                                              m.away_team?.color,
                                              m.away_team?.name,
                                              'w-7 h-7 rounded-xl'
                                            )}
                                            <span className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate text-left">
                                              {m.away_team?.name || 'A definir'}
                                            </span>
                                          </div>
                                        </div>

                                        {(m.match_date || m.location) && (
                                          <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400 font-medium">
                                            {m.match_date && (
                                              <span className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {formatShortDate(m.match_date)}
                                                {m.match_time ? ` ${m.match_time.slice(0, 5)}h` : ''}
                                              </span>
                                            )}
                                            {m.location && (
                                              <span className="flex items-center gap-1 truncate">
                                                <MapPin className="w-3 h-3 shrink-0" />
                                                <span className="truncate">{m.location}</span>
                                              </span>
                                            )}
                                          </div>
                                        )}

                                        {isAdmin && (
                                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                                            {m.status === 'finished' && (
                                              <button
                                                type="button"
                                                onClick={() => handleResetMatch(m)}
                                                className="h-10 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                                              >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                                <span>Resetar</span>
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => setMatchResultToEdit(m)}
                                              className="h-10 px-3.5 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-black transition-colors cursor-pointer"
                                            >
                                              Editar Súmula & Placar
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ═══ ABA 4: EQUIPES & ELENCOS ═══ */}
                  {activeTab === 'teams' && (
                    <div className="space-y-4 sm:space-y-5">
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wider">
                            Equipes Cadastradas ({teams.length})
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            Cada equipe é gerida pelo seu técnico responsável.
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setIsAdminRegisterTeamOpen(true)}
                              className="h-11 px-3.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black shadow-sm flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Inscrever Equipe (Admin)</span>
                            </button>
                          )}

                          {isRegistrationOpen && !userTeam && !isFull && (
                            <button
                              type="button"
                              onClick={() => setIsRegisterTeamOpen(true)}
                              className="h-11 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md shadow-emerald-500/20 flex items-center gap-1.5 cursor-pointer transition-all"
                            >
                              <UserPlus className="w-4 h-4" />
                              <span>Inscrever Minha Equipe</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {teams.length === 0 ? (
                        <div className="p-8 sm:p-10 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 space-y-3">
                          <Shield className="w-10 h-10 mx-auto opacity-35 text-emerald-500" />
                          <h4 className="text-sm font-black text-slate-700 dark:text-slate-300">
                            Nenhuma equipe inscrita ainda
                          </h4>
                          <p className="text-xs max-w-sm mx-auto">
                            Membros da liga podem inscrever seus times enquanto as inscrições estiverem abertas.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {teams.map((t, tIdx) => {
                            const isCoachOfThisTeam = user?.id === t.coach_id;
                            const canManageRoster = isCoachOfThisTeam || isAdmin;
                            const colorOpt = AVAILABLE_TEAM_COLORS.find((c) => c.id === t.color);
                            const squadCount = t.players_count || 0;
                            const squadPct = Math.min(
                              100,
                              Math.round(
                                (squadCount / Math.max(1, tournament.players_per_team)) * 100
                              )
                            );

                            return (
                              <div
                                key={t.id || `team-card-${tIdx}`}
                                className="relative p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3.5 overflow-hidden"
                              >
                                <div
                                  className="absolute left-0 top-0 bottom-0 w-1.5"
                                  style={{ backgroundColor: colorOpt?.hex || '#10b981' }}
                                />

                                <div className="flex items-start justify-between gap-3 pl-1">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {renderTeamShield(
                                      t.badge_url,
                                      t.color,
                                      t.name,
                                      'w-12 h-12 rounded-2xl'
                                    )}
                                    <div className="min-w-0">
                                      <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                        {t.name}
                                      </h4>
                                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                                        Técnico: <strong>{t.coach?.nome || 'Responsável'}</strong>
                                      </p>
                                    </div>
                                  </div>

                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                      t.registration_status === 'approved'
                                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                                        : t.registration_status === 'pending'
                                        ? 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25'
                                        : 'bg-rose-500/12 text-rose-500 border border-rose-500/25'
                                    }`}
                                  >
                                    {t.registration_status === 'approved'
                                      ? 'Aprovada'
                                      : t.registration_status === 'pending'
                                      ? 'Pendente'
                                      : 'Recusada'}
                                  </span>
                                </div>

                                {/* Elenco & Pagamento */}
                                <div className="bg-slate-50 dark:bg-slate-950/70 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800/80 space-y-2">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-500 dark:text-slate-400 font-semibold">
                                      Elenco:{' '}
                                      <strong className="text-slate-900 dark:text-white">
                                        {squadCount} / {tournament.players_per_team} atletas
                                      </strong>
                                    </span>
                                    <span
                                      className={`font-black ${
                                        t.payment_status === 'paid'
                                          ? 'text-emerald-500'
                                          : 'text-amber-500'
                                      }`}
                                    >
                                      {t.payment_status === 'paid' ? 'Pago' : 'Pgto Pendente'}
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                                      style={{ width: `${squadPct}%` }}
                                    />
                                  </div>
                                </div>

                                {/* Ações da Equipe */}
                                <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-2 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => setRosterModalTeam(t)}
                                      className="h-10 px-3.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 text-sky-600 dark:text-sky-400 text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5"
                                    >
                                      <Users className="w-3.5 h-3.5" />
                                      <span>{canManageRoster ? 'Gerenciar Elenco' : 'Ver Elenco'}</span>
                                    </button>

                                    {isAdmin && (
                                      <button
                                        type="button"
                                        onClick={() => setTeamToEdit(t)}
                                        className="h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                                      >
                                        <Edit2 className="w-3.5 h-3.5 text-sky-500" />
                                        <span>Editar</span>
                                      </button>
                                    )}
                                  </div>

                                  {isAdmin && t.registration_status === 'pending' && (
                                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                                      <button
                                        type="button"
                                        onClick={() => handleApproveTeam(t.id)}
                                        className="flex-1 sm:flex-none h-10 px-3.5 rounded-xl bg-emerald-500 text-white text-xs font-black shadow-xs hover:bg-emerald-600 transition-colors cursor-pointer"
                                      >
                                        Aprovar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRejectTeam(t)}
                                        className="flex-1 sm:flex-none h-10 px-3.5 rounded-xl bg-rose-500/12 text-rose-500 hover:bg-rose-500/20 text-xs font-bold transition-colors cursor-pointer"
                                      >
                                        Recusar
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ═══ ABA 5: FINANCEIRO & PREMIAÇÃO ═══ */}
                  {activeTab === 'finance' && (
                    <div className="space-y-5">
                      {/* Balanço Financeiro */}
                      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                            <DollarSign className="w-5 h-5" />
                            <h4 className="text-sm font-black uppercase tracking-wider">
                              Balanço & Premiação
                            </h4>
                          </div>
                          <span className="text-[11px] text-slate-400 font-bold">
                            Cálculo automático
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                              Arrecadado ({financialSummary.teams_count})
                            </span>
                            <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                              {formatCurrency(financialSummary.total_collected)}
                            </span>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                              Custo Society
                            </span>
                            <span className="text-base sm:text-lg font-black text-rose-500">
                              {formatCurrency(financialSummary.society_cost)}
                            </span>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/25">
                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">
                              Premiação Líquida
                            </span>
                            <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(financialSummary.prize_pool)}
                            </span>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                              Efetivamente Pago
                            </span>
                            <span className="text-base sm:text-lg font-black text-sky-500">
                              {formatCurrency(financialSummary.paid_amount)}
                            </span>
                          </div>
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400 bg-emerald-500/5 p-3 rounded-2xl border border-emerald-500/15 flex items-start gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>
                            <strong>Fórmula:</strong> ({financialSummary.teams_count} times ×{' '}
                            {formatCurrency(financialSummary.entry_fee_per_team)}) −{' '}
                            {formatCurrency(financialSummary.society_cost)} ={' '}
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(financialSummary.prize_pool)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Pagamentos por Equipe: Cards no Mobile, Tabela no Desktop */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          Pagamentos das Equipes ({teams.length})
                        </h4>

                        {teams.length === 0 ? (
                          <div className="p-8 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-400">
                            Nenhuma equipe inscrita até o momento.
                          </div>
                        ) : (
                          <>
                            {/* Mobile Cards */}
                            <div className="space-y-2.5 sm:hidden">
                              {teams.map((t, tIdx) => (
                                <div
                                  key={t.id || `mobile-pay-${tIdx}`}
                                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      {renderTeamShield(
                                        t.badge_url,
                                        t.color,
                                        t.name,
                                        'w-9 h-9 rounded-xl'
                                      )}
                                      <div className="min-w-0">
                                        <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                          {t.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                          {t.coach?.nome || 'Responsável'} •{' '}
                                          {formatCurrency(tournament.entry_fee || 0)}
                                        </p>
                                      </div>
                                    </div>

                                    <span
                                      className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                        t.payment_status === 'paid'
                                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                                          : 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25'
                                      }`}
                                    >
                                      {t.payment_status === 'paid' ? 'Pago' : 'Pendente'}
                                    </span>
                                  </div>

                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdatePayment(
                                          t.id,
                                          t.payment_status === 'paid' ? 'pending' : 'paid'
                                        )
                                      }
                                      className={`w-full h-11 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                                        t.payment_status === 'paid'
                                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                          : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm'
                                      }`}
                                    >
                                      <Check className="w-4 h-4" />
                                      <span>
                                        {t.payment_status === 'paid'
                                          ? 'Marcar como Pendente'
                                          : 'Confirmar Pagamento'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-black uppercase text-[10px]">
                                  <tr>
                                    <th className="py-3 px-4">Equipe</th>
                                    <th className="py-3 px-3">Técnico / Responsável</th>
                                    <th className="py-3 px-3">Valor</th>
                                    <th className="py-3 px-3 text-center">Status</th>
                                    {isAdmin && <th className="py-3 px-3 text-center">Ações</th>}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-bold">
                                  {teams.map((t, tIdx) => (
                                    <tr
                                      key={t.id || `team-payment-${tIdx}`}
                                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                    >
                                      <td className="py-3 px-4 text-slate-900 dark:text-white font-black">
                                        {t.name}
                                      </td>
                                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                                        {t.coach?.nome || 'Responsável'}
                                      </td>
                                      <td className="py-3 px-3 text-slate-900 dark:text-white font-black">
                                        {formatCurrency(tournament.entry_fee || 0)}
                                      </td>
                                      <td className="py-3 px-3 text-center">
                                        <span
                                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                                            t.payment_status === 'paid'
                                              ? 'bg-emerald-500/12 text-emerald-500 border border-emerald-500/20'
                                              : 'bg-amber-500/12 text-amber-500 border border-amber-500/20'
                                          }`}
                                        >
                                          {t.payment_status === 'paid' ? 'Pago' : 'Pendente'}
                                        </span>
                                      </td>
                                      {isAdmin && (
                                        <td className="py-3 px-3 text-center">
                                          {t.payment_status === 'paid' ? (
                                            <button
                                              type="button"
                                              onClick={() => handleUpdatePayment(t.id, 'pending')}
                                              className="text-[11px] font-bold text-slate-400 hover:text-amber-500 cursor-pointer transition-colors"
                                            >
                                              Marcar Pendente
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => handleUpdatePayment(t.id, 'paid')}
                                              className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer transition-colors"
                                            >
                                              Confirmar Pago
                                            </button>
                                          )}
                                        </td>
                                      )}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ═══════════════════════════════════════════════════════════
                STICKY BOTTOM ACTION BAR (MOBILE APP CTA)
            ═══════════════════════════════════════════════════════════ */}
            {(showRegisterStickyCta || showGenerateFixturesStickyCta) && tournament && (
              <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe shrink-0 flex items-center justify-between gap-3">
                {showRegisterStickyCta ? (
                  <>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                        Inscrição por Equipe
                      </span>
                      <span className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400">
                        {tournament.entry_fee > 0
                          ? formatCurrency(tournament.entry_fee)
                          : 'Gratuita'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setIsRegisterTeamOpen(true);
                      }}
                      className="h-12 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/25 flex items-center gap-2 cursor-pointer shrink-0 transition-all"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Inscrever Equipe</span>
                    </button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                        Equipes Aprovadas
                      </span>
                      <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                        {approvedTeamsCount} / {tournament.max_teams} prontas
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        handleGenerateFixtures();
                      }}
                      className="h-12 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-500/25 flex items-center gap-2 cursor-pointer shrink-0 transition-all"
                    >
                      <Play className="w-4 h-4" />
                      <span>Gerar Jogos</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </AnimatePresence>

      {/* Modais Aninhados */}
      {isRegisterTeamOpen && tournament && (
        <RegisterTournamentTeamModal
          key={`reg-team-modal-${tournament.id}`}
          isOpen={isRegisterTeamOpen}
          onClose={() => setIsRegisterTeamOpen(false)}
          tournament={tournament}
          onTeamRegistered={() => {
            setIsRegisterTeamOpen(false);
            void loadData(false);
            onTournamentUpdated?.();
          }}
        />
      )}

      {isAdminRegisterTeamOpen && tournament && (
        <RegisterTournamentTeamModal
          key={`admin-reg-team-modal-${tournament.id}`}
          isOpen={isAdminRegisterTeamOpen}
          onClose={() => setIsAdminRegisterTeamOpen(false)}
          tournament={tournament}
          isAdminMode={true}
          onTeamRegistered={() => {
            setIsAdminRegisterTeamOpen(false);
            void loadData(false);
            onTournamentUpdated?.();
          }}
        />
      )}

      {teamToEdit && tournament && (
        <EditTournamentTeamModal
          key={`edit-team-modal-${teamToEdit.id}`}
          isOpen={Boolean(teamToEdit)}
          onClose={() => setTeamToEdit(null)}
          tournament={tournament}
          team={teamToEdit}
          onTeamUpdated={() => {
            setTeamToEdit(null);
            void loadData(false);
            onTournamentUpdated?.();
          }}
          onTeamRemoved={() => {
            setTeamToEdit(null);
            void loadData(false);
            onTournamentUpdated?.();
          }}
        />
      )}

      {isEditTournamentOpen && tournament && (
        <EditTournamentModal
          key={`edit-tournament-modal-${tournament.id}`}
          isOpen={isEditTournamentOpen}
          onClose={() => setIsEditTournamentOpen(false)}
          tournament={tournament}
          onTournamentUpdated={() => {
            setIsEditTournamentOpen(false);
            void loadData(false);
            onTournamentUpdated?.();
          }}
          onTournamentDeleted={() => {
            setIsEditTournamentOpen(false);
            onClose();
            onTournamentUpdated?.();
          }}
        />
      )}

      {rosterModalTeam && tournament && (
        <ManageTournamentRosterModal
          key={`roster-modal-${rosterModalTeam.id}`}
          isOpen={Boolean(rosterModalTeam)}
          onClose={() => setRosterModalTeam(null)}
          tournament={tournament}
          team={rosterModalTeam}
          onRosterUpdated={() => {
            void loadData(false);
            onTournamentUpdated?.();
          }}
        />
      )}

      {matchResultToEdit && tournament && (
        <TournamentMatchResultModal
          key={`match-result-modal-${matchResultToEdit.id}`}
          isOpen={Boolean(matchResultToEdit)}
          onClose={() => setMatchResultToEdit(null)}
          match={matchResultToEdit}
          isKnockout={tournament.format === 'knockout'}
          onMatchSaved={() => {
            setMatchResultToEdit(null);
            void loadData(false);
            onTournamentUpdated?.();
          }}
        />
      )}

      {isChampionModalOpen && tournament && (
        <TournamentChampionModal
          key={`champion-modal-${tournament.id}`}
          isOpen={isChampionModalOpen}
          onClose={() => setIsChampionModalOpen(false)}
          tournament={tournament}
          championTeam={tournament.champion_team}
          runnerUpTeam={tournament.runner_up_team}
          prizeAmount={financialSummary.prize_pool}
        />
      )}

      {confirmState && (
        <TournamentConfirmSheet
          isOpen={Boolean(confirmState)}
          onClose={() => setConfirmState(null)}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          inputLabel={confirmState.inputLabel}
          inputPlaceholder={confirmState.inputPlaceholder}
          onConfirm={confirmState.onConfirm}
        />
      )}
    </>
  );
};
