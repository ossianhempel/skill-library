import { sql, type Kysely } from "kysely";
import type { SkillUseRow, UsageEvent } from "@skill-library/domain";
import type { DatabaseSchema } from "./kysely.js";
import type { UsageEventFilter } from "./index.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of a `days`-long window ending at `now`. */
function usageWindowStart(days: number, now: Date): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/**
 * One skill's loads and downloads grouped per (kind, source, person), with how
 * many of each fall in the last `days`. Grouping in SQL keeps the read to one
 * small result however often a skill is used.
 */
export async function loadSkillUseRows(
  db: Kysely<DatabaseSchema>,
  packageId: string,
  days: number,
  now: Date
): Promise<SkillUseRow[]> {
  const since = usageWindowStart(days, now);
  const person = personOf();
  const rows = await usesWithPeople(db)
    .select((eb) => [
      "e.event_type",
      "e.source",
      person.as("actor_id"),
      eb.fn.countAll().as("uses"),
      sql<number>`sum(case when ${sql.ref("e.created_at")} >= ${since} then 1 else 0 end)`.as(
        "recent_uses"
      ),
    ])
    .where("e.package_id", "=", packageId)
    .where("e.event_type", "in", ["load", "download"])
    .groupBy(["e.event_type", "e.source", person])
    .execute();

  return rows.map((row) => ({
    kind: row.event_type as SkillUseRow["kind"],
    source: row.source,
    actorId: row.actor_id,
    // Counts come back as bigint strings on Postgres and numbers on SQL Server.
    uses: Number(row.uses),
    recentUses: Number(row.recent_uses ?? 0),
  }));
}

/**
 * Usage events with the person behind each: a service reports a load by email
 * when the person has not signed in to the library yet, and once they have, that
 * email belongs to their user. Joining on it counts them once, and as the author
 * when they wrote the skill.
 */
function usesWithPeople(db: Kysely<DatabaseSchema>) {
  return db
    .selectFrom("usage_events as e")
    .leftJoin("user as u", (join) =>
      join.on((eb) =>
        eb(sql`lower(${sql.ref("u.email")})`, "=", eb.ref("e.actor_id"))
      )
    );
}

/** The person behind a row of usesWithPeople. */
function personOf() {
  return sql<
    string | null
  >`coalesce(${sql.ref("u.id")}, ${sql.ref("e.actor_id")})`;
}

/** The in-memory store's equivalent of loadSkillUseRows. */
export function memorySkillUseRows(
  events: UsageEvent[],
  packageId: string,
  days: number,
  now: Date
): SkillUseRow[] {
  const rows = new Map<string, SkillUseRow>();
  const sinceMs = usageWindowStart(days, now).getTime();

  for (const event of events) {
    if (event.packageId !== packageId) continue;
    if (event.eventType !== "load" && event.eventType !== "download") continue;
    const source = event.source ?? null;
    const actorId = event.actorId ?? null;
    const key = [event.eventType, source, actorId].join("\u0000");
    const row = rows.get(key) ?? {
      kind: event.eventType,
      source,
      actorId,
      uses: 0,
      recentUses: 0,
    };
    row.uses += 1;
    if (Date.parse(event.createdAt) >= sinceMs) row.recentUses += 1;
    rows.set(key, row);
  }

  return [...rows.values()];
}

/** The id of the user with this email (case-insensitive), if they have signed in. */
export async function findUserIdByEmail(
  db: Kysely<DatabaseSchema>,
  email: string
): Promise<string | undefined> {
  const row = await db
    .selectFrom("user")
    .select("id")
    .where(sql`lower(${sql.ref("email")})`, "=", email.toLowerCase())
    .executeTakeFirst();
  return row?.id;
}

export async function countUsageEvents(
  db: Kysely<DatabaseSchema>,
  filter: UsageEventFilter
): Promise<number> {
  let query = db
    .selectFrom("usage_events")
    .select((eb) => eb.fn.countAll().as("count"))
    .where("workspace_id", "=", filter.workspaceId);

  if (filter.eventType) {
    query = query.where("event_type", "=", filter.eventType);
  }
  if (filter.packageId) {
    query = query.where("package_id", "=", filter.packageId);
  }
  if (filter.versionId) {
    query = query.where("version_id", "=", filter.versionId);
  }

  const row = await query.executeTakeFirst();

  // count is bigint on Postgres (string), int on SQL Server (number) — normalize.
  return Number(row?.count ?? 0);
}

/** The in-memory store's equivalent of countUsageEvents' WHERE clause. */
export function matchesFilter(filter: UsageEventFilter) {
  return (event: UsageEvent) =>
    event.workspaceId === filter.workspaceId &&
    (!filter.eventType || event.eventType === filter.eventType) &&
    (!filter.packageId || event.packageId === filter.packageId) &&
    (!filter.versionId || event.versionId === filter.versionId);
}

/** Per (skill, person) who installed or loaded it, their latest use; for ranking. */
export async function loadLatestUsePerPerson(
  db: Kysely<DatabaseSchema>,
  workspaceId: string
) {
  const person = personOf();
  return await usesWithPeople(db)
    .select((eb) => [
      "e.package_id",
      person.as("actor_id"),
      eb.fn.max("e.created_at").as("last_at"),
    ])
    .where("e.workspace_id", "=", workspaceId)
    // Loading a skill to use it in a conversation counts like installing it.
    .where("e.event_type", "in", ["download", "load"])
    .where("e.package_id", "is not", null)
    .where("e.actor_id", "is not", null)
    .groupBy(["e.package_id", person])
    .execute();
}
