import { useEffect, useMemo, useState } from 'react';

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export interface UseTableFilterOptions<T> {
  items: T[];
  getSearchValues: (item: T) => Array<string | number | null | undefined>;
  filterPredicate?: (item: T, filterValue: string) => boolean;
  initialFilter?: string;
  initialPageSize?: number;
}

export function useTableFilter<T>({
  items,
  getSearchValues,
  filterPredicate,
  initialFilter = 'ALL',
  initialPageSize = 10,
}: UseTableFilterOptions<T>) {
  const [query, setQuery] = useState('');
  const [filterValue, setFilterValue] = useState(initialFilter);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const filteredItems = useMemo(() => {
    const normQuery = normalizeText(query);
    const digitQuery = digitsOnly(query);

    return items.filter((item) => {
      if (filterPredicate && filterValue !== 'ALL' && !filterPredicate(item, filterValue)) {
        return false;
      }
      if (!normQuery) return true;

      const values = getSearchValues(item);
      for (const raw of values) {
        if (raw === null || raw === undefined) continue;
        const str = String(raw);
        if (normalizeText(str).includes(normQuery)) {
          return true;
        }
        if (digitQuery.length >= 3 && digitsOnly(str).includes(digitQuery)) {
          return true;
        }
      }
      return false;
    });
  }, [items, query, filterValue, getSearchValues, filterPredicate]);

  const totalFiltered = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [query, filterValue, pageSize]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const startItem = totalFiltered === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalFiltered, safePage * pageSize);

  return {
    query,
    setQuery,
    filterValue,
    setFilterValue,
    page: safePage,
    setPage,
    pageSize,
    setPageSize,
    filteredItems,
    paginatedItems,
    totalFiltered,
    totalPages,
    startItem,
    endItem,
    resetFilters: () => {
      setQuery('');
      setFilterValue(initialFilter);
      setPage(1);
    },
  };
}
