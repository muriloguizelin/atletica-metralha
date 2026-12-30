import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Clock,
  Download,
  FileText,
  Plus,
  Search,
  Users,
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

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatDateBr(iso: string): string {
  if (!iso || !iso.includes('-')) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function AdminSportsTab({ onNotify }: Props) {
  const [sports, setSports] = useState<Sport[]>([]);
  const [selectedSportId, setSelectedSportId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'detail'>('grid');
  const [subTab, setSubTab] = useState<'athletes' | 'trainings'>('athletes');
  const [athletes, setAthletes] = useState<AthleteEnrollment[]>([]);
  const [trainings, setTrainings] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Novo esporte (modal)
  const [showNewSport, setShowNewSport] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<SportCategory>('COLLECTIVE');
  const [newGender, setNewGender] = useState<SportGender>('MASCULINO');
  const [newSchedule, setNewSchedule] = useState('');
  const [newDirector, setNewDirector] = useState('');

  // Modal de chamada (nova ou edição de existente)
  const [rollModalOpen, setRollModalOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [rollDate, setRollDate] = useState(todayIso);
  const [rollNote, setRollNote] = useState('');
  const [rollSearch, setRollSearch] = useState('');
  const [rollDraft, setRollDraft] = useState<Record<number, boolean>>({});
  const [savingRoll, setSavingRoll] = useState(false);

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
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSportDetails = useCallback(async (sportId: number) => {
    setLoadingDetails(true);
    try {
      const [ath, tr] = await Promise.all([
        apiFetch<AthleteEnrollment[]>(`/api/admin/sports/${sportId}/athletes`),
        apiFetch<TrainingSession[]>(`/api/admin/sports/${sportId}/trainings`),
      ]);
      setAthletes(ath);
      setTrainings(tr);
      return { ath, tr };
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    loadSports();
  }, [loadSports]);

  const selectedSport = sports.find((s) => s.id === selectedSportId) || null;

  const openSportPage = async (sportId: number) => {
    setSelectedSportId(sportId);
    setSubTab('athletes');
    setViewMode('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await loadSportDetails(sportId);
  };

  const openNewRollCallModal = async (sportId: number) => {
    setSelectedSportId(sportId);
    let currentAthletes = athletes;
    if (selectedSportId !== sportId || athletes.length === 0) {
      const loaded = await loadSportDetails(sportId);
      currentAthletes = loaded.ath;
    }
    setEditingSessionId(null);
    setRollDate(todayIso());
    setRollNote('');
    setRollSearch('');
    const initial: Record<number, boolean> = {};
    for (const a of currentAthletes) {
      initial[a.id] = false;
    }
    setRollDraft(initial);
    setRollModalOpen(true);
  };

  const openEditRollCallModal = (session: TrainingSession) => {
    setEditingSessionId(session.id);
    setRollDate(session.sessionDate);
    setRollNote(session.title);
    setRollSearch('');
    const initial: Record<number, boolean> = {};
    for (const a of athletes) {
      initial[a.id] = false;
    }
    for (const item of session.attendances) {
      initial[item.enrollmentId] = item.present;
    }
    setRollDraft(initial);
    setRollModalOpen(true);
  };

  const handleSaveRollCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSport) return;
    setSavingRoll(true);
    try {
      const attendances = athletes.map((a) => ({
        enrollmentId: a.id,
        present: Boolean(rollDraft[a.id]),
      }));

      if (editingSessionId === null) {
        const baseTitle = `Chamada - ${formatDateBr(rollDate)}`;
        const finalTitle = rollNote.trim() ? `${baseTitle} (${rollNote.trim()})` : baseTitle;
        await apiFetch<TrainingSession>(`/api/admin/sports/${selectedSport.id}/trainings`, {
          method: 'POST',
          body: JSON.stringify({
            sessionDate: rollDate,
            title: finalTitle,
            attendances,
          }),
        });
        onNotify(`${baseTitle} salva!`);
      } else {
        await apiFetch<TrainingSession>(`/api/admin/sports/trainings/${editingSessionId}/attendance`, {
          method: 'PUT',
          body: JSON.stringify({ attendances }),
        });
        onNotify('Chamada atualizada!');
      }

      setRollModalOpen(false);
      await loadSportDetails(selectedSport.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar chamada.');
    } finally {
      setSavingRoll(false);
    }
  };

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
      onNotify(`${updated.athleteName}: ${STATUS_STYLE[status].label}.`);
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
        onNotify('Não foi possível abrir o documento.');
        return;
      }
      const blob = await res.blob();
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer');
    } catch {
      onNotify('Erro ao carregar documento.');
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

  const filteredRollAthletes = athletes.filter((a) =>
    !rollSearch.trim() ||
    a.athleteName.toLowerCase().includes(rollSearch.trim().toLowerCase()) ||
    (a.athleteRa || '').toLowerCase().includes(rollSearch.trim().toLowerCase())
  );
  const presentTotal = athletes.filter((a) => rollDraft[a.id]).length;

  return (
    <div className="space-y-5">
      {/* Visão 1: Grade limpa de esportes */}
      {viewMode === 'grid' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">
              {sports.length} modalidade{sports.length === 1 ? '' : 's'} cadastrada{sports.length === 1 ? '' : 's'}. Clique em um esporte para gerenciar atletas e chamadas.
            </p>
            <button
              type="button"
              onClick={() => setShowNewSport(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-solid px-4 py-2 text-xs font-bold text-ink-inverse transition hover:bg-accent-hover"
            >
              <Plus className="h-4 w-4" />
              Novo esporte
            </button>
          </div>

          {loading ? (
            <div className="h-48 motion-safe:animate-pulse rounded-xl bg-subtle" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sports.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-col justify-between rounded-xl border border-line-subtle bg-surface p-4 transition hover:border-line-input"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-heading text-xl font-extrabold leading-tight text-ink-primary">
                          {s.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {s.category === 'COLLECTIVE' ? 'Coletivo' : 'Individual'} • {s.gender}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          s.active
                            ? 'bg-status-success-bg text-status-success-text'
                            : 'bg-subtle text-ink-muted'
                        }`}
                      >
                        {s.active ? 'No site' : 'Oculto'}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 border-t border-line-subtle pt-3 text-xs text-ink-secondary">
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                        <span className="truncate">{s.scheduleInfo || 'Horário a definir'}</span>
                      </p>
                      <p className="flex items-center gap-1.5 text-ink-muted">
                        <Users className="h-3.5 w-3.5 shrink-0" />
                        <span className="tabular-nums">
                          {s.athletesCount} atleta{s.athletesCount === 1 ? '' : 's'}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openNewRollCallModal(s.id)}
                      className="flex-1 rounded-lg bg-accent-solid px-3 py-2 text-xs font-bold text-ink-inverse transition hover:bg-accent-hover"
                    >
                      Fazer chamada
                    </button>
                    <button
                      type="button"
                      onClick={() => openSportPage(s.id)}
                      className="rounded-lg border border-line-input bg-surface px-3.5 py-2 text-xs font-bold text-ink-primary transition hover:bg-subtle"
                    >
                      Abrir
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Visão 2: Aba limpa exclusiva do esporte selecionado */
        selectedSport && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface p-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="inline-flex items-center gap-1 rounded-lg border border-line-input bg-canvas px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Esportes
                </button>
                <div>
                  <h2 className="font-heading text-2xl font-extrabold leading-tight text-ink-primary">
                    {selectedSport.name}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {selectedSport.scheduleInfo || 'Horário a definir'} • {athletes.length} atleta{athletes.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3 py-2 text-xs font-bold text-ink-primary hover:bg-subtle"
                >
                  <Download className="h-3.5 w-3.5 text-ink-secondary" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => openNewRollCallModal(selectedSport.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-solid px-4 py-2 text-xs font-bold text-ink-inverse hover:bg-accent-hover"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Fazer chamada
                </button>
              </div>
            </div>

            {/* Sub-abas limpas do esporte */}
            <div className="flex gap-2 border-b border-line-subtle pb-3">
              <button
                type="button"
                onClick={() => setSubTab('athletes')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  subTab === 'athletes'
                    ? 'bg-accent-solid text-ink-inverse'
                    : 'border border-line-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                }`}
              >
                Atletas ({athletes.length})
              </button>
              <button
                type="button"
                onClick={() => setSubTab('trainings')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  subTab === 'trainings'
                    ? 'bg-accent-solid text-ink-inverse'
                    : 'border border-line-subtle bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                }`}
              >
                Histórico de chamadas ({trainings.length})
              </button>
            </div>

            {loadingDetails ? (
              <div className="h-40 motion-safe:animate-pulse rounded-xl bg-subtle" />
            ) : subTab === 'athletes' ? (
              <div className="space-y-3">
                <TableToolbar
                  query={athletesTable.query}
                  onQueryChange={athletesTable.setQuery}
                  placeholder="Buscar atleta por nome, e-mail, CPF, RG ou RA..."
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
                <div className="overflow-x-auto rounded-xl border border-line-subtle bg-surface">
                  <table className="min-w-full divide-y divide-line-subtle text-sm">
                    <thead className="bg-canvas text-left text-xs font-bold text-ink-muted">
                      <tr>
                        <th className="px-4 py-3">Atleta</th>
                        <th className="px-4 py-3">Documentos</th>
                        <th className="px-4 py-3">Frequência</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {athletesTable.paginatedItems.map((a) => {
                        const st = STATUS_STYLE[a.status];
                        return (
                          <tr key={a.id} className="hover:bg-subtle/40">
                            <td className="px-4 py-3">
                              <p className="font-bold text-ink-primary">{a.athleteName}</p>
                              <p className="text-xs text-ink-muted">
                                {a.athleteEmail} {a.athleteRa ? `• RA ${a.athleteRa}` : ''}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={!a.photoIdUrl}
                                  onClick={() => openPrivateDoc(a.photoIdUrl)}
                                  className="inline-flex items-center gap-1 rounded-md border border-line-input bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
                                >
                                  <FileText className="h-3.5 w-3.5 text-ink-secondary" />
                                  RG
                                </button>
                                <button
                                  type="button"
                                  disabled={!a.enrollmentProofUrl}
                                  onClick={() => openPrivateDoc(a.enrollmentProofUrl)}
                                  className="inline-flex items-center gap-1 rounded-md border border-line-input bg-surface px-2.5 py-1 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
                                >
                                  <FileText className="h-3.5 w-3.5 text-status-success-text" />
                                  Atestado
                                </button>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                                  a.attendancePercent >= 75
                                    ? 'bg-status-success-bg text-status-success-text'
                                    : 'bg-subtle text-ink-secondary'
                                }`}
                              >
                                {a.attendancePercent}%
                              </span>
                              <span className="ml-1.5 text-xs tabular-nums text-ink-muted">
                                ({a.presences}/{a.totalSessions})
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${st.badge}`}>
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
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Aprovar
                                  </button>
                                )}
                                {a.status !== 'REJECTED' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAthleteStatus(a.id, 'REJECTED')}
                                    className="inline-flex items-center gap-1 rounded-lg border border-line-input bg-surface px-2.5 py-1 text-xs font-bold text-accent-text hover:bg-status-danger-bg"
                                  >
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
                          <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">
                            Nenhum atleta encontrado em {selectedSport.name}.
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
              /* Histórico enxuto de chamadas (abre no mesmo modal ao clicar) */
              <div className="space-y-2.5">
                {trainings.map((session) => {
                  const presentCount = session.attendances.filter((x) => x.present).length;
                  const totalCount = session.attendances.length;
                  return (
                    <div
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-subtle bg-surface px-4 py-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-ink-primary">{session.title}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {formatDateBr(session.sessionDate)} •{' '}
                          <span className="font-semibold text-ink-secondary tabular-nums">
                            {presentCount}/{totalCount} presentes
                          </span>{' '}
                          • por {session.createdByName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditRollCallModal(session)}
                        className="rounded-lg border border-line-input bg-surface px-3.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle"
                      >
                        Abrir chamada
                      </button>
                    </div>
                  );
                })}

                {trainings.length === 0 && (
                  <div className="rounded-xl border border-dashed border-line-input bg-surface p-8 text-center text-sm text-ink-muted">
                    Nenhuma chamada feita ainda em {selectedSport.name}. Clique em{' '}
                    <strong>Fazer chamada</strong> para abrir a lista de atletas.
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}

      {/* Modal de Chamada (limpo, sem título obrigatório, padrão "Chamada - DD/MM/AAAA") */}
      {rollModalOpen && selectedSport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => !savingRoll && setRollModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-line-subtle bg-surface shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line-subtle px-5 py-4">
              <div>
                <h3 className="font-heading text-xl font-extrabold text-ink-primary">
                  {editingSessionId ? 'Editar chamada' : `Chamada - ${formatDateBr(rollDate)}`}
                </h3>
                <p className="text-xs text-ink-muted">{selectedSport.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRollModalOpen(false)}
                aria-label="Fechar"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRollCall} className="flex min-h-0 flex-1 flex-col">
              <div className="space-y-3 border-b border-line-subtle px-5 py-4">
                {editingSessionId === null && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold text-ink-secondary">Data</label>
                      <input
                        type="date"
                        required
                        value={rollDate}
                        onChange={(e) => setRollDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-ink-secondary">
                        Descrição (opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Coletivo, amistoso..."
                        value={rollNote}
                        onChange={(e) => setRollNote(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="text"
                      placeholder="Buscar atleta..."
                      value={rollSearch}
                      onChange={(e) => setRollSearch(e.target.value)}
                      className="w-full rounded-lg border border-line-input bg-surface py-1.5 pl-8 pr-3 text-xs text-ink-primary"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold tabular-nums text-ink-secondary">
                      {presentTotal}/{athletes.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRollDraft(Object.fromEntries(athletes.map((a) => [a.id, true])))
                      }
                      className="rounded-md border border-line-subtle bg-canvas px-2 py-1 font-bold text-ink-primary hover:bg-subtle"
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRollDraft(Object.fromEntries(athletes.map((a) => [a.id, false])))
                      }
                      className="rounded-md border border-line-subtle bg-canvas px-2 py-1 font-bold text-ink-secondary hover:bg-subtle"
                    >
                      Ninguém
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto px-5 py-3">
                {athletes.length === 0 ? (
                  <p className="py-8 text-center text-sm text-ink-muted">
                    Nenhum atleta cadastrado em {selectedSport.name}.
                  </p>
                ) : filteredRollAthletes.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">
                    Nenhum atleta encontrado para essa busca.
                  </p>
                ) : (
                  filteredRollAthletes.map((a) => {
                    const present = Boolean(rollDraft[a.id]);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setRollDraft((prev) => ({ ...prev, [a.id]: !prev[a.id] }))
                        }
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition ${
                          present
                            ? 'border-emerald-600 bg-status-success-bg text-ink-primary'
                            : 'border-line-subtle bg-canvas text-ink-primary hover:bg-subtle'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{a.athleteName}</p>
                          {a.athleteRa && (
                            <p className="text-[11px] text-ink-muted">RA {a.athleteRa}</p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-bold ${
                            present
                              ? 'bg-emerald-600 text-white'
                              : 'border border-line-input bg-surface text-ink-muted'
                          }`}
                        >
                          {present ? '✓ Presente' : 'Falta'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line-subtle px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => setRollModalOpen(false)}
                  className="rounded-lg border border-line-input bg-surface px-4 py-2 text-xs font-bold text-ink-secondary hover:bg-subtle"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRoll}
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingRoll ? 'Salvando...' : 'Salvar chamada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Novo Esporte */}
      {showNewSport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowNewSport(false)}
        >
          <form
            onSubmit={handleCreateSport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-line-subtle bg-surface p-5 shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-line-subtle pb-3">
              <h3 className="font-heading text-xl font-extrabold text-ink-primary">
                Nova modalidade
              </h3>
              <button
                type="button"
                onClick={() => setShowNewSport(false)}
                aria-label="Fechar"
                className="rounded-lg p-1 text-ink-muted hover:bg-subtle"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-secondary">Nome *</label>
                <input
                  required
                  placeholder="Ex: Futsal, Cheerleading, Natação..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary">Categoria</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as SportCategory)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                >
                  <option value="COLLECTIVE">Coletivo</option>
                  <option value="INDIVIDUAL">Individual</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ink-secondary">Naipe</label>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as SportGender)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                >
                  <option value="MASCULINO">Masculino</option>
                  <option value="FEMININO">Feminino</option>
                  <option value="MISTO">Misto</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-secondary">
                  Horário e local (opcional)
                </label>
                <input
                  placeholder="Ex: Terças e Quintas • 19h • Ginásio UFMT"
                  value={newSchedule}
                  onChange={(e) => setNewSchedule(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink-secondary">
                  Diretor / Capitão (opcional)
                </label>
                <input
                  placeholder="Nome do responsável"
                  value={newDirector}
                  onChange={(e) => setNewDirector(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line-input bg-surface px-3 py-2 text-sm text-ink-primary"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewSport(false)}
                className="rounded-lg border border-line-input bg-surface px-4 py-2 text-xs font-bold text-ink-secondary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
