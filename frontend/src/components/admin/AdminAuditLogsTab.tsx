import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { apiFetch, formatDateTime } from '../../lib/api';
import { AuditLog } from '../../types';
import { useTableFilter } from '../../hooks/useTableFilter';
import { TableToolbar } from '../ui/TableToolbar';
import { PaginationBar } from '../ui/PaginationBar';

const ACTION_META: Record<string, { label: string; style: string }> = {
  ORDER_DELIVERY_TOGGLED: {
    label: 'Baixa / Entrega',
    style: 'bg-status-success-bg text-status-success-text',
  },
  ORDERS_EXPORTED: {
    label: 'Exportação CSV',
    style: 'bg-subtle text-ink-secondary',
  },
  BOARD_ROLE_UPDATED: {
    label: 'Cargo / Permissão',
    style: 'bg-gold-subtle text-status-warning-text',
  },
  MEMBERSHIP_GRANTED: {
    label: 'Sócio Manual',
    style: 'bg-status-success-bg text-status-success-text',
  },
  PRODUCT_CREATED: {
    label: 'Produto Criado',
    style: 'bg-status-success-bg text-status-success-text',
  },
  PRODUCT_UPDATED: {
    label: 'Produto Editado',
    style: 'bg-subtle text-ink-primary',
  },
  VARIANT_CREATED: {
    label: 'Variação Criada',
    style: 'bg-status-success-bg text-status-success-text',
  },
  VARIANT_UPDATED: {
    label: 'Estoque / Preço',
    style: 'bg-subtle text-ink-primary',
  },
  VARIANT_DELETED: {
    label: 'Variação Apagada',
    style: 'bg-status-danger-bg text-status-danger-text',
  },
  IMAGE_ADDED: {
    label: 'Foto Adicionada',
    style: 'bg-subtle text-ink-secondary',
  },
  IMAGE_UPDATED: {
    label: 'Capa Alterada',
    style: 'bg-subtle text-ink-secondary',
  },
  IMAGE_DELETED: {
    label: 'Foto Removida',
    style: 'bg-status-danger-bg text-status-danger-text',
  },
  COUPON_CREATED: {
    label: 'Cupom Criado',
    style: 'bg-status-success-bg text-status-success-text',
  },
  COUPON_TOGGLED: {
    label: 'Cupom Alternado',
    style: 'bg-gold-subtle text-status-warning-text',
  },
  COUPON_DELETED: {
    label: 'Cupom Excluído',
    style: 'bg-status-danger-bg text-status-danger-text',
  },
  PLAN_CREATED: {
    label: 'Plano Criado',
    style: 'bg-status-success-bg text-status-success-text',
  },
  PLAN_UPDATED: {
    label: 'Plano Editado',
    style: 'bg-subtle text-ink-primary',
  },
  SITE_SETTINGS_UPDATED: {
    label: 'Site Editado',
    style: 'bg-subtle text-ink-primary',
  },
  SPORT_CREATED: {
    label: 'Esporte Criado',
    style: 'bg-status-success-bg text-status-success-text',
  },
  SPORT_UPDATED: {
    label: 'Esporte Editado',
    style: 'bg-subtle text-ink-primary',
  },
  ATHLETE_STATUS_UPDATED: {
    label: 'Validação Atleta',
    style: 'bg-gold-subtle text-status-warning-text',
  },
  TRAINING_CREATED: {
    label: 'Treino Registrado',
    style: 'bg-status-success-bg text-status-success-text',
  },
  TRAINING_ATTENDANCE_SAVED: {
    label: 'Chamada Salva',
    style: 'bg-status-success-bg text-status-success-text',
  },
};

const ROLE_LABELS: Record<string, string> = {
  PRESIDENTE: 'Presidente',
  VICE_PRESIDENTE: 'Vice-Presidente',
  SECRETARIO: 'Secretário',
  FINANCEIRO: 'Financeiro',
  ESPORTES: 'Esportes',
  EVENTOS: 'Eventos',
  ADMIN: 'Diretoria',
  SYSTEM: 'Sistema',
};

export function AdminAuditLogsTab() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');

  const logsTable = useTableFilter<AuditLog>({
    items: logs,
    getSearchValues: (l) => [
      l.actorName,
      l.actorEmail,
      l.actorBoardRole,
      l.action,
      ACTION_META[l.action]?.label,
      l.summary,
      l.targetType,
      l.targetId,
    ],
    initialPageSize: 25,
  });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = actionFilter ? `?action=${encodeURIComponent(actionFilter)}` : '';
      const data = await apiFetch<AuditLog[]>(`/api/admin/audit-logs${qs}`);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-accent-text" />
            <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
              Logs de Auditoria da Diretoria ({logs.length})
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Histórico imutável de quem deu baixa, mudou cargo, alterou estoque, criou ou apagou
            itens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-ink-primary"
          >
            <option value="">Todas as ações</option>
            {Object.entries(ACTION_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold uppercase text-ink-primary hover:bg-subtle"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
        </div>
      </div>

      <TableToolbar
        query={logsTable.query}
        onQueryChange={logsTable.setQuery}
        placeholder="Buscar log por diretor, e-mail, ação, pedido, atleta ou resumo..."
        totalFiltered={logsTable.totalFiltered}
        totalItems={logs.length}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-surface shadow-sm">
        {loading ? (
          <div className="h-48 motion-safe:animate-pulse bg-subtle" />
        ) : (
          <>
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-canvas text-left text-xs font-bold uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Data / Hora</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3">Ação</th>
                  <th className="px-4 py-3">O que foi feito</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logsTable.paginatedItems.map((log) => {
                const meta = ACTION_META[log.action] || {
                  label: log.action,
                  style: 'bg-subtle text-ink-secondary',
                };
                const roleLabel = log.actorBoardRole
                  ? ROLE_LABELS[log.actorBoardRole] || log.actorBoardRole
                  : 'Diretoria';
                return (
                  <tr key={log.id} className="hover:bg-canvas/60">
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-xs text-ink-muted">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="text-xs font-bold text-ink-primary">{log.actorName}</p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="rounded bg-inverse px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-onDark">
                          {roleLabel}
                        </span>
                        <span className="text-[11px] text-ink-muted">{log.actorEmail}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-md px-2.5 py-1 text-xs font-bold ${meta.style}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-ink-primary">
                      {log.summary}
                    </td>
                  </tr>
                );
              })}
                {logsTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-ink-muted">
                      Nenhum registro encontrado para este filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={logsTable.page}
              totalPages={logsTable.totalPages}
              pageSize={logsTable.pageSize}
              totalFiltered={logsTable.totalFiltered}
              startItem={logsTable.startItem}
              endItem={logsTable.endItem}
              onPageChange={logsTable.setPage}
              onPageSizeChange={logsTable.setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
}
