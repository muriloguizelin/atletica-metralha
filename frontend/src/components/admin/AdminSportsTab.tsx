import { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Download,
  FileText,
  Plus,
  Save,
  Trophy,
  X,
} from 'lucide-react';
import { apiFetch, getStoredToken } from '../../lib/api';
import {
  AthleteEnrollment,
  EnrollmentStatus,
  Sport,
  SportCategory,
  SportGender,
  TrainingSession,
} from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

interface Props {
  onNotify: (msg: string) => void;
}

const STATUS_STYLE: Record<EnrollmentStatus, { label: string; badge: string }> = {
  PENDING: { label: 'Em análise', badge: 'bg-status-warning-bg text-status-warning-text' },
  APPROVED: { label: 'Aprovado', badge: 'bg-status-success-bg text-status-success-text' },
  REJECTED: { label: 'Recusado', badge: 'bg-status-danger-bg text-status-danger-text' },
};

export function AdminSportsTab({ onNotify }: Props) {
  const [sports, setSports] = useState<Sport[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<number | null>(null);
  const [subTab, setSubTab] = useState<'athletes' | 'trainings'>('athletes');
  const [athletes, setAthletes] = useState<AthleteEnrollment[]>([]);
  const [trainings, setTrainings] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);

  // Novo esporte
  const [showNewSport, setShowNewSport] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<SportCategory>('COLLECTIVE');
  const [newGender, setNewGender] = useState<SportGender>('MASCULINO');
  const [newSchedule, setNewSchedule] = useState('');
  const [newDirector, setNewDirector] = useState('');

  // Novo treino
  const [trainingDate, setTrainingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [trainingTitle, setTrainingTitle] = useState('');
  const [attendanceDrafts, setAttendanceDrafts] = useState<Record<number, Record<number, boolean>>>(
    {}
  );
  const [savingSessionId, setSavingSessionId] = useState<number | null>(null);
  const [savedSessionId, setSavedSessionId] = useState<number | null>(null);
  const [creatingTraining, setCreatingTraining] = useState(false);

  const athletesTable = useTableFilter<AthleteEnrollment>({
    items: athletes,
    getSearchValues: (a) => [
      a.athleteName,
      a.athleteEmail,
      a.athleteCpf,
      a.athleteRg,
      a.athleteRa,
      a.athletePhone,
      a.notes,
    ],
    filterPredicate: (a, f) => {
      if (f === 'PENDING') return a.status === 'PENDING';
      if (f === 'APPROVED') return a.status === 'APPROVED';
      if (f === 'REJECTED') return a.status === 'REJECTED';
      return true;
    },
    initialPageSize: 10,
  });

  const loadSports = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiFetch<Sport[]>('/api/admin/sports');
      setSports(list);
      if (list.length > 0) {
        setSelectedSportId((prev) => (prev === null ? list[0].id : prev));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSportDetails = useCallback(async (sportId: number) => {
    const [ath, tr] = await Promise.all([
      apiFetch<AthleteEnrollment[]>(`/api/admin/sports/${sportId}/athletes`),
      apiFetch<TrainingSession[]>(`/api/admin/sports/${sportId}/trainings`),
    ]);
    setAthletes(ath);
    setTrainings(tr);

    const drafts: Record<number, Record<number, boolean>> = {};
    for (const session of tr) {
      drafts[session.id] = {};
      for (const item of session.attendances) {
        drafts[session.id][item.enrollmentId] = item.present;
      }
    }
    setAttendanceDrafts(drafts);
  }, []);

  useEffect(() => {
    loadSports();
  }, [loadSports]);

  useEffect(() => {
    if (selectedSportId !== null) {
      loadSportDetails(selectedSportId);
    }
  }, [selectedSportId, loadSportDetails]);

  const selectedSport = sports.find((s) => s.id === selectedSportId) || null;

  const handleCreateSport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<Sport>('/api/admin/sports', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          gender: newGender,
          scheduleInfo: newSchedule,
          directorName: newDirector,
          active: true,
        }),
      });
      setSports((prev) => [...prev, created]);
      setSelectedSportId(created.id);
      setShowNewSport(false);
      setNewName('');
      setNewSchedule('');
      setNewDirector('');
      onNotify(`Modalidade "${created.name}" cadastrada!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar modalidade.');
    }
  };

  const handleUpdateAthleteStatus = async (enrollmentId: number, status: EnrollmentStatus) => {
    try {
      const updated = await apiFetch<AthleteEnrollment>(
        `/api/admin/sports/enrollments/${enrollmentId}/status?status=${status}`,
        { method: 'PATCH' }
      );
      setAthletes((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      onNotify(`Atleta ${updated.athleteName} marcado como ${STATUS_STYLE[status].label}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar status do atleta.');
    }
  };

  const openPrivateDoc = async (url: string | null) => {
    if (!url) return;
    try {
      const token = getStoredToken();
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) {
        onNotify('Não foi possível abrir o documento (verifique permissão).');
        return;
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } catch {
      onNotify('Erro ao carregar documento privado.');
    }
  };

  const handleExportCsv = async () => {
    if (!selectedSport) return;
    const token = getStoredToken();
    const res = await fetch(`/api/admin/sports/${selectedSport.id}/athletes/export.csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atletas-${selectedSport.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSport) return;
    setCreatingTraining(true);
    try {
      const created = await apiFetch<TrainingSession>(`/api/admin/sports/${selectedSport.id}/trainings`, {
        method: 'POST',
        body: JSON.stringify({
          sessionDate: trainingDate,
          title: trainingTitle.trim() || `Treino ${trainingDate}`,
          attendances: athletes.map((a) => ({ enrollmentId: a.id, present: false })),
        }),
      });
      setTrainingTitle('');
      setTrainings((prev) => [created, ...prev]);
      setAttendanceDrafts((prev) => ({
        ...prev,
        [created.id]: Object.fromEntries(
          created.attendances.map((item) => [item.enrollmentId, item.present])
        ),
      }));
      onNotify(`Chamada "${created.title}" aberta! Marque os presentes e clique em Salvar Chamada.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar treino.');
    } finally {
      setCreatingTraining(false);
    }
  };

  const togglePresence = (sessionId: number, enrollmentId: number) => {
    if (savedSessionId === sessionId) setSavedSessionId(null);
    setAttendanceDrafts((prev) => ({
      ...prev,
      [sessionId]: {
        ...(prev[sessionId] || {}),
        [enrollmentId]: !prev[sessionId]?.[enrollmentId],
      },
    }));
  };

  const hasUnsavedChanges = (session: TrainingSession): boolean => {
    const draft = attendanceDrafts[session.id];
    if (!draft) return false;
    return session.attendances.some((item) => Boolean(draft[item.enrollmentId]) !== item.present);
  };

  const handleSaveAttendance = async (sessionId: number) => {
    if (!selectedSport) return;
    const map = attendanceDrafts[sessionId] || {};
    const attendances = Object.entries(map).map(([enrollmentId, present]) => ({
      enrollmentId: Number(enrollmentId),
      present,
    }));
    setSavingSessionId(sessionId);
    try {
      const updated = await apiFetch<TrainingSession>(
        `/api/admin/sports/trainings/${sessionId}/attendance`,
        {
          method: 'PUT',
          body: JSON.stringify({ attendances }),
        }
      );
      setTrainings((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setAttendanceDrafts((prev) => ({
        ...prev,
        [updated.id]: Object.fromEntries(
          updated.attendances.map((item) => [item.enrollmentId, item.present])
        ),
      }));
      // Atualiza apenas a lista de atletas para recalcular % de frequência sem perder rascunhos de outros treinos
      const refreshedAthletes = await apiFetch<AthleteEnrollment[]>(
        `/api/admin/sports/${selectedSport.id}/athletes`
      );
      setAthletes(refreshedAthletes);
      setSavedSessionId(sessionId);
      setTimeout(() => {
        setSavedSessionId((curr) => (curr === sessionId ? null : curr));
      }, 3000);
      onNotify(`Chamada "${updated.title}" salva com sucesso!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar chamada.');
    } finally {
      setSavingSessionId(null);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-emerald-600" />
            <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
              Esportes, Documentos de Atletas e Chamada ({sports.length} modalidades)
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Selecione uma modalidade para validar documentos (RG/atestado), fazer chamada de treinos
            e acompanhar a % de frequência para desconto.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewSport((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white shadow transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Nova Modalidade
        </button>
      </div>

      {showNewSport && (
        <form
          onSubmit={handleCreateSport}
          className="rounded-2xl border border-emerald-300 bg-surface p-5 shadow-sm"
        >
          <h3 className="font-heading text-xl font-extrabold uppercase text-ink-primary">
            Cadastrar Nova Modalidade
          </h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">Nome</label>
              <input
                required
                placeholder="Ex: Cheerleading, Xadrez..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                Categoria
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as SportCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="COLLECTIVE">Coletivo</option>
                <option value="INDIVIDUAL">Individual</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">Naipe</label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value as SportGender)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="MASCULINO">Masculino</option>
                <option value="FEMININO">Feminino</option>
                <option value="MISTO">Misto</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                Horário / Local de Treino
              </label>
              <input
                placeholder="Ex: Terças e Quintas • 19h • Ginásio UFMT"
                value={newSchedule}
                onChange={(e) => setNewSchedule(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-ink-secondary">
                Diretor / Capitão
              </label>
              <input
                placeholder="Nome do responsável"
                value={newDirector}
                onChange={(e) => setNewDirector(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewSport(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
            >
              Salvar Modalidade
            </button>
          </div>
        </form>
      )}

      {/* Seletor de modalidade */}
      {loading ? (
        <div className="h-32 motion-safe:animate-pulse rounded-2xl bg-subtle" />
      ) : (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm">
          {sports.map((s) => {
            const active = s.id === selectedSportId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSportId(s.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {active ? '✓ ' : ''}
                {s.name} ({s.athletesCount})
              </button>
            );
          })}
        </div>
      )}

      {selectedSport && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSubTab('athletes')}
                className={`rounded-lg border px-4 py-2 text-xs font-bold uppercase transition ${
                  subTab === 'athletes'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {subTab === 'athletes' ? '✓ ' : ''}Atletas & Documentos ({athletes.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('trainings')}
                className={`rounded-lg border px-4 py-2 text-xs font-bold uppercase transition ${
                  subTab === 'trainings'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {subTab === 'trainings' ? '✓ ' : ''}Chamada de Treinos ({trainings.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold uppercase text-ink-primary hover:bg-subtle"
            >
              <Download className="h-3.5 w-3.5 text-accent-text" />
              Exportar CSV ({selectedSport.name})
            </button>
          </div>

          {subTab === 'athletes' ? (
            <div className="space-y-3">
              <TableToolbar
                query={athletesTable.query}
                onQueryChange={athletesTable.setQuery}
                placeholder="Buscar atleta por nome, e-mail, CPF, RG, RA ou WhatsApp..."
                totalFiltered={athletesTable.totalFiltered}
                totalItems={athletes.length}
                filterValue={athletesTable.filterValue}
                onFilterChange={athletesTable.setFilterValue}
                filterOptions={[
                  { value: 'ALL', label: 'Todos' },
                  { value: 'PENDING', label: 'Em análise' },
                  { value: 'APPROVED', label: 'Aprovados' },
                  { value: 'REJECTED', label: 'Recusados' },
                ]}
              />
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-canvas text-left text-xs font-bold uppercase text-ink-muted">
                    <tr>
                      <th className="px-4 py-3">Atleta</th>
                      <th className="px-4 py-3">Dados (RA / CPF / RG)</th>
                      <th className="px-4 py-3">Documentos</th>
                      <th className="px-4 py-3">Frequência</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Validação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {athletesTable.paginatedItems.map((a) => {
                    const st = STATUS_STYLE[a.status];
                    return (
                      <tr key={a.id} className="hover:bg-canvas/60">
                        <td className="px-4 py-3">
                          <p className="font-bold text-ink-primary">{a.athleteName}</p>
                          <p className="text-xs text-ink-muted">{a.athleteEmail}</p>
                          {a.notes && (
                            <p className="mt-0.5 text-[11px] text-ink-secondary">{a.notes}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          <div>RA: {a.athleteRa || '-'}</div>
                          <div>CPF: {a.athleteCpf || '-'}</div>
                          <div>RG: {a.athleteRg || '-'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={!a.photoIdUrl}
                              onClick={() => openPrivateDoc(a.photoIdUrl)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
                            >
                              <FileText className="h-3.5 w-3.5 text-accent-text" />
                              RG/CNH
                            </button>
                            <button
                              type="button"
                              disabled={!a.enrollmentProofUrl}
                              onClick={() => openPrivateDoc(a.enrollmentProofUrl)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
                            >
                              <FileText className="h-3.5 w-3.5 text-emerald-600" />
                              Atestado
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`tabular-nums rounded-md px-2 py-0.5 text-xs font-bold ${
                              a.attendancePercent >= 75
                                ? 'bg-status-success-bg text-status-success-text'
                                : 'bg-subtle text-ink-secondary'
                            }`}
                          >
                            {a.attendancePercent}%
                          </span>
                          <span className="ml-1.5 tabular-nums text-xs text-ink-muted">
                            ({a.presences}/{a.totalSessions})
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${st.badge}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {a.status !== 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateAthleteStatus(a.id, 'APPROVED')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                                title="Aprovar atleta"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Aprovar
                              </button>
                            )}
                            {a.status !== 'REJECTED' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateAthleteStatus(a.id, 'REJECTED')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-accent-text hover:bg-status-danger-bg"
                                title="Recusar / pedir reenvio"
                              >
                                <X className="h-3.5 w-3.5" />
                                {a.status === 'APPROVED' ? 'Revogar' : 'Recusar'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                    {athletesTable.paginatedItems.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-muted">
                          Nenhum atleta encontrado em {selectedSport.name} para esta busca.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <PaginationBar
                  page={athletesTable.page}
                  totalPages={athletesTable.totalPages}
                  pageSize={athletesTable.pageSize}
                  totalFiltered={athletesTable.totalFiltered}
                  startItem={athletesTable.startItem}
                  endItem={athletesTable.endItem}
                  onPageChange={athletesTable.setPage}
                  onPageSizeChange={athletesTable.setPageSize}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Criar treino */}
              <form
                onSubmit={handleCreateTraining}
                className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm"
              >
                <div>
                  <label className="block text-xs font-bold uppercase text-ink-secondary">
                    Data do Treino
                  </label>
                  <input
                    type="date"
                    required
                    value={trainingDate}
                    onChange={(e) => setTrainingDate(e.target.value)}
                    className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-ink-primary"
                  />
                </div>
                <div className="min-w-[220px] flex-1">
                  <label className="block text-xs font-bold uppercase text-ink-secondary">
                    Descrição do Treino
                  </label>
                  <input
                    required
                    placeholder="Ex: Treino coletivo — Ginásio UFMT"
                    value={trainingTitle}
                    onChange={(e) => setTrainingTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-ink-primary"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingTraining}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CalendarPlus className="h-4 w-4" />
                  {creatingTraining ? 'Criando...' : 'Abrir Chamada'}
                </button>
              </form>

              {/* Lista de chamadas */}
              {trainings.map((session) => {
                const draft = attendanceDrafts[session.id] || {};
                const presentCount = Object.values(draft).filter(Boolean).length;
                const dirty = hasUnsavedChanges(session);
                const isSaving = savingSessionId === session.id;
                const isSaved = savedSessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`rounded-2xl border bg-surface p-5 shadow-sm transition ${
                      dirty ? 'border-amber-400' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-accent-text">
                            {session.sessionDate}
                          </span>
                          {dirty && (
                            <span className="rounded-md bg-status-warning-bg px-2 py-0.5 text-[11px] font-bold text-status-warning-text">
                              Alterações não salvas
                            </span>
                          )}
                          {isSaved && !dirty && (
                            <span className="rounded-md bg-status-success-bg px-2 py-0.5 text-[11px] font-bold text-status-success-text">
                              ✓ Chamada salva
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-ink-primary">{session.title}</h3>
                        <p className="text-[11px] text-ink-muted">
                          Registrado por {session.createdByName} • {presentCount} presente(s)
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveAttendance(session.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold uppercase text-white transition disabled:opacity-60 ${
                          isSaved && !dirty
                            ? 'bg-emerald-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isSaved && !dirty ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Salvo!
                          </>
                        ) : (
                          <>
                            <Save className="h-3.5 w-3.5" />
                            {isSaving ? 'Salvando...' : 'Salvar Chamada'}
                          </>
                        )}
                      </button>
                    </div>

                    {session.attendances.length === 0 ? (
                      <p className="mt-3 text-xs text-ink-muted">
                        Nenhum atleta inscrito nesta modalidade para marcar presença.
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {session.attendances.map((item) => {
                          const present = Boolean(draft[item.enrollmentId]);
                          return (
                            <button
                              key={item.enrollmentId}
                              type="button"
                              onClick={() => togglePresence(session.id, item.enrollmentId)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                present
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                              }`}
                            >
                              {present ? '✓ ' : ''}
                              {item.athleteName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {trainings.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-surface p-8 text-center text-sm text-ink-muted">
                  Nenhum treino registrado ainda para {selectedSport.name}. Crie o primeiro acima
                  para iniciar a chamada.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
