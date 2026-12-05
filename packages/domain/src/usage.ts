import type { SkillPackageId } from "./index.js";

/**
 * How a skill was used: "load" is an agent reading the skill to use it in a
 * conversation (the library's own MCP skills_get, or a service such as an MCP
 * server that serves the library's skills); "download" is an install or a zip
 * download. Page views are not use.
 */
export type SkillUseKind = "load" | "download";

/**
 * Where a use came from. "web" is the site and anything else that downloads
 * over the HTTP API as a person; "mcp" is the library's own MCP server. A
 * service reporting loads it served is recorded under its API key's id, such
 * as "company-brain".
 */
export type SkillUseSource = string;

/** Uses of one skill grouped per (kind, source, person), as the store reads them. */
export interface SkillUseRow {
  kind: SkillUseKind;
  /** Null for events recorded before sources were tracked: those were web downloads. */
  source: SkillUseSource | null;
  /** Null for anonymous uses. */
  actorId: string | null;
  uses: number;
  /** Of `uses`, how many fall within the recent window. */
  recentUses: number;
}

export interface SkillUsageRoute {
  source: SkillUseSource;
  uses: number;
  people: number;
}

export interface SkillUsageWindow {
  uses: number;
  /** Distinct signed-in people; anonymous uses count in `uses` only. */
  people: number;
  /** Busiest first. */
  routes: SkillUsageRoute[];
}

/**
 * How much a skill is used, from every route. Counts only: who used it is never
 * part of the answer.
 */
export interface SkillUsage {
  packageId: SkillPackageId;
  /** Length of the `recent` window in days. */
  days: number;
  recent: SkillUsageWindow;
  allTime: SkillUsageWindow;
}

export const SKILL_USAGE_DAYS = 30;

/** Sum the per-person rows into totals and distinct-people counts per route. */
export function summarizeSkillUsage(
  packageId: SkillPackageId,
  rows: SkillUseRow[],
  days: number = SKILL_USAGE_DAYS
): SkillUsage {
  return {
    packageId,
    days,
    recent: summarizeWindow(rows, (row) => row.recentUses),
    allTime: summarizeWindow(rows, (row) => row.uses),
  };
}

function summarizeWindow(
  rows: SkillUseRow[],
  usesOf: (row: SkillUseRow) => number
): SkillUsageWindow {
  const people = new Set<string>();
  const routes = new Map<string, { uses: number; people: Set<string> }>();
  let uses = 0;

  for (const row of rows) {
    const count = usesOf(row);
    if (count <= 0) continue;
    const source = row.source ?? "web";
    const route = routes.get(source) ?? { uses: 0, people: new Set<string>() };
    route.uses += count;
    uses += count;
    if (row.actorId) {
      route.people.add(row.actorId);
      people.add(row.actorId);
    }
    routes.set(source, route);
  }

  return {
    uses,
    people: people.size,
    routes: [...routes.entries()]
      .map(([source, route]) => ({
        source,
        uses: route.uses,
        people: route.people.size,
      }))
      .sort((a, b) => b.uses - a.uses || a.source.localeCompare(b.source)),
  };
}
