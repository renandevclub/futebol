'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Trash2,
  Search,
  Crown,
  Check,
  AlertCircle,
  Edit2,
  Save,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLeague } from '@/context/LeagueContext';
import {
  fetchLeagueMembersForSelection,
  addPlayerToTeam,
  removePlayerFromTeam,
  updatePlayerInTeam,
} from '@/lib/tournamentsHelper';
import {
  Tournament,
  TournamentTeam,
  TournamentTeamPlayer,
  Profile,
} from '@/types/database';
import { BottomSheet } from '@/components/BottomSheet';
import { TournamentConfirmSheet } from './TournamentConfirmSheet';
import { toast } from 'sonner';

interface ManageTournamentRosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  team: TournamentTeam;
  onRosterUpdated?: () => void;
}

export const ManageTournamentRosterModal: React.FC<ManageTournamentRosterModalProps> = ({
  isOpen,
  onClose,
  tournament,
  team,
  onRosterUpdated,
}) => {
  const { user, isSuperAdmin } = useAuth();
  const { currentLeague, canManageLeague } = useLeague();

  const isCoach = user?.id === team.coach_id;
  const isAdmin =
    Boolean(isSuperAdmin) ||
    (currentLeague ? canManageLeague(currentLeague.id, currentLeague) : false);
  const canManageSquad = isCoach || isAdmin;

  const [players, setPlayers] = useState<TournamentTeamPlayer[]>(team.players || []);
  const [leagueMembers, setLeagueMembers] = useState<Profile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [shirtNumber, setShirtNumber] = useState<string>('');
  const [position, setPosition] = useState<string>('');
  const [isCaptain, setIsCaptain] = useState<boolean>(false);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edição
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editNumber, setEditNumber] = useState<string>('');
  const [editPosition, setEditPosition] = useState<string>('');
  const [editIsCaptain, setEditIsCaptain] = useState<boolean>(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Remoção
  const [playerToRemove, setPlayerToRemove] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const startEditPlayer = (p: TournamentTeamPlayer) => {
    setEditingPlayerId(p.id);
    setEditNumber(p.number ? String(p.number) : '');
    setEditPosition(p.position || '');
    setEditIsCaptain(Boolean(p.is_captain));
  };

  const handleSaveEditPlayer = async (pId: string) => {
    setIsSavingEdit(true);
    try {
      const res = await updatePlayerInTeam(pId, {
        number: editNumber ? Number(editNumber) : null,
        position: editPosition.trim() || null,
        is_captain: editIsCaptain,
      });

      if (res.success) {
        setPlayers((prev) =>
          prev.map((pl) =>
            pl.id === pId
              ? {
                  ...pl,
                  number: editNumber ? Number(editNumber) : null,
                  position: editPosition.trim() || null,
                  is_captain: editIsCaptain,
                }
              : pl
          )
        );
        setEditingPlayerId(null);
        onRosterUpdated?.();
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !currentLeague?.id) return;
    const loadMembers = async () => {
      setIsLoadingMembers(true);
      const members = await fetchLeagueMembersForSelection(currentLeague.id);
      setLeagueMembers(members);
      setIsLoadingMembers(false);
    };
    void loadMembers();
  }, [isOpen, currentLeague?.id]);

  useEffect(() => {
    setPlayers(team.players || []);
  }, [team.players]);

  const maxPlayers = tournament.players_per_team;
  const currentCount = players.length;
  const isFull = currentCount >= maxPlayers;

  const availableMembers = useMemo(() => {
    const existingUserIds = new Set(players.map((p) => p.user_id));
    return leagueMembers.filter((m) => {
      if (existingUserIds.has(m.id)) return false;
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      return (
        m.nome?.toLowerCase().includes(term) ||
        m.apelido?.toLowerCase().includes(term) ||
        m.whatsapp?.toLowerCase().includes(term)
      );
    });
  }, [leagueMembers, players, searchTerm]);

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Selecione um jogador da lista.');
      return;
    }

    if (isFull) {
      toast.error(`O limite máximo de ${maxPlayers} jogadores já foi atingido.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await addPlayerToTeam({
        tournament_id: tournament.id,
        tournament_team_id: team.id,
        user_id: selectedUserId,
        number: shirtNumber ? Number(shirtNumber) : undefined,
        position: position.trim() || undefined,
        is_captain: isCaptain,
      });

      if (res.success) {
        setSelectedUserId('');
        setShirtNumber('');
        setPosition('');
        setIsCaptain(false);
        setSearchTerm('');
        onRosterUpdated?.();
      } else {
        toast.error(res.error || 'Erro ao adicionar jogador.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmRemovePlayer = async () => {
    if (!playerToRemove) return;
    const res = await removePlayerFromTeam(playerToRemove.id);
    if (res.success) {
      setPlayers((prev) => prev.filter((p) => p.id !== playerToRemove.id));
      onRosterUpdated?.();
    } else {
      toast.error(res.error || 'Erro ao remover jogador.');
    }
  };

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={onClose}
        zIndexClass="z-[60]"
        maxWidth="max-w-2xl"
        title={`Elenco: ${team.name}`}
        subtitle={`Técnico: ${team.coach?.nome || 'Responsável'} • ${currentCount}/${maxPlayers} atletas`}
        icon={
          <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
            <Users className="w-5 h-5" />
          </div>
        }
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto h-12 px-6 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              Fechar
            </button>
          </div>
        }
      >
        {!canManageSquad && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              Apenas o técnico oficial ({team.coach?.nome}) ou administradores podem alterar este elenco.
            </span>
          </div>
        )}

        {canManageSquad && !isFull && (
          <form
            onSubmit={handleAddPlayer}
            className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-emerald-500" />
              <span>Inscrever Jogador no Elenco</span>
            </h4>

            {/* Busca rápida de membros */}
            <div className="flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Filtrar atleta da liga por nome ou apelido..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Limpar filtro de atleta"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Membro da Liga * {isLoadingMembers ? '(Carregando...)' : `(${availableMembers.length} disponíveis)`}
                </label>
                <select
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Selecione um jogador da liga...</option>
                  {availableMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome} {m.apelido ? `(${m.apelido})` : ''} - {m.posicao || 'Jogador'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Nº da Camisa (Opcional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  placeholder="Ex: 10"
                  value={shirtNumber}
                  onChange={(e) => setShirtNumber(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Posição no Time (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Atacante, Goleiro..."
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300 min-h-[36px]">
                <input
                  type="checkbox"
                  checked={isCaptain}
                  onChange={(e) => setIsCaptain(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                />
                <span className="flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5 text-amber-500" />
                  Definir como Capitão
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting || !selectedUserId}
                className="h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isSubmitting ? 'Adicionando...' : '+ Adicionar ao Time'}
              </button>
            </div>
          </form>
        )}

        {isFull && canManageSquad && (
          <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-700 dark:text-sky-300 font-bold flex items-center justify-center gap-2">
            <Check className="w-4 h-4" />
            <span>Elenco completo! Limite máximo de {maxPlayers} jogadores atingido.</span>
          </div>
        )}

        {/* Lista do Elenco */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Jogadores Inscritos ({players.length})
            </h4>
            <span className="text-xs font-bold text-slate-400">
              Vagas restantes: {Math.max(0, maxPlayers - players.length)}
            </span>
          </div>

          {players.length === 0 ? (
            <div className="p-8 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 space-y-2">
              <Users className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-xs font-bold">Nenhum jogador cadastrado no elenco ainda.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {players.map((p) => {
                const isTeamCoach = p.user_id === team.coach_id;
                const isEditing = editingPlayerId === p.id;

                if (isEditing) {
                  return (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-2xl bg-emerald-500/5 border-2 border-emerald-500/40 space-y-3 col-span-1 sm:col-span-2 shadow-sm"
                    >
                      <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
                        <span>Editando: {p.user?.nome || 'Jogador'}</span>
                        <span className="text-[10px] text-emerald-500 font-bold">
                          Camisa & Posição
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">
                            Nº Camisa
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={99}
                            value={editNumber}
                            onChange={(e) => setEditNumber(e.target.value)}
                            placeholder="Ex: 10"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">
                            Posição
                          </label>
                          <input
                            type="text"
                            value={editPosition}
                            onChange={(e) => setEditPosition(e.target.value)}
                            placeholder="Ex: Atacante, Levantador"
                            className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                          />
                        </div>
                        <div className="flex items-center sm:items-end pb-1">
                          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
                            <input
                              type="checkbox"
                              checked={editIsCaptain}
                              onChange={(e) => setEditIsCaptain(e.target.checked)}
                              className="w-4 h-4 rounded text-emerald-500"
                            />
                            <span>Capitão da Equipe</span>
                          </label>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingPlayerId(null)}
                          disabled={isSavingEdit}
                          className="h-10 px-3.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditPlayer(p.id)}
                          disabled={isSavingEdit}
                          className="h-10 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingEdit ? 'Salvando...' : 'Salvar'}</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2.5 shadow-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center font-black text-sm text-slate-700 dark:text-slate-200 shrink-0 overflow-hidden border border-slate-200 dark:border-slate-600">
                        {p.user?.avatar_url ? (
                          <img
                            src={p.user.avatar_url}
                            alt={p.user.nome}
                            className="w-full h-full object-cover"
                          />
                        ) : p.number ? (
                          <span>#{p.number}</span>
                        ) : (
                          <span>⚽</span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                            {p.user?.nome || 'Jogador'}
                          </span>
                          {p.is_captain && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-black flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5" /> Cap
                            </span>
                          )}
                          {isTeamCoach && (
                            <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-black">
                              Técnico
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">
                          {p.position || p.user?.posicao || 'Atleta'}{' '}
                          {p.number ? `• Camisa #${p.number}` : ''}
                        </p>
                      </div>
                    </div>

                    {canManageSquad && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditPlayer(p)}
                          aria-label={`Editar ${p.user?.nome || 'jogador'}`}
                          title="Editar jogador (número, posição, capitão)"
                          className="w-10 h-10 rounded-xl text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPlayerToRemove({
                              id: p.id,
                              name: p.user?.nome || 'o jogador',
                            })
                          }
                          aria-label={`Remover ${p.user?.nome || 'jogador'}`}
                          title="Remover jogador do time"
                          className="w-10 h-10 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </BottomSheet>

      <TournamentConfirmSheet
        isOpen={Boolean(playerToRemove)}
        onClose={() => setPlayerToRemove(null)}
        title="Remover do elenco?"
        description={`Deseja remover "${playerToRemove?.name || 'o jogador'}" do elenco de ${team.name}?`}
        confirmLabel="Remover"
        tone="danger"
        onConfirm={confirmRemovePlayer}
      />
    </>
  );
};
