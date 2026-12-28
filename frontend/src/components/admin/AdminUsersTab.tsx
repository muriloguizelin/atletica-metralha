import { useCallback, useEffect, useState } from 'react';
import { Crown, Save, ShieldCheck, UserCheck, X } from 'lucide-react';
import { apiFetch, formatDateTime } from '../../lib/api';
import { AdminPlan, AdminUser, BoardPermission, BoardRole } from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

const BOARD_ROLE_OPTIONS: {
  value: BoardRole | '';
  label: string;
  fullAccess?: boolean;
  defaultPerms: BoardPermission[];
}[] = [
  { value: '', label: 'Aluno (sem acesso à Diretoria)', defaultPerms: [] },
  {
    value: 'PRESIDENTE',
    label: 'Presidente (Acesso Total)',
    fullAccess: true,
    defaultPerms: ['ORDERS', 'CATALOG', 'COUPONS', 'PLANS', 'SPORTS', 'FINANCE', 'EVENTS', 'SITE', 'USERS', 'AUDIT_LOGS'],
  },
  {
    value: 'VICE_PRESIDENTE',
    label: 'Vice-Presidente (Acesso Total)',
    fullAccess: true,
    defaultPerms: ['ORDERS', 'CATALOG', 'COUPONS', 'PLANS', 'SPORTS', 'FINANCE', 'EVENTS', 'SITE', 'USERS', 'AUDIT_LOGS'],
  },
  {
    value: 'SECRETARIO',
    label: 'Secretário (Acesso Total)',
    fullAccess: true,
    defaultPerms: ['ORDERS', 'CATALOG', 'COUPONS', 'PLANS', 'SPORTS', 'FINANCE', 'EVENTS', 'SITE', 'USERS', 'AUDIT_LOGS'],
  },
  {
    value: 'FINANCEIRO',
    label: 'Financeiro (setorial)',
    defaultPerms: ['FINANCE', 'ORDERS', 'COUPONS', 'PLANS'],
  },
  {
    value: 'ESPORTES',
    label: 'Esportes (setorial)',
    defaultPerms: ['SPORTS', 'CATALOG'],
  },
  {
    value: 'EVENTOS',
    label: 'Eventos (setorial)',
    defaultPerms: ['EVENTS', 'CATALOG', 'COUPONS', 'ORDERS'],
  },
];

const PERMISSION_LABELS: { key: BoardPermission; label: string }[] = [
  { key: 'FINANCE', label: 'Financeiro (Caixa, Pix & PDV)' },
  { key: 'EVENTS', label: 'Eventos, Portaria QR & Promoters' },
  { key: 'ORDERS', label: 'Pedidos & Baixas' },
  { key: 'CATALOG', label: 'Catálogo, Estoque & Intermed' },
  { key: 'SPORTS', label: 'Esportes, Atletas & Chamada' },
  { key: 'COUPONS', label: 'Cupons de Desconto' },
  { key: 'PLANS', label: 'Planos de Sócio' },
  { key: 'SITE', label: 'Personalizar Site' },
  { key: 'AUDIT_LOGS', label: 'Ver Logs de Auditoria' },
];

export const BOARD_ROLE_LABEL: Record<string, string> = {
  PRESIDENTE: 'Presidente',
  VICE_PRESIDENTE: 'Vice-Presidente',
  SECRETARIO: 'Secretário',
  FINANCEIRO: 'Financeiro',
  ESPORTES: 'Esportes',
  EVENTOS: 'Eventos',
};

export function AdminUsersTab({ onNotify }: { onNotify: (msg: string) => void }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<AdminPlan[]>([]);
  const [selectedPlanByUser, setSelectedPlanByUser] = useState<Record<number, number>>({});

  const usersTable = useTableFilter<AdminUser>({
    items: users,
    getSearchValues: (u) => [
      u.name,
      u.email,
      u.ra,
      u.cpf,
      u.boardRole ? BOARD_ROLE_LABEL[u.boardRole] || u.boardRole : 'Aluno',
      u.activePlanName,
    ],
    filterPredicate: (u, f) => {
      if (f === 'BOARD') return u.role === 'ADMIN';
      if (f === 'MEMBERS') return u.activeMember;
      if (f === 'STUDENTS') return u.role === 'STUDENT';
      return true;
    },
    initialPageSize: 10,
  });

  // Modal/drawer de edição de cargo e permissões
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [draftRole, setDraftRole] = useState<BoardRole | ''>('');
  const [draftPerms, setDraftPerms] = useState<BoardPermission[]>([]);
  const [savingRole, setSavingRole] = useState(false);

  const load = useCallback(async () => {
    const [u, p] = await Promise.all([
      apiFetch<AdminUser[]>('/api/admin/users'),
      apiFetch<AdminPlan[]>('/api/admin/plans'),
    ]);
    setUsers(u);
    setPlans(p);
    if (p.length > 0) {
      const defaults: Record<number, number> = {};
      for (const user of u) defaults[user.id] = p[0].id;
      setSelectedPlanByUser(defaults);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openRoleEditor = (u: AdminUser) => {
    setEditingUser(u);
    setDraftRole(u.boardRole || (u.role === 'ADMIN' ? 'PRESIDENTE' : ''));
    setDraftPerms(u.boardPermissions || []);
  };

  const handleRoleChange = (next: BoardRole | '') => {
    setDraftRole(next);
    const meta = BOARD_ROLE_OPTIONS.find((o) => o.value === next);
    setDraftPerms(meta ? [...meta.defaultPerms] : []);
  };

  const togglePerm = (perm: BoardPermission) => {
    setDraftPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const saveBoardAccess = async () => {
    if (!editingUser) return;
    setSavingRole(true);
    try {
      const updated = await apiFetch<AdminUser>(
        `/api/admin/users/${editingUser.id}/board-access`,
        {
          method: 'PUT',
          body: JSON.stringify({
            boardRole: draftRole || null,
            permissions: draftPerms,
          }),
        }
      );
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setEditingUser(null);
      onNotify(
        updated.boardRole
          ? `Cargo de ${updated.name} definido para ${BOARD_ROLE_LABEL[updated.boardRole] || updated.boardRole}.`
          : `${updated.name} removido da Diretoria (agora é Aluno).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao salvar cargo/permissões.');
    } finally {
      setSavingRole(false);
    }
  };

  const grantMembership = async (u: AdminUser) => {
    const planId = selectedPlanByUser[u.id] || plans[0]?.id;
    if (!planId) return;
    try {
      const updated = await apiFetch<AdminUser>(`/api/admin/users/${u.id}/grant-membership`, {
        method: 'POST',
        body: JSON.stringify({ planId }),
      });
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      onNotify(`Associação ativada manualmente para ${updated.name}!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao ativar associação.');
    }
  };

  const isExecutiveDraft =
    draftRole === 'PRESIDENTE' || draftRole === 'VICE_PRESIDENTE' || draftRole === 'SECRETARIO';

  return (
    <div className="mt-6 space-y-4">
      <div>
        <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
          Diretoria, Cargos e Sócios ({users.length})
        </h2>
        <p className="text-xs text-ink-muted">
          Presidente, Vice-Presidente e Secretário têm acesso total e definem o que Financeiro,
          Esportes e Eventos podem acessar.
        </p>
      </div>

      <TableToolbar
        query={usersTable.query}
        onQueryChange={usersTable.setQuery}
        placeholder="Buscar usuário por nome, e-mail, CPF, RA, cargo ou plano..."
        totalFiltered={usersTable.totalFiltered}
        totalItems={users.length}
        filterValue={usersTable.filterValue}
        onFilterChange={usersTable.setFilterValue}
        filterOptions={[
          { value: 'ALL', label: 'Todos' },
          { value: 'BOARD', label: 'Diretoria' },
          { value: 'MEMBERS', label: 'Sócios Ativos' },
          { value: 'STUDENTS', label: 'Alunos' },
        ]}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Usuário</th>
              <th className="px-4 py-3">RA / CPF</th>
              <th className="px-4 py-3">Status Sócio</th>
              <th className="px-4 py-3">Ativar Sócio Manual</th>
              <th className="px-4 py-3">Cargo na Diretoria</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usersTable.paginatedItems.map((u) => {
              const roleLabel = u.boardRole
                ? BOARD_ROLE_LABEL[u.boardRole] || u.boardRole
                : u.role === 'ADMIN'
                  ? 'Diretoria'
                  : 'Aluno';
              const isExec =
                u.boardRole === 'PRESIDENTE' ||
                u.boardRole === 'VICE_PRESIDENTE' ||
                u.boardRole === 'SECRETARIO';

              return (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink-primary">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>RA: {u.ra || '—'}</div>
                    <div>CPF: {u.cpf || '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    {u.activeMember ? (
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                          <Crown className="h-3 w-3" />
                          Sócio Ativo
                        </span>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {u.activePlanName} até {formatDateTime(u.membershipEndsAt)}
                        </p>
                      </div>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500">
                        Não sócio
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedPlanByUser[u.id] || ''}
                        onChange={(e) =>
                          setSelectedPlanByUser((prev) => ({
                            ...prev,
                            [u.id]: Number(e.target.value),
                          }))
                        }
                        className="max-w-[165px] rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      >
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => grantMembership(u)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Ativar
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-1">
                      <button
                        type="button"
                        onClick={() => openRoleEditor(u)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          isExec
                            ? 'bg-inverse text-gold-onDark hover:bg-inverse-elevated'
                            : u.role === 'ADMIN'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border border-slate-300 bg-white text-slate-700 hover:border-inverse'
                        }`}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {roleLabel}
                      </button>
                      {u.role === 'ADMIN' && !isExec && u.boardPermissions.length > 0 && (
                        <span className="text-[10px] font-medium text-ink-muted">
                          {u.boardPermissions.length} permissão(ões)
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {usersTable.paginatedItems.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-muted">
                  Nenhum usuário encontrado para esta busca.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <PaginationBar
          page={usersTable.page}
          totalPages={usersTable.totalPages}
          pageSize={usersTable.pageSize}
          totalFiltered={usersTable.totalFiltered}
          startItem={usersTable.startItem}
          endItem={usersTable.endItem}
          onPageChange={usersTable.setPage}
          onPageSizeChange={usersTable.setPageSize}
        />
      </div>

      {/* Modal de edição de Cargo e Permissões */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Definir cargo e permissões"
        >
          <div className="fixed inset-0 bg-inverse/75" onClick={() => setEditingUser(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-surface p-6 shadow-elevated">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                  Cargo na Diretoria
                </h3>
                <p className="text-xs text-ink-muted">
                  {editingUser.name} ({editingUser.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-ink-muted hover:bg-subtle hover:text-ink-primary"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-ink-secondary">
                  Selecione o Cargo
                </label>
                <select
                  value={draftRole}
                  onChange={(e) => handleRoleChange(e.target.value as BoardRole | '')}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-ink-primary"
                >
                  {BOARD_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value || 'STUDENT'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {isExecutiveDraft && (
                <div className="rounded-xl bg-status-success-bg px-3.5 py-2.5 text-xs font-semibold text-status-success-text">
                  Este cargo faz parte da Executiva e possui <strong>Acesso Total</strong> ao Portal
                  da Diretoria, incluindo gerenciamento de cargos e logs de auditoria.
                </div>
              )}

              {draftRole && !isExecutiveDraft && (
                <div>
                  <span className="block text-xs font-bold uppercase text-ink-secondary">
                    Permissões liberadas para este diretor
                  </span>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Marque exatamente quais áreas este membro poderá acessar:
                  </p>
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {PERMISSION_LABELS.map((perm) => {
                      const checked = draftPerms.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => togglePerm(perm.key)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                          }`}
                        >
                          <span>{checked ? '✓' : '+'}</span>
                          <span>{perm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold uppercase text-slate-600 hover:bg-subtle"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={savingRole}
                onClick={saveBoardAccess}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white shadow hover:bg-emerald-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingRole ? 'Salvando...' : 'Salvar Cargo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
