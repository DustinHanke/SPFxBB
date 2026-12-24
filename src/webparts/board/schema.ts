// Shared by the browser and the Node 24 tenant checker. Keep this module dependency free.
export interface Spec {
  name: string;
  template: number;
  read?: number;
  write?: number;
  recommendVersioning?: boolean;
  fields: Record<string, string | undefined>;
  request?: boolean;
}
export interface Matrix {
  lists: Spec[];
  version: string;
  index: string;
  requestField: string;
  requestType: string;
}
export interface Field {
  InternalName: string;
  TypeAsString: string;
  Indexed: boolean;
  EnforceUniqueValues: boolean;
  Required: boolean;
}
export interface Metadata {
  BaseTemplate: number;
  ReadSecurity: number;
  WriteSecurity: number;
  EnableVersioning: boolean;
  EffectiveBasePermissions: { Low: string | number };
}
export interface Probe {
  name: string;
  meta?: Metadata;
  fields?: Field[];
  error?: string;
}
export interface Issue {
  list: string;
  field?: string;
  code: string;
  severity: "error" | "warning";
}
export interface SchemaReport {
  version: string;
  issues: Issue[];
  probes: Probe[];
  ok: boolean;
  enabled: string[];
}
export type Role = "owner" | "member" | "reader";
export function usable(matrix: Matrix, field?: Field): boolean {
  return (
    field?.InternalName === matrix.requestField &&
    field.TypeAsString === matrix.requestType &&
    field.Indexed === true &&
    field.EnforceUniqueValues === true
  );
}
export function assess(
  matrix: Matrix,
  probes: Probe[],
  marker: string | undefined,
  role: Role = "owner",
): SchemaReport {
  const issues: Issue[] = [],
    enabled: string[] = [];
  function issue(
    list: string,
    code: string,
    field?: string,
    warning = false,
  ): void {
    issues.push({ list, field, code, severity: warning ? "warning" : "error" });
  }
  if (marker === undefined) issue("BBSchemaVersion", "schema.unreadable");
  else if (marker && marker !== matrix.version && marker !== "1.0")
    issue("BBSchemaVersion", "schema.unsupported");
  for (const spec of matrix.lists) {
    const name = spec.name,
      p = probes.find((x) => x.name === name);
    if (role === "reader" && name === "BBReports") {
      if (!p || !(["401", "403", "404"].indexOf(p.error || "") >= 0))
        issue(name, "permission.reports");
      continue;
    }
    if (p?.error || !p?.meta) {
      issue(
        name,
        p?.error === "403"
          ? "permission.read"
          : p?.error === "404"
            ? "list.missing"
            : "schema.unreadable",
      );
      continue;
    }
    const m = p.meta,
      low = Number(m.EffectiveBasePermissions?.Low);
    const memberWrite =
      role === "member" && ["BBForums", "BBControls"].indexOf(name) < 0;
    const edit =
      role === "owner" ||
      (memberWrite && name !== "BBFiles" && name !== "BBReports");
    if (
      !Number.isInteger(low) ||
      !(low & 1) ||
      !!(low & 2) !== (role === "owner" || memberWrite) ||
      !!(low & 4) !== edit ||
      (role !== "owner" && !!(low & (8 | 2048)))
    )
      issue(name, "permission.level");
    if (m.BaseTemplate !== spec.template) issue(name, "list.type");
    if (spec.template === 101) {
      if (spec.recommendVersioning && !m.EnableVersioning)
        issue(name, "history.disabled", undefined, true);
      continue;
    }
    if (m.ReadSecurity !== spec.read || m.WriteSecurity !== spec.write)
      issue(name, "permission.items");
    if (!m.EnableVersioning) issue(name, "history.disabled");
    if (!p.fields) {
      issue(name, "schema.unreadable");
      continue;
    }
    for (const key of Object.keys(spec.fields)) {
      const field = p.fields.find((x) => x.InternalName === key);
      if (!field) issue(name, "field.missing", key);
      else {
        if (field.TypeAsString !== spec.fields[key])
          issue(name, "field.type", key);
        if (!field.Required) issue(name, "field.optional", key);
        if (key === matrix.index && !field.Indexed)
          issue(name, "field.noindex", key);
      }
    }
    if (spec.request) {
      const f = p.fields.find((x) => x.InternalName === matrix.requestField);
      if (usable(matrix, f)) enabled.push(name);
      else if (!f)
        issue(
          name,
          marker === matrix.version ? "field.missing" : "request.legacy",
          matrix.requestField,
          marker !== matrix.version,
        );
      else {
        if (f.TypeAsString !== matrix.requestType)
          issue(name, "field.type", matrix.requestField);
        if (!f.Indexed) issue(name, "field.noindex", matrix.requestField);
        if (!f.EnforceUniqueValues)
          issue(name, "field.nonunique", matrix.requestField);
      }
    }
  }
  if (marker === "" && enabled.length)
    issue("BBSchemaVersion", "schema.unmarked", undefined, true);
  const ok = issues.every((i) => i.severity !== "error");
  return {
    issues,
    enabled,
    probes,
    ok,
    version: marker || (ok && !enabled.length ? "1.0" : "unknown"),
  };
}
