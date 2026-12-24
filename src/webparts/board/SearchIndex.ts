import { Cursor, SearchResult, Hit, Kind, Entry, chunk } from "./model";
type Cell = { Key: string; Value: string };
type Values<T> = T[] | { results: T[] };
function unpack<T>(input: Values<T>): T[] {
  const rows = Array.isArray(input) ? input : input?.results;
  if (!Array.isArray(rows)) throw new Error("search.invalid");
  return rows;
}
interface Result {
  RelevantResults: {
    TotalRows?: number;
    Table: { Rows: Values<{ Cells: Values<Cell> }> };
  };
}
export interface SearchEnvelope {
  PrimaryQueryResult?: Result;
  query?: { PrimaryQueryResult?: Result };
  d?: { query?: { PrimaryQueryResult?: Result } };
}
const word = new RegExp("[\\p{L}\\p{N}]", "u");
function normalize(value: string): string {
  return value.toLowerCase().replace(/^\{([^{}]+)\}$/, "$1");
}
function normalizeLists(input: string[]): string[] {
  const ids = input.map(normalize);
  if (
    ids.length !== 2 ||
    ids[0] === ids[1] ||
    !ids.every((x) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x))
  )
    throw Error("search.invalid");
  return ids;
}
export function searchPath(text: string, start: number, ids: string[]): string {
  if (!Number.isSafeInteger(start) || start < 0 || start > 50000)
    throw new Error("search.limit");
  const lists = normalizeLists(ids);
  const terms = text
    .slice(0, 150)
    .replace(/["\\\x00-\x1f]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((term) => word.test(term));
  if (!terms.length) throw new Error("400");
  const kql =
    "(" +
    lists.map((x) => 'ListId:"' + x + '"').join(" OR ") +
    ") AND " +
    terms.map((x) => '"' + x + '"').join(" AND ");
  return (
    "/_api/search/query?querytext='" +
    encodeURIComponent(kql.replace(/'/g, "''")).replace(/'/g, "%27") +
    "'&selectproperties='ListId,ListItemID'&trimduplicates=false&rowlimit=" +
    (chunk + 1) +
    "&startrow=" +
    start
  );
}
export async function hydrate(
  raw: SearchEnvelope,
  ids: string[],
  start: number,
  read: (kind: Kind, keys: number[]) => Promise<Entry[]>,
): Promise<SearchResult> {
  const result = (
    raw.PrimaryQueryResult ||
    raw.query?.PrimaryQueryResult ||
    raw.d?.query?.PrimaryQueryResult
  )?.RelevantResults;
  if (!result?.Table) throw new Error("search.invalid");
  const lists = normalizeLists(ids);
  const rawRows = unpack(result.Table.Rows),
    rows = rawRows.slice(0, chunk);
  const keys: { list: number; id: number }[] = [];
  for (const row of rows) {
    const data = row?.Cells;
    const cells = Array.isArray(data) ? data : data?.results;
    if (!Array.isArray(cells)) continue;
    const cell = (key: string): string =>
      String(
        cells.find(
          (c) => typeof c?.Key === "string" && c.Key.toLowerCase() === key,
        )?.Value ?? "",
      );
    const list = lists.indexOf(normalize(cell("listid")));
    const value = cell("listitemid"),
      id = Number(value);
    if (list >= 0 && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(id))
      keys.push({ list, id });
  }
  if (rows.length && !keys.length) throw Error("search.invalid");
  const split = (n: number): number[] =>
    keys.filter((x) => x.list === n).map((x) => x.id);
  const [topics, posts] = await Promise.all([
    read("topics", split(0)),
    read("posts", split(1)),
  ]);
  const missing = Array.from(
    new Set(
      posts
        .filter((x) => !topics.some((t) => t.id === x.parent))
        .map((x) => x.parent),
    ),
  );
  if (missing.length) topics.push(...(await read("topics", missing)));
  const hits: Hit[] = [];
  keys.forEach((x) => {
    const reply = x.list === 1 ? posts.find((p) => p.id === x.id) : undefined;
    const topic = topics.find(
      (t) => t.id === (x.list === 1 ? reply?.parent : x.id),
    );
    if (topic) hits.push({ topic, reply });
  });
  const total = result.TotalRows == null ? undefined : Number(result.TotalRows);
  const more =
    rows.length > 0 &&
    (rawRows.length > chunk ||
      (total !== undefined && start + rows.length < total));
  const next: Cursor | undefined = more
    ? { topics: 0, posts: 0, start: start + rows.length }
    : undefined;
  return {
    source: "search",
    hits,
    next,
    total,
    dropped: rows.length - hits.length,
  };
}
