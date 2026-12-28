import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalFiltered: number;
  startItem: number;
  endItem: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  page,
  totalPages,
  pageSize,
  totalFiltered,
  startItem,
  endItem,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalFiltered === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-slate-200 bg-canvas px-4 py-3 text-xs text-ink-secondary">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Exibindo <strong className="text-ink-primary">{startItem}–{endItem}</strong> de{' '}
          <strong className="text-ink-primary">{totalFiltered}</strong>
        </span>
        <label className="inline-flex items-center gap-1.5">
          <span>Por página:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-ink-primary"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Anterior
        </button>
        <span className="px-2 font-semibold tabular-nums text-ink-primary">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-40"
        >
          Próxima
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
