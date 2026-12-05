'use client';

import React, { useState } from 'react';
import { Shield, Upload, Check, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLeague } from '@/context/LeagueContext';
import {
  registerTeamInTournament,
  createTeamManuallyByAdmin,
  fetchLeagueMembersForSelection,
} from '@/lib/tournamentsHelper';
import { AVAILABLE_TEAM_COLORS, validatePngFile } from '@/lib/teamsHelper';
import {
  Tournament,
  Profile,
  TournamentTeamRegistrationStatus,
  TournamentTeamPaymentStatus,
} from '@/types/database';
import { BottomSheet } from '@/components/BottomSheet';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

interface RegisterTournamentTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournament: Tournament;
  isAdminMode?: boolean;
  onTeamRegistered?: () => void;
}

export const RegisterTournamentTeamModal: React.FC<RegisterTournamentTeamModalProps> = ({
  isOpen,
  onClose,
  tournament,
  isAdminMode = false,
  onTeamRegistered,
}) => {
  const { user } = useAuth();
  const { currentLeague } = useLeague();

  const [teamName, setTeamName] = useState('');
  const [selectedColorId, setSelectedColorId] = useState('blue');
  const [badgeFile, setBadgeFile] = useState<File | null>(null);
  const [badgePreviewUrl, setBadgePreviewUrl] = useState<string | null>(null);
  const [coachId, setCoachId] = useState<string>(user?.id || '');
  const [regStatus, setRegStatus] = useState<TournamentTeamRegistrationStatus>('approved');
  const [payStatus, setPayStatus] = useState<TournamentTeamPaymentStatus>('paid');
  const [leagueMembers, setLeagueMembers] = useState<Profile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (isOpen && currentLeague?.id) {
      setCoachId(user?.id || '');
      if (isAdminMode) {
        void fetchLeagueMembersForSelection(currentLeague.id).then(setLeagueMembers);
      }
    }
  }, [isOpen, currentLeague?.id, isAdminMode, user?.id]);

  const handleBadgeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = await validatePngFile(file);
    if (!validation.valid) {
      toast.error(validation.error || 'Arquivo de emblema inválido. Apenas PNG é aceito.');
      return;
    }

    setBadgeFile(file);
    const objectUrl = URL.createObjectURL(file);
    setBadgePreviewUrl(objectUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !currentLeague?.id) {
      toast.error('Usuário ou liga inválida.');
      return;
    }

    if (!teamName.trim()) {
      toast.error('Informe o nome da sua equipe.');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalBadgeUrl: string | null = null;

      if (badgeFile) {
        setIsUploading(true);
        const fileExt = 'png';
        const filePath = `tournament-badges/${tournament.id}-${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, badgeFile, { upsert: true });

        if (!uploadError) {
          const { data: publicUrlData } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);
          finalBadgeUrl = publicUrlData.publicUrl;
        } else {
          console.warn('Erro ao fazer upload do escudo para avatars:', uploadError);
        }
        setIsUploading(false);
      }

      let res;
      if (isAdminMode) {
        res = await createTeamManuallyByAdmin({
          tournament_id: tournament.id,
          league_id: currentLeague.id,
          name: teamName.trim(),
          badge_url: finalBadgeUrl,
          color: selectedColorId,
          coach_id: coachId || user.id,
          registration_status: regStatus,
          payment_status: payStatus,
        });
      } else {
        res = await registerTeamInTournament({
          tournament_id: tournament.id,
          league_id: currentLeague.id,
          name: teamName.trim(),
          badge_url: finalBadgeUrl,
          color: selectedColorId,
          coach_id: user.id,
          coach_profile: user,
        });
      }

      if (res.success) {
        onClose();
        onTeamRegistered?.();
      } else {
        toast.error(res.error || 'Erro ao inscrever equipe.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={isSubmitting || isUploading ? () => {} : onClose}
      zIndexClass="z-[60]"
      maxWidth="max-w-lg"
      title={isAdminMode ? 'Cadastrar Equipe' : 'Inscrever Equipe'}
      subtitle={tournament.name}
      badge={isAdminMode ? 'Admin' : undefined}
      badgeColor="emerald"
      icon={
        <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
          <Shield className="w-5 h-5" />
        </div>
      }
      footer={
        <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            className="h-12 px-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-black text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="register-tournament-team-form"
            disabled={isSubmitting || isUploading}
            className="h-12 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-lg shadow-emerald-500/25 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <span>Inscrevendo...</span>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Confirmar Inscrição</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <form id="register-tournament-team-form" onSubmit={handleSubmit} className="space-y-5">
        {isAdminMode ? (
          <div className="space-y-3 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
            <div className="flex items-center gap-2 text-xs font-black text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span>Inscrição Manual pelo Administrador</span>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Técnico Responsável Oficial
              </label>
              <select
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value={user?.id}>Eu mesmo ({user?.nome || 'Admin'})</option>
                {leagueMembers
                  .filter((m) => m.id !== user?.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome} {m.apelido ? `(${m.apelido})` : ''} {m.whatsapp ? `- ${m.whatsapp}` : ''}
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Status da Inscrição
                </label>
                <select
                  value={regStatus}
                  onChange={(e) => setRegStatus(e.target.value as TournamentTeamRegistrationStatus)}
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white"
                >
                  <option value="approved">Aprovada</option>
                  <option value="pending">Pendente</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Taxa de Inscrição
                </label>
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as TournamentTeamPaymentStatus)}
                  className="w-full h-11 px-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white"
                >
                  <option value="paid">Pago</option>
                  <option value="pending">Pendente</option>
                </select>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-start gap-3 text-xs text-sky-800 dark:text-sky-300">
            <Sparkles className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
            <div className="space-y-1 font-medium">
              <strong className="font-bold text-sky-900 dark:text-sky-200 block">
                Você será o Técnico Oficial desta equipe!
              </strong>
              Após a aprovação pelo administrador, você poderá escalar e gerenciar os jogadores da equipe neste campeonato.
            </div>
          </div>
        )}

        {/* Nome da Equipe */}
        <div>
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
            Nome da Equipe *
          </label>
          <input
            type="text"
            required
            placeholder="Ex: Resenha F.C."
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            className="w-full h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
          />
        </div>

        {/* Cor da Equipe */}
        <div>
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
            Cor Predominante da Equipe
          </label>
          <div className="grid grid-cols-6 gap-2">
            {AVAILABLE_TEAM_COLORS.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setSelectedColorId(col.id)}
                title={col.name}
                className={`h-10 rounded-xl border flex items-center justify-center text-xs font-bold cursor-pointer transition-all ${
                  selectedColorId === col.id
                    ? 'ring-2 ring-emerald-500 scale-105 border-emerald-500'
                    : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: `${col.hex}25` }}
              >
                <span>{col.emoji}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Escudo */}
        <div>
          <label className="block text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
            Escudo da Equipe (.PNG Opcional)
          </label>
          <div className="flex items-center gap-4">
            {badgePreviewUrl ? (
              <div className="relative w-14 h-14 rounded-2xl border-2 border-dashed border-emerald-500 p-1 flex items-center justify-center bg-slate-100 dark:bg-slate-800 shrink-0">
                <img src={badgePreviewUrl} alt="Escudo" className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                <Shield className="w-6 h-6 opacity-40" />
              </div>
            )}
            <div className="flex-1">
              <label className="inline-flex items-center gap-2 h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{badgeFile ? 'Trocar Escudo' : 'Carregar Imagem PNG'}</span>
                <input
                  type="file"
                  accept=".png,image/png"
                  onChange={handleBadgeChange}
                  className="hidden"
                />
              </label>
              <p className="text-[10px] text-slate-400 mt-1">
                Arquivo PNG com fundo transparente (máx. 5MB)
              </p>
            </div>
          </div>
        </div>

        {/* Regras */}
        <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 space-y-1 font-medium">
          <div>
            • Máximo de atletas por equipe: <strong>{tournament.players_per_team} jogadores</strong>
          </div>
          <div>
            • Taxa de inscrição: <strong>R$ {tournament.entry_fee.toFixed(2)}</strong>
          </div>
          {!isAdminMode && (
            <div>
              • Status inicial: <strong>Aguardando aprovação</strong> do organizador
            </div>
          )}
        </div>
      </form>
    </BottomSheet>
  );
};
