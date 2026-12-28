import { Search, X } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
}

interface TableToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  placeholder: string;
  totalFiltered: number;
  totalItems: number;
  filterOptions?: FilterOption[];
  filterValue?: string;
  onFilterChange?: (value: string) => void;
}

export function TableToolbar({
  query,
  onQueryChange,
  placeholder,
  totalFiltered,
  totalItems,
  filterOptions,
  filterValue = 'ALL',
  onFilterChange,
}: TableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-surface p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-line-input bg-white py-2 pl-9 pr-8 text-xs text-ink-primary placeholder:text-ink-muted focus:border-ink-primary focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <span className="whitespace-nowrap rounded-lg bg-canvas px-3 py-1.5 text-xs font-semibold tabular-nums text-ink-secondary">
          {totalFiltered === totalItems
            ? `${totalItems} registro(s)`
            : `${totalFiltered} de ${totalItems} registro(s)`}
        </span>
      </div>

      {filterOptions && filterOptions.length > 0 && onFilterChange && (
        <div className="flex flex-wrap gap-1.5">
          {filterOptions.map((opt) => {
            const active = filterValue === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFilterChange(opt.value)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-600'
                }`}
              >
                {active ? '✓ ' : ''}
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
