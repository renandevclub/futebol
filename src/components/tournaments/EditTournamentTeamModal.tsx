'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Trash2, Save, Upload, Check } from 'lucide-react';
import {
  updateTournamentTeam,
  deleteTournamentTeam,
  fetchLeagueMembersForSelection,
} from '@/lib/tournamentsHelper';
import { AVAILABLE_TEAM_COLORS, validatePngFile } from '@/lib/teamsHelper';
import {
  Tournament,
  TournamentTeam,
  TournamentTeamRegistrationStatus,
  TournamentTeamPaymentStatus,
  Profile,
} from '@/types/database';
import { BottomSheet } from '@/components/BottomSheet';
import { TournamentConfirmSheet } from './TournamentConfirmSheet';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

interface EditTournamentTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: TournamentTeam;
  tournament?: Tournament;
  leagueId?: string;
  onTeamUpdated?: () => void;
  onTeamDeleted?: () => void;
  onTeamRemoved?: () => void;
}

export const EditTournamentTeamModal: React.FC<EditTournamentTeamModalProps> = ({
  isOpen,
  onClose,
  team,
  tournament,
  leagueId,
  onTeamUpdated,
  onTeamDeleted,
  onTeamRemoved,
}) => {
  const actualLeagueId = tournament?.league_id || leagueId || '';
  const [name, setName] = useState(team.name);
  const [selectedColorId, setSelectedColorId] = useState(team.color || 'blue');
  const [badgePreviewUrl, setBadgePreviewUrl] = useState<string | null>(team.badge_url || null);
  const [badgeFile, setBadgeFile] = useState<File | null>(null);
  const [coachId, setCoachId] = useState<string>(team.coach_id);
  const [regStatus, setRegStatus] = useState<TournamentTeamRegistrationStatus>(
    team.registration_status
  );
  const [payStatus, setPayStatus] = useState<TournamentTeamPaymentStatus>(team.payment_status);
  const [payAmount, setPayAmount] = useState<number>(team.payment_amount || 0);

  const [leagueMembers, setLeagueMembers] = useState<Profile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  useEffect(() => {
    if (team) {
      setName(team.name);
      setSelectedColorId(team.color || 'blue');
      setBadgePreviewUrl(team.badge_url || null);
      setCoachId(team.coach_id);
      setRegStatus(team.registration_status);
      setPayStatus(team.payment_status);
      setPayAmount(team.payment_amount || 0);
    }
  }, [team]);

  useEffect(() => {
    if (isOpen && actualLeagueId) {
      void fetchLeagueMembersForSelection(actualLeagueId).then(setLeagueMembers);
    }
  }, [isOpen, actualLeagueId]);

  const handleBadgeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = await validatePngFile(file);
    if (!validation.valid) {
      toast.error(validation.error || 'Arquivo de escudo inválido. Apenas PNG é aceito.');
      return;
    }

    setBadgeFile(file);
    const objectUrl = URL.createObjectURL(file);
    setBadgePreviewUrl(objectUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Informe o nome da equipe.');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalBadgeUrl = badgePreviewUrl;

      if (badgeFile) {
        setIsUploading(true);
        const fileExt = 'png';
        const filePath = `team-badges/badge_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 9)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, badgeFile, { upsert: true });

        if (!uploadError) {
          const { data: publicUrlData } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);
          finalBadgeUrl = publicUrlData.publicUrl;
        }
        setIsUploading(false);
      }

      const res = await updateTournamentTeam(team.id, {
        name: name.trim(),
        badge_url: finalBadgeUrl,
        color: selectedColorId,
        coach_id: coachId,
        registration_status: regStatus,
        payment_status: payStatus,
        payment_amount: Number(payAmount) || 0,
        approved_at:
          regStatus === 'approved' ? team.approved_at || new Date().toISOString() : null,
      });

      if (res.success) {
        onClose();
        onTeamUpdated?.();
      } else {
        toast.error(res.error || 'Erro ao atualizar equipe.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await deleteTournamentTeam(team.id);
      if (res.success) {
        onClose();
        onTeamDeleted?.();
        onTeamRemoved?.();
      } else {
        toast.error(res.error || 'Erro ao remover equipe.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <BottomSheet
        isOpen={isOpen}
        onClose={isSubmitting || isDeleting || isUploading ? () => {} : onClose}
        zIndexClass="z-[60]"
        maxWidth="max-w-lg"
        title="Editar Equipe"
        subtitle="Dados, técnico, aprovação e pagamento"
        badge="Admin"
        badgeColor="emerald"
        icon={
          <div className="w-10 h-10 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setIsDeleteConfirmOpen(true)}
              disabled={isDeleting || isSubmitting}
              className="h-12 px-3.5 sm:px-4 rounded-2xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50 shrink-0"
              aria-label="Remover equipe"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">
                {isDeleting ? 'Removendo...' : 'Remover'}
              </span>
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
                form="edit-tournament-team-form"
                disabled={isSubmitting || isDeleting || isUploading}
                className="h-12 px-5 sm:px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg shadow-emerald-500/25 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSubmitting ? 'Salvando...' : 'Salvar'}</span>
              </button>
            </div>
          </div>
        }
      >
        <form id="edit-tournament-team-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Nome */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Nome da Equipe *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-black"
            />
          </div>

          {/* Escudo */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Escudo / Emblema (PNG)
            </label>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden bg-slate-50 dark:bg-slate-950 shrink-0">
                {badgePreviewUrl ? (
                  <img
                    src={badgePreviewUrl}
                    alt="Escudo"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Shield className="w-6 h-6 text-slate-400" />
                )}
              </div>

              <div className="flex-1 space-y-1">
                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{badgeFile ? 'Trocar arquivo PNG' : 'Alterar Escudo (.PNG)'}</span>
                  <input
                    type="file"
                    accept=".png,image/png"
                    onChange={handleBadgeChange}
                    className="hidden"
                  />
                </label>
                <p className="text-[10px] text-slate-400 font-medium">
                  Apenas imagens em formato PNG
                </p>
              </div>
            </div>
          </div>

          {/* Cor */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Cor Principal da Equipe
            </label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_TEAM_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedColorId(c.id)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                    selectedColorId === c.id
                      ? 'ring-2 ring-emerald-500 ring-offset-2 scale-110 shadow-md'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                >
                  {selectedColorId === c.id && (
                    <Check className="w-4 h-4 text-white drop-shadow" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Técnico */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Técnico Responsável Oficial
            </label>
            <select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
              className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
            >
              <option value={team.coach_id}>
                {team.coach?.nome ? `${team.coach.nome} (Atual)` : 'Técnico Atual'}
              </option>
              {leagueMembers
                .filter((m) => m.id !== team.coach_id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} {m.apelido ? `(${m.apelido})` : ''}{' '}
                    {m.whatsapp ? `- ${m.whatsapp}` : ''}
                  </option>
                ))}
            </select>
          </div>

          {/* Status Inscrição & Pagamento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Status da Inscrição
              </label>
              <select
                value={regStatus}
                onChange={(e) =>
                  setRegStatus(e.target.value as TournamentTeamRegistrationStatus)
                }
                className="w-full h-11 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-xs font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="approved">Aprovada (Oficial)</option>
                <option value="pending">Pendente (Aguardando)</option>
                <option value="rejected">Recusada</option>
                <option value="cancelled">Cancelada</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Status do Pagamento
              </label>
              <select
                value={payStatus}
                onChange={(e) => setPayStatus(e.target.value as TournamentTeamPaymentStatus)}
                className="w-full h-11 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-xs font-black focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="paid">Pago</option>
                <option value="pending">Pendente</option>
                <option value="refunded">Estornado</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>

          {/* Valor Pago */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Valor da Taxa / Pago (R$)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={payAmount}
              onChange={(e) => setPayAmount(Number(e.target.value))}
              className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-black"
            />
          </div>
        </form>
      </BottomSheet>

      <TournamentConfirmSheet
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        title={`Remover ${team.name}?`}
        description="Esta equipe será removida permanentemente deste campeonato e desvinculada das partidas."
        confirmLabel="Remover Equipe"
        tone="danger"
        onConfirm={confirmDelete}
      />
    </>
  );
};
