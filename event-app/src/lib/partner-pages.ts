type Page = {
  data: unknown;
  count: number | null;
  error: { code?: string } | null;
  status: number;
};

const pageSize = 500;
// Stop even a server that ignores offsets and continuously returns new IDs.
const maxPages = 1000;

export async function readPartnerPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<Page>,
  key: (row: T) => string,
  emptyOnDenial = false,
): Promise<T[] | null> {
  const rows: T[] = [];
  const seen = new Set<string>();
  let total: number | undefined;

  for (let page = 0; page < maxPages; page++) {
    const { data, count, error, status } = await fetchPage(
      rows.length,
      rows.length + pageSize - 1,
    );
    const denied = status === 401 || status === 403 || error?.code === "42501";
    if (denied && emptyOnDenial) return [];
    if (
      denied ||
      error ||
      status >= 400 ||
      !Array.isArray(data) ||
      data.length > pageSize
    )
      return null;

    // PostgREST's unknown total (*) can also arrive as NaN through the SDK.
    if (count != null && !Number.isNaN(count)) {
      if (
        !Number.isSafeInteger(count) ||
        count < 0 ||
        (total !== undefined && count !== total)
      )
        return null;
      total = count;
    }
    if (total !== undefined && rows.length + data.length > total) return null;
    if (!data.length)
      return total === undefined || total === rows.length ? rows : null;

    for (const row of data as T[]) {
      if (!row || typeof row !== "object") return null;
      const id = key(row);
      if (typeof id !== "string" || !id || seen.has(id)) return null;
      seen.add(id);
      rows.push(row);
    }
    if (rows.length === total) return rows;
  }
  return null;
}
