"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  formatTimeWib,
  normalizeQuery,
  paginateRows,
  readTableUrlState,
  sortRows,
  writeTableUrlSearch,
  type SortState,
} from "@/lib/data-table-utils";
import { CaretDown, CaretLeft, CaretRight, CaretUp, Columns, Funnel, X } from "./icons";
import { SentraRobotPoster } from "@/components/robot/SentraRobotPoster";

export type DataTableColumn<T> = {
  key: string;
  label: string;
  priority: 1 | 2 | 3;
  align?: "left" | "right";
  sticky?: "left" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
};

export type DataTableFilter<T> = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  match: (row: T, value: string) => boolean;
};

type Props<T> = {
  rows: readonly T[];
  rowKey: (row: T) => string;
  columns: readonly DataTableColumn<T>[];
  filters?: readonly DataTableFilter<T>[];
  searchPlaceholder?: string;
  searchMatch?: (row: T, query: string) => boolean;
  urlPrefix?: string;
  pageSize?: number;
  loading?: boolean;
  error?: string;
  denied?: string;
  onRetry?: () => void;
  emptyMessage: string;
  emptyHint?: string;
  updatedAt?: string;
  caption?: string;
  showEmptyIllustration?: boolean;
};

type TableState = {
  query: string;
  filters: Record<string, string>;
  sort: SortState | null;
  page: number;
};

const EMPTY_STATE: TableState = { query: "", filters: {}, sort: null, page: 1 };
const URL_EVENT = "sentra:dt-url";

function subscribeLocation(cb: () => void) {
  window.addEventListener("popstate", cb);
  window.addEventListener(URL_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(URL_EVENT, cb);
  };
}

export function DataTable<T>({
  rows,
  rowKey,
  columns,
  filters = [],
  searchPlaceholder = "Cari data",
  searchMatch,
  urlPrefix,
  pageSize = 25,
  loading = false,
  error = "",
  denied = "",
  onRetry,
  emptyMessage,
  emptyHint,
  updatedAt,
  caption,
  showEmptyIllustration = true,
}: Props<T>) {
  const filterKeys = useMemo(() => filters.map(f => f.key), [filters]);
  const [localState, setLocalState] = useState<TableState>(EMPTY_STATE);
  const urlSearch = useSyncExternalStore(
    subscribeLocation,
    () => (urlPrefix ? window.location.search : ""),
    () => "",
  );
  const [showPriority3, setShowPriority3] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [scrollEdge, setScrollEdge] = useState({ left: false, right: false });
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const tableState = useMemo(
    () => (urlPrefix ? readTableUrlState(urlSearch, urlPrefix, filterKeys) : localState),
    [urlPrefix, urlSearch, filterKeys, localState],
  );

  const updateState = useCallback(
    (updater: (prev: TableState) => TableState) => {
      if (urlPrefix && typeof window !== "undefined") {
        const current = readTableUrlState(window.location.search, urlPrefix, filterKeys);
        const next = updater(current);
        const nextSearch = writeTableUrlSearch(window.location.search, urlPrefix, filterKeys, next);
        const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
        window.history.replaceState(null, "", nextUrl);
        window.dispatchEvent(new Event(URL_EVENT));
        return;
      }
      setLocalState(updater);
    },
    [urlPrefix, filterKeys],
  );

  const { query, filters: activeFilters, sort, page } = tableState;
  const hasPriority3 = useMemo(() => columns.some(c => c.priority === 3), [columns]);
  const priority3Count = useMemo(() => columns.filter(c => c.priority === 3).length, [columns]);

  const sortGetters = useMemo(() => {
    const map: Record<string, (row: T) => string | number> = {};
    for (const col of columns) {
      if (col.sortValue) map[col.key] = col.sortValue;
    }
    return map;
  }, [columns]);

  const filtered = useMemo(() => {
    const q = normalizeQuery(query);
    const list = rows.filter(row => {
      if (q && searchMatch && !searchMatch(row, q)) return false;
      for (const f of filters) {
        const val = activeFilters[f.key];
        if (val && !f.match(row, val)) return false;
      }
      return true;
    });
    return sortRows(list, sort, sortGetters);
  }, [rows, query, searchMatch, filters, activeFilters, sort, sortGetters]);

  const paged = useMemo(() => paginateRows(filtered, page, pageSize), [filtered, page, pageSize]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const updateEdge = () => {
      const max = el.scrollWidth - el.clientWidth;
      setScrollEdge({
        left: el.scrollLeft > 4,
        right: max > 4 && el.scrollLeft < max - 4,
      });
    };
    updateEdge();
    window.addEventListener("resize", updateEdge);
    return () => window.removeEventListener("resize", updateEdge);
  }, [paged.items.length, showPriority3]);

  const clearFilterKey = useCallback(
    (key: string) => {
      updateState(prev => {
        const copy = { ...prev.filters };
        delete copy[key];
        return { ...prev, filters: copy, page: 1 };
      });
    },
    [updateState],
  );

  const chips = useMemo(() => {
    const list: { key: string; label: string; clear: () => void }[] = [];
    if (query.trim()) {
      list.push({
        key: "_q",
        label: `Cari: ${query.trim()}`,
        clear: () => updateState(prev => ({ ...prev, query: "", page: 1 })),
      });
    }
    for (const f of filters) {
      const val = activeFilters[f.key];
      if (!val) continue;
      const optLabel = f.options.find(o => o.value === val)?.label ?? val;
      list.push({
        key: f.key,
        label: `${f.label}: ${optLabel}`,
        clear: () => clearFilterKey(f.key),
      });
    }
    return list;
  }, [query, filters, activeFilters, updateState, clearFilterKey]);

  const toggleSort = (colKey: string) => {
    updateState(prev => {
      const nextSort: SortState | null =
        !prev.sort || prev.sort.key !== colKey
          ? { key: colKey, direction: "desc" }
          : prev.sort.direction === "desc"
            ? { key: colKey, direction: "asc" }
            : null;
      return { ...prev, sort: nextSort, page: 1 };
    });
  };

  const setFilterValue = (key: string, val: string) => {
    updateState(prev => {
      const next = { ...prev.filters };
      if (val) next[key] = val;
      else delete next[key];
      return { ...prev, filters: next, page: 1 };
    });
  };

  const clearAll = () => updateState(() => EMPTY_STATE);

  if (denied) {
    return (
      <div className="dt-state dt-state-denied dt-state-with-robot" role="alert">
        {showEmptyIllustration ? (
          <SentraRobotPoster expression="shrug" size="sm" staticOnly />
        ) : null}
        <div>
          <strong>Akses ditolak</strong>
          <p>{denied}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dt-state dt-state-error" role="alert">
        <div>
          <strong>Data belum berhasil dimuat</strong>
          <p>{error}</p>
        </div>
        {onRetry ? (
          <button type="button" className="button-secondary dt-touch-btn" onClick={onRetry}>
            Coba lagi
          </button>
        ) : null}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="dt-skeleton" aria-busy="true" aria-label="Memuat baris data">
        <div className="skeleton-line skeleton-row" />
        <div className="skeleton-line skeleton-row" />
        <div className="skeleton-line skeleton-row" />
      </div>
    );
  }

  const sortableColumns = columns.filter(c => c.sortValue);
  const priority1Cols = columns.filter(c => c.priority === 1);
  const secondaryCols = columns.filter(c => c.priority !== 1 && c.sticky !== "right");
  const actionCol = columns.find(c => c.sticky === "right");
  const freshnessText = updatedAt ? `Diperbarui ${updatedAt}` : `Diperbarui ${formatTimeWib()}`;

  return (
    <div className="dt-wrap">
      <div className="dt-toolbar">
        <div className="dt-toolbar-desktop">
          {searchMatch ? (
            <label className="dt-search-label">
              <span className="sr-only">{searchPlaceholder}</span>
              <input
                type="search"
                value={query}
                onChange={e => updateState(prev => ({ ...prev, query: e.target.value, page: 1 }))}
                placeholder={searchPlaceholder}
              />
            </label>
          ) : null}

          {filters.map(f => (
            <label key={f.key} className="dt-filter-select">
              <span className="sr-only">{f.label}</span>
              <select
                aria-label={f.label}
                value={activeFilters[f.key] ?? ""}
                onChange={e => setFilterValue(f.key, e.target.value)}
              >
                <option value="">Semua {f.label.toLowerCase()}</option>
                {f.options.map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}

          {hasPriority3 ? (
            <button
              type="button"
              className="button-secondary dt-cols-toggle dt-touch-btn"
              aria-pressed={showPriority3}
              onClick={() => setShowPriority3(v => !v)}
            >
              <Columns size={16} weight="regular" aria-hidden="true" />
              <span>{showPriority3 ? "Sembunyikan kolom" : `Kolom (${priority3Count})`}</span>
            </button>
          ) : null}
        </div>

        <div className="dt-toolbar-mobile">
          <button
            type="button"
            className="button-secondary dt-touch-btn"
            onClick={() => setSheetOpen(true)}
          >
            <Funnel size={16} weight="regular" aria-hidden="true" />
            <span>Filter &amp; Urutkan{chips.length ? ` (${chips.length})` : ""}</span>
          </button>
        </div>

        <span className="dt-freshness">{freshnessText}</span>
      </div>

      {chips.length > 0 ? (
        <div className="dt-chips" aria-label="Filter aktif">
          {chips.map(c => (
            <button
              key={c.key}
              type="button"
              className="dt-chip"
              onClick={c.clear}
              aria-label={`Hapus filter ${c.label}`}
            >
              <span>{c.label}</span>
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="dt-chip-clear" onClick={clearAll}>
            Atur ulang filter
          </button>
        </div>
      ) : null}

      {paged.items.length === 0 ? (
        <div className="dt-state dt-state-empty dt-state-with-robot">
          {showEmptyIllustration ? (
            <SentraRobotPoster expression="shrug" size="sm" staticOnly />
          ) : null}
          <div>
            <strong>{rows.length === 0 ? emptyMessage : "Tidak ada baris yang cocok dengan filter"}</strong>
            {rows.length === 0 && emptyHint ? <p>{emptyHint}</p> : null}
            {rows.length > 0 ? (
              <button type="button" className="button-secondary dt-touch-btn" onClick={clearAll}>
                Hapus filter aktif
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            onScroll={() => {
              const el = scrollRef.current;
              if (!el) return;
              const max = el.scrollWidth - el.clientWidth;
              setScrollEdge({
                left: el.scrollLeft > 4,
                right: max > 4 && el.scrollLeft < max - 4,
              });
            }}
            className={`dt-scroll${showPriority3 ? " show-p3" : ""}${scrollEdge.left ? " is-left" : ""}${scrollEdge.right ? " is-right" : ""}`}
          >
            <table className="dt-table">
              {caption ? <caption className="sr-only">{caption}</caption> : null}
              <thead>
                <tr>
                  {columns.map(col => {
                    const isSorted = sort?.key === col.key;
                    const classes = [
                      `dt-prio-${col.priority}`,
                      col.align === "right" ? "num-col" : "",
                      col.sticky === "left" ? "dt-sticky-left" : "",
                      col.sticky === "right" ? "dt-sticky-right" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <th key={col.key} className={classes}>
                        {col.sortValue ? (
                          <button
                            type="button"
                            className="dt-sort-btn"
                            onClick={() => toggleSort(col.key)}
                          >
                            <span>{col.label}</span>
                            {isSorted ? (
                              sort.direction === "asc" ? (
                                <CaretUp size={13} weight="bold" aria-hidden="true" />
                              ) : (
                                <CaretDown size={13} weight="bold" aria-hidden="true" />
                              )
                            ) : null}
                          </button>
                        ) : (
                          col.label
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {paged.items.map(row => (
                  <tr key={rowKey(row)}>
                    {columns.map(col => {
                      const classes = [
                        `dt-prio-${col.priority}`,
                        col.align === "right" ? "num-col" : "",
                        col.sticky === "left" ? "dt-sticky-left" : "",
                        col.sticky === "right" ? "dt-sticky-right" : "",
                      ]
                        .filter(Boolean)
                        .join(" ");
                      return (
                        <td key={col.key} className={classes}>
                          {col.render(row)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="dt-mobile-cards" aria-label={caption || "Daftar data"}>
            {paged.items.map(row => {
              const id = rowKey(row);
              const isOpen = Boolean(expanded[id]);
              return (
                <article key={id} className="dt-card">
                  <div className="dt-card-main">
                    <div className="dt-card-fields">
                      {priority1Cols
                        .filter(c => c.sticky !== "right")
                        .map(col => (
                          <div
                            key={col.key}
                            className={`dt-card-field${col.align === "right" ? " dt-card-num" : ""}`}
                          >
                            <span className="dt-card-label">{col.label}</span>
                            <div className="dt-card-val">{col.render(row)}</div>
                          </div>
                        ))}
                    </div>
                    {(secondaryCols.length > 0 || actionCol) ? (
                      <button
                        type="button"
                        className="button-secondary dt-card-expand dt-touch-btn"
                        aria-expanded={isOpen}
                        onClick={() => setExpanded(prev => ({ ...prev, [id]: !prev[id] }))}
                      >
                        {isOpen ? "Tutup detail" : "Detail"}
                      </button>
                    ) : null}
                  </div>

                  {isOpen ? (
                    <div className="dt-card-details">
                      {secondaryCols.map(col => (
                        <div key={col.key} className="dt-card-detail-row">
                          <span className="dt-card-label">{col.label}</span>
                          <div className="dt-card-val">{col.render(row)}</div>
                        </div>
                      ))}
                      {actionCol ? (
                        <div className="dt-card-actions">{actionCol.render(row)}</div>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </>
      )}

      {paged.totalRows > pageSize ? (
        <div className="dt-pager">
          <span className="dt-freshness">
            Menampilkan {paged.items.length} dari {paged.totalRows} baris
          </span>
          <div className="dt-pager-actions">
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              disabled={paged.page <= 1}
              onClick={() => updateState(prev => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
            >
              <CaretLeft size={15} weight="bold" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <span className="pager-state">
              Hal {paged.page} / {paged.totalPages}
            </span>
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              disabled={paged.page >= paged.totalPages}
              onClick={() =>
                updateState(prev => ({ ...prev, page: Math.min(paged.totalPages, prev.page + 1) }))
              }
            >
              <span>Berikutnya</span>
              <CaretRight size={15} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {sheetOpen ? (
        <div className="dt-sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div
            className="dt-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Filter dan urutkan"
            onClick={e => e.stopPropagation()}
          >
            <div className="dt-sheet-head">
              <strong>Filter &amp; Urutkan</strong>
              <button
                type="button"
                className="button-secondary dt-touch-btn"
                onClick={() => setSheetOpen(false)}
              >
                Tutup
              </button>
            </div>
            <div className="dt-sheet-body">
              {searchMatch ? (
                <label>
                  Cari
                  <input
                    type="search"
                    value={query}
                    onChange={e => updateState(prev => ({ ...prev, query: e.target.value, page: 1 }))}
                    placeholder={searchPlaceholder}
                  />
                </label>
              ) : null}
              {filters.map(f => (
                <label key={f.key}>
                  {f.label}
                  <select
                    value={activeFilters[f.key] ?? ""}
                    onChange={e => setFilterValue(f.key, e.target.value)}
                  >
                    <option value="">Semua</option>
                    {f.options.map(o => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              {sortableColumns.length > 0 ? (
                <label>
                  Urutkan
                  <select
                    value={sort ? `${sort.key}:${sort.direction}` : ""}
                    onChange={e => {
                      const v = e.target.value;
                      if (!v) updateState(prev => ({ ...prev, sort: null, page: 1 }));
                      else {
                        const [key, dir] = v.split(":");
                        updateState(prev => ({
                          ...prev,
                          sort: { key, direction: dir === "asc" ? "asc" : "desc" },
                          page: 1,
                        }));
                      }
                    }}
                  >
                    <option value="">Urutan bawaan</option>
                    {sortableColumns.map(col => (
                      <option key={`${col.key}:desc`} value={`${col.key}:desc`}>
                        {col.label} (tertinggi / terbaru)
                      </option>
                    ))}
                    {sortableColumns.map(col => (
                      <option key={`${col.key}:asc`} value={`${col.key}:asc`}>
                        {col.label} (terendah / terlama)
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
            <div className="dt-sheet-foot">
              <button
                type="button"
                className="button-secondary dt-touch-btn"
                onClick={() => {
                  clearAll();
                  setSheetOpen(false);
                }}
              >
                Atur ulang
              </button>
              <button type="button" className="dt-touch-btn" onClick={() => setSheetOpen(false)}>
                Terapkan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MobileActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="mobile-action-bar" aria-label="Aksi cepat layar">
      {children}
    </div>
  );
}
