import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, FileText, Trophy, Upload, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { AthleteEnrollment, EnrollmentStatus, Sport } from '../types';

const STATUS_BADGE: Record<EnrollmentStatus, { label: string; style: string }> = {
  PENDING: { label: 'Em análise', style: 'bg-status-warning-bg text-status-warning-text' },
  APPROVED: { label: 'Atleta aprovado', style: 'bg-status-success-bg text-status-success-text' },
  REJECTED: { label: 'Pendência nos docs', style: 'bg-status-danger-bg text-status-danger-text' },
};

const GENDER_LABEL: Record<string, string> = {
  MASCULINO: 'Masculino',
  FEMININO: 'Feminino',
  MISTO: 'Misto',
};

export function SportsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sports, setSports] = useState<Sport[]>([]);
  const [enrollments, setEnrollments] = useState<AthleteEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'COLLECTIVE' | 'INDIVIDUAL'>('ALL');
  const [modalSport, setModalSport] = useState<Sport | null>(null);

  const [photoIdUrl, setPhotoIdUrl] = useState('');
  const [enrollmentProofUrl, setEnrollmentProofUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [uploadingField, setUploadingField] = useState<'photoId' | 'proof' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Sport[]>('/api/sports')
      .then(setSports)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user) {
      apiFetch<AthleteEnrollment[]>('/api/sports/my-enrollments')
        .then(setEnrollments)
        .catch(() => {});
    } else {
      setEnrollments([]);
    }
  }, [user]);

  const enrollmentBySportId = new Map(enrollments.map((e) => [e.sportId, e]));

  const visibleSports =
    filter === 'ALL' ? sports : sports.filter((s) => s.category === filter);

  const openEnrollModal = (sport: Sport) => {
    setError(null);
    if (!user) {
      navigate('/entrar?next=/esportes');
      return;
    }
    const existing = enrollmentBySportId.get(sport.id);
    setPhotoIdUrl(existing?.photoIdUrl || '');
    setEnrollmentProofUrl(existing?.enrollmentProofUrl || '');
    setNotes(existing?.notes || '');
    setModalSport(sport);
  };

  const handleUploadDoc = async (
    field: 'photoId' | 'proof',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ url: string }>('/api/sports/documents/upload', {
        method: 'POST',
        body: formData,
      });
      if (field === 'photoId') setPhotoIdUrl(res.url);
      else setEnrollmentProofUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar documento.');
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleSubmitEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSport) return;
    if (!photoIdUrl || !enrollmentProofUrl) {
      setError('Envie o documento com foto e o atestado de matrícula para concluir a inscrição.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const saved = await apiFetch<AthleteEnrollment>(`/api/sports/${modalSport.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({
          photoIdUrl,
          enrollmentProofUrl,
          notes,
        }),
      });
      setEnrollments((prev) => {
        const filtered = prev.filter((item) => item.sportId !== saved.sportId);
        return [saved, ...filtered];
      });
      setSports((prev) =>
        prev.map((s) =>
          s.id === modalSport.id && !enrollmentBySportId.has(modalSport.id)
            ? { ...s, athletesCount: s.athletesCount + 1 }
            : s
        )
      );
      setModalSport(null);
      setFeedback(`Inscrição em "${saved.sportName}" enviada! Seus documentos ficam restritos à Diretoria de Esportes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar inscrição.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <section className="hero-stage border-b border-inverse-border py-14 text-ink-inverse">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="font-heading text-balance text-5xl font-extrabold uppercase tracking-tight sm:text-6xl">
            Esportes e Modalidades Metralha
          </h1>
          <p className="mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-ink-inverse-muted sm:text-base">
            Escolha sua modalidade coletiva ou individual, envie seus documentos (RG/CNH e atestado
            de matrícula) uma única vez e acompanhe sua frequência nos treinos para competições e
            descontos de atleta.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-subtle pb-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar modalidades">
            {(
              [
                { id: 'ALL', label: `Todas (${sports.length})` },
                {
                  id: 'COLLECTIVE',
                  label: `Coletivos (${sports.filter((s) => s.category === 'COLLECTIVE').length})`,
                },
                {
                  id: 'INDIVIDUAL',
                  label: `Individuais (${sports.filter((s) => s.category === 'INDIVIDUAL').length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                  filter === opt.id
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {filter === opt.id ? '✓ ' : ''}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <div className="mt-6 rounded-xl border border-emerald-300 bg-status-success-bg px-4 py-3 text-sm font-semibold text-status-success-text">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-52 motion-safe:animate-pulse rounded-xl bg-subtle" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSports.map((sport) => {
              const myEnrollment = enrollmentBySportId.get(sport.id);
              const badge = myEnrollment ? STATUS_BADGE[myEnrollment.status] : null;

              return (
                <div
                  key={sport.id}
                  className="flex flex-col justify-between rounded-xl border border-line-subtle bg-surface p-5 shadow-surface"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-inverse px-2.5 py-1 text-[11px] font-bold uppercase text-gold-onDark">
                        {sport.category === 'COLLECTIVE' ? 'Coletivo' : 'Individual'} •{' '}
                        {GENDER_LABEL[sport.gender] || sport.gender}
                      </span>
                      <span className="tabular-nums inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
                        <Users className="h-3.5 w-3.5" />
                        {sport.athletesCount} atleta(s)
                      </span>
                    </div>

                    <h2 className="font-heading mt-3 text-2xl font-extrabold uppercase text-ink-primary">
                      {sport.name}
                    </h2>

                    {sport.scheduleInfo && (
                      <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-secondary">
                        <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-text" />
                        <span>{sport.scheduleInfo}</span>
                      </p>
                    )}

                    {sport.directorName && (
                      <p className="mt-1 text-xs text-ink-muted">
                        Diretor / Responsável:{' '}
                        <strong className="text-ink-primary">{sport.directorName}</strong>
                      </p>
                    )}

                    {myEnrollment && badge && (
                      <div className="mt-4 rounded-lg border border-line-subtle bg-canvas p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${badge.style}`}>
                            {badge.label}
                          </span>
                          <span className="tabular-nums text-xs font-bold text-ink-primary">
                            Frequência: {myEnrollment.attendancePercent}%
                          </span>
                        </div>
                        <p className="mt-1 tabular-nums text-[11px] text-ink-muted">
                          {myEnrollment.presences} presença(s) em {myEnrollment.totalSessions} treino(s)
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEnrollModal(sport)}
                    className={`mt-5 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                      myEnrollment
                        ? 'border border-slate-300 bg-white text-ink-primary hover:bg-subtle'
                        : 'bg-accent-solid text-ink-inverse hover:bg-accent-hover'
                    }`}
                  >
                    <Trophy className="h-4 w-4" />
                    {myEnrollment ? 'Atualizar documentos' : 'Inscrever-se na modalidade'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal de Inscrição + Upload de Documentos */}
      {modalSport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Inscrição em ${modalSport.name}`}
        >
          <div className="fixed inset-0 bg-inverse/75" onClick={() => setModalSport(null)} />
          <form
            onSubmit={handleSubmitEnrollment}
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-xl border border-transparent bg-surface p-6 shadow-elevated"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                  Inscrição de Atleta: {modalSport.name}
                </h3>
                <p className="text-xs text-ink-muted">
                  Seus documentos ficam privados e acessíveis apenas para você e para a Diretoria de
                  Esportes nas inscrições de campeonatos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalSport(null)}
                className="rounded-lg p-1 text-ink-muted hover:bg-subtle hover:text-ink-primary"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-lg bg-status-danger-bg px-3 py-2 text-xs font-semibold text-status-danger-text">
                {error}
              </div>
            )}

            <div className="mt-5 space-y-4">
              {/* Documento com foto */}
              <div className="rounded-xl border border-line-subtle bg-canvas p-4">
                <span className="block text-xs font-bold uppercase text-ink-secondary">
                  1. Documento oficial com foto (RG ou CNH) *
                </span>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white transition hover:bg-emerald-700">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingField === 'photoId'
                      ? 'Enviando...'
                      : photoIdUrl
                        ? 'Trocar arquivo'
                        : 'Enviar PDF / Foto'}
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => handleUploadDoc('photoId', e)}
                      className="hidden"
                    />
                  </label>
                  {photoIdUrl ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-status-success-text">
                      <CheckCircle2 className="h-4 w-4" />
                      Documento anexado
                    </span>
                  ) : (
                    <span className="text-xs text-ink-muted">Obrigatório (até 10 MB)</span>
                  )}
                </div>
              </div>

              {/* Atestado de matrícula */}
              <div className="rounded-xl border border-line-subtle bg-canvas p-4">
                <span className="block text-xs font-bold uppercase text-ink-secondary">
                  2. Atestado de matrícula UFMT atualizado *
                </span>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white transition hover:bg-emerald-700">
                    <FileText className="h-3.5 w-3.5" />
                    {uploadingField === 'proof'
                      ? 'Enviando...'
                      : enrollmentProofUrl
                        ? 'Trocar arquivo'
                        : 'Enviar PDF / Foto'}
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={(e) => handleUploadDoc('proof', e)}
                      className="hidden"
                    />
                  </label>
                  {enrollmentProofUrl ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-status-success-text">
                      <CheckCircle2 className="h-4 w-4" />
                      Atestado anexado
                    </span>
                  ) : (
                    <span className="text-xs text-ink-muted">Obrigatório (até 10 MB)</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Observações (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Posição em quadra, prova que compete, tamanho de uniforme..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-line-input bg-white px-3 py-2 text-sm text-ink-primary"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-line-subtle pt-4">
              <button
                type="button"
                onClick={() => setModalSport(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600 hover:bg-subtle"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingField !== null}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white shadow transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Salvando...' : 'Confirmar Inscrição'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
