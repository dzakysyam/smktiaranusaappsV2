export type SortDirection = "asc" | "desc";

export type SortState = {
  key: string;
  direction: SortDirection;
};

export function normalizeQuery(q: string): string {
  return q.trim().toLowerCase();
}

export function paginateRows<T>(rows: readonly T[], page: number, pageSize: number): {
  items: T[];
  page: number;
  totalPages: number;
  totalRows: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalRows = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: rows.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    totalRows,
  };
}

export function sortRows<T>(
  rows: readonly T[],
  sort: SortState | null,
  getters: Readonly<Record<string, (row: T) => string | number>>,
): T[] {
  if (!sort) return [...rows];
  const getter = getters[sort.key];
  if (!getter) return [...rows];
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = getter(a);
    const vb = getter(b);
    if (typeof va === "number" && typeof vb === "number") {
      return (va - vb) * factor;
    }
    return String(va).localeCompare(String(vb), "id-ID", { numeric: true }) * factor;
  });
}

export function readTableUrlState(
  search: string,
  prefix: string,
  filterKeys: readonly string[],
): {
  query: string;
  filters: Record<string, string>;
  sort: SortState | null;
  page: number;
} {
  const params = new URLSearchParams(search);
  const query = params.get(`${prefix}_q`) ?? "";
  const filters: Record<string, string> = {};
  for (const key of filterKeys) {
    const val = params.get(`${prefix}_${key}`);
    if (val) filters[key] = val;
  }
  const sortKey = params.get(`${prefix}_sort`);
  const sortDir = params.get(`${prefix}_dir`);
  const sort: SortState | null =
    sortKey && (sortDir === "asc" || sortDir === "desc")
      ? { key: sortKey, direction: sortDir }
      : null;
  const rawPage = Number(params.get(`${prefix}_page`) ?? "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  return { query, filters, sort, page };
}

export function writeTableUrlSearch(
  currentSearch: string,
  prefix: string,
  filterKeys: readonly string[],
  state: {
    query: string;
    filters: Record<string, string>;
    sort: SortState | null;
    page: number;
  },
): string {
  const params = new URLSearchParams(currentSearch);
  const setOrDel = (k: string, v: string | null | undefined) => {
    if (v && v.trim()) params.set(k, v.trim());
    else params.delete(k);
  };
  setOrDel(`${prefix}_q`, state.query);
  for (const key of filterKeys) {
    setOrDel(`${prefix}_${key}`, state.filters[key]);
  }
  if (state.sort) {
    params.set(`${prefix}_sort`, state.sort.key);
    params.set(`${prefix}_dir`, state.sort.direction);
  } else {
    params.delete(`${prefix}_sort`);
    params.delete(`${prefix}_dir`);
  }
  if (state.page > 1) params.set(`${prefix}_page`, String(state.page));
  else params.delete(`${prefix}_page`);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function formatTimeWib(date: Date = new Date()): string {
  return `${new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}
