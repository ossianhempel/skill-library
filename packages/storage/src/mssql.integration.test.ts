import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  SkillPackage,
  SkillVersion,
  Workspace,
} from "@skill-library/domain";
import { summarizeSkillUsage } from "@skill-library/domain";
import { createKyselyInstance } from "./kysely.js";
import { createRegistryStore, type RegistryStore } from "./index.js";

/**
 * Live SQL Server validation for the cross-dialect store. Skipped unless MSSQL_TEST_URL
 * points at a reachable SQL Server (admin/master connection, no database in the path),
 * e.g. a local container:
 *
 *   docker run -d --name sl-mssql-test -e ACCEPT_EULA=Y \
 *     -e MSSQL_SA_PASSWORD='Skill_Lib_Test_2026!' -p 14333:1433 \
 *     mcr.microsoft.com/mssql/server:2022-latest
 *   MSSQL_TEST_URL='sqlserver://sa:Skill_Lib_Test_2026!@localhost:14333' pnpm test
 */
const ADMIN_URL = process.env.MSSQL_TEST_URL;
const DB_NAME = "skilltest";

const workspace: Workspace = {
  id: "ws-1",
  slug: "team",
  name: "Team",
  reportingPolicy: "opt-in",
  visibility: "private",
};

const pkg: SkillPackage = {
  id: "pkg-1",
  workspaceId: workspace.id,
  slug: "deploy",
  name: "Deploy",
  description: "Deploy skill",
  categories: ["ops", "ci"],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function version(
  id: string,
  state: SkillVersion["lifecycleState"],
  approvedAt?: string
): SkillVersion {
  return {
    id,
    packageId: pkg.id,
    version: id,
    lifecycleState: state,
    artifactDigest: "sha256:abc",
    validation: { ok: true } as never,
    provenance: { source: "test" } as never,
    createdAt: new Date().toISOString(),
    approvedAt,
    replacementVersionId: undefined,
  };
}

describe.skipIf(!ADMIN_URL)("SQL Server registry store (live)", () => {
  let store: RegistryStore;
  let dataDir: string;

  beforeAll(async () => {
    // Local containers present a self-signed cert; trust it for the test connections.
    const adminUrl = `${ADMIN_URL}?trustServerCertificate=true`;
    const storeUrl = `${ADMIN_URL}/${DB_NAME}?trustServerCertificate=true`;

    // Provision a clean database via the admin/master connection.
    const { db: admin } = createKyselyInstance({
      databaseUrl: adminUrl,
      databaseEngine: "mssql",
    });
    await sql`drop database if exists ${sql.ref(DB_NAME)}`.execute(admin);
    await sql`create database ${sql.ref(DB_NAME)}`.execute(admin);
    await admin.destroy();

    dataDir = await mkdtemp(join(tmpdir(), "sl-mssql-"));
    store = await createRegistryStore({ databaseUrl: storeUrl, dataDir });
    await store.migrate();
    await store.migrate(); // idempotent
  }, 60000);

  afterAll(async () => {
    await store?.close();
    if (dataDir) {
      await rm(dataDir, { recursive: true, force: true });
    }
  });

  it("saves, updates and removes MCP servers", async () => {
    const entry = {
      id: "mcp-1",
      workspaceId: workspace.id,
      slug: "brain",
      name: "Company brain",
      description: "Search the wiki.",
      url: "https://brain.example.com/mcp",
      access: "Everyone",
      notes: "",
      docsUrl: null,
      createdById: "ada",
      createdByName: "Ada",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await store.mcpServers.save(entry);
    await store.mcpServers.save({
      ...entry,
      id: "x",
      url: "https://b2.example.com/mcp",
    });

    const listed = await store.mcpServers.list(workspace.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      id: "mcp-1",
      url: "https://b2.example.com/mcp",
    });
    expect(await store.mcpServers.remove(workspace.id, "brain")).toBe(true);
    expect(await store.mcpServers.list(workspace.id)).toEqual([]);
  });

  it("upserts a workspace idempotently (MERGE-equivalent, no duplicate)", async () => {
    await store.upsertWorkspace(workspace);
    await store.upsertWorkspace({ ...workspace, name: "Renamed Team" });

    const fetched = await store.getWorkspace(workspace.id);
    expect(fetched?.name).toBe("Renamed Team");
  });

  it("round-trips JSON categories stored as nvarchar(max)", async () => {
    await store.upsertPackage(pkg);
    const fetched = await store.getPackage(pkg.id);
    expect(fetched?.categories).toEqual(["ops", "ci"]);
  });

  it("stores artifacts with insert-ignore semantics", async () => {
    const content = new TextEncoder().encode("zip-bytes");
    const first = await store.putArtifact({ digest: "sha256:abc", content });
    const second = await store.putArtifact({ digest: "sha256:abc", content });
    expect(second.digest).toBe(first.digest);
  });

  it("creates versions, transitions lifecycle, and orders latest-approved with nulls last", async () => {
    await store.createVersion(version("1.0.0", "draft"));
    await store.createVersion(version("1.1.0", "draft"));

    await store.transitionVersion({ versionId: "1.0.0", toState: "approved" });
    await store.transitionVersion({ versionId: "1.1.0", toState: "approved" });

    const versions = await store.listVersions(pkg.id);
    expect(versions).toHaveLength(2);

    const latest = await store.getLatestApprovedVersion(pkg.id);
    // Both approved; the one approved last sorts first under the nulls-last CASE ordering.
    expect(latest?.id).toBe("1.1.0");
  });

  it("records install and usage events", async () => {
    await store.recordInstallReport({
      installId: "inst-1",
      packageId: pkg.id,
      versionId: "1.0.0",
      state: "current",
      reportedAt: new Date().toISOString(),
      targetKind: "claude-global",
    });
    await store.recordUsageEvent({
      id: "ue-1",
      workspaceId: workspace.id,
      packageId: pkg.id,
      versionId: "1.0.0",
      eventType: "download",
      createdAt: new Date().toISOString(),
    });
    // No throw on the insert-ignore paths is the assertion; re-recording is a no-op.
    await store.recordUsageEvent({
      id: "ue-1",
      workspaceId: workspace.id,
      packageId: pkg.id,
      versionId: "1.0.0",
      eventType: "download",
      createdAt: new Date().toISOString(),
    });
    expect(true).toBe(true);
  });

  it("computes usage counts and package reports (analytics on T-SQL)", async () => {
    const downloads = await store.countUsageEvents({
      workspaceId: workspace.id,
      packageId: pkg.id,
      eventType: "download",
    });
    expect(downloads).toBe(1);

    const report = await store.getPackageReport(pkg.id);
    expect(report?.downloads).toBe(1);
    expect(report?.versionCount).toBe(2);
    expect(report?.installs.total).toBe(1);

    // Cross-dialect download history: CAST(created_at AS date) + GROUP BY on T-SQL.
    expect(report?.downloadHistory).toHaveLength(14);
    expect(
      report?.downloadHistory.reduce((total, point) => total + point.count, 0)
    ).toBe(1);
    expect(report?.lastModifiedAt).toBeTruthy();

    const catalogStats = await store.getWorkspaceCatalogStats(workspace.id);
    expect(catalogStats).toHaveLength(1);
    expect(catalogStats[0]?.downloads).toBe(1);
    expect(catalogStats[0]?.downloadHistory).toHaveLength(14);

    const reports = await store.getWorkspaceReports(workspace.id);
    expect(reports).toHaveLength(1);
  });

  it("creates Better Auth tables and round-trips a user on T-SQL (U5)", async () => {
    // runAuthMigrations created user/session/account/verification cross-dialect; exercise
    // the bit boolean and datetimeoffset-defaulted columns through the shared Kysely instance.
    await store
      .kysely!.insertInto("user")
      .values({
        id: "u-1",
        name: "Ada",
        email: "ada@example.com",
        emailVerified: false,
        role: "admin",
      })
      .execute();

    expect(await store.countUsers()).toBe(1);

    const row = await store
      .kysely!.selectFrom("user")
      .selectAll()
      .where("id", "=", "u-1")
      .executeTakeFirstOrThrow();
    expect(row.email).toBe("ada@example.com");
    expect(Boolean(row.emailVerified)).toBe(false);
  });

  it("sets, reads, and resolves an agent token through the shared instance (U6)", async () => {
    expect(await store.getAgentToken("u-1")).toBeUndefined();

    const token = "sl_mssql_u6_token";
    expect(await store.setAgentToken("u-1", token)).toBe(token);
    expect(await store.getAgentToken("u-1")).toBe(token);
    expect(await store.findUserByAgentToken(token)).toEqual({
      id: "u-1",
      role: "admin",
    });

    // Missing user / unknown token both yield undefined, not a throw.
    expect(await store.setAgentToken("nobody", "x")).toBeUndefined();
    expect(await store.findUserByAgentToken("unknown-token")).toBeUndefined();
  });

  it("counts submissions via the JSON-path join (JSON_VALUE on T-SQL) (U6)", async () => {
    // A version whose provenance.actorId matches the user exercises the dialect-aware
    // JSON extract: JSON_VALUE(provenance, '$.actorId') on SQL Server vs ->> on Postgres.
    await store
      .kysely!.insertInto("skill_versions")
      .values({
        id: "v-by-u1",
        package_id: pkg.id,
        version: "2.0.0",
        lifecycle_state: "draft",
        artifact_digest: "sha256:abc",
        validation: JSON.stringify({ ok: true }),
        provenance: JSON.stringify({ source: "test", actorId: "u-1" }),
        created_at: new Date(),
      })
      .execute();

    const members = await store.listTeamMembers();
    const ada = members.find((member) => member.id === "u-1");
    expect(ada?.skillsSubmitted).toBe(1);
  });

  it("loads ranking signals and writes idempotent votes on T-SQL", async () => {
    // An approved version by u-1 makes Ada an author through the JSON_VALUE join.
    await store
      .kysely!.insertInto("skill_versions")
      .values({
        id: "v-rank",
        package_id: pkg.id,
        version: "3.0.0",
        lifecycle_state: "approved",
        artifact_digest: "sha256:abc",
        validation: JSON.stringify({ ok: true }),
        provenance: JSON.stringify({ kind: "upload", actorId: "u-1" }),
        created_at: new Date(),
      })
      .execute();
    for (const [id, actorId, createdAt] of [
      ["rank-e1", "u-2", "2026-06-01T10:00:00.000Z"],
      ["rank-e2", "u-2", "2026-06-05T10:00:00.000Z"],
      ["rank-e3", "u-3", "2026-06-02T10:00:00.000Z"],
    ] as const) {
      await store.recordUsageEvent({
        id,
        workspaceId: workspace.id,
        packageId: pkg.id,
        versionId: "v-rank",
        eventType: "download",
        createdAt,
        actorId,
      });
    }

    const vote = { packageId: pkg.id, userId: "u-2", voted: true };
    await store.setSkillVote(vote);
    await store.setSkillVote(vote); // duplicate key (2627) is a no-op
    await store.setSkillVote({ ...vote, userId: "u-3" });
    await store.setSkillVote({ ...vote, userId: "u-3", voted: false });

    const signals = await store.getRankingSignals(workspace.id);
    expect(
      signals.installs.sort((a, b) => a.userId.localeCompare(b.userId))
    ).toEqual([
      { packageId: pkg.id, userId: "u-2", lastAt: "2026-06-05T10:00:00.000Z" },
      { packageId: pkg.id, userId: "u-3", lastAt: "2026-06-02T10:00:00.000Z" },
    ]);
    expect(signals.votes).toEqual([{ packageId: pkg.id, userId: "u-2" }]);
    expect(signals.authors).toEqual([
      expect.objectContaining({
        packageId: pkg.id,
        userId: "u-1",
        approved: true,
      }),
    ]);
  });

  it("groups a skill's loads and downloads per route and person on T-SQL", async () => {
    const now = new Date().toISOString();
    for (const [id, eventType, source, actorId] of [
      ["use-1", "load", "company-brain", "u-1"],
      ["use-2", "load", "company-brain", "u-1"],
      ["use-3", "load", "mcp", "u-2"],
    ] as const) {
      await store.recordUsageEvent({
        id,
        workspaceId: workspace.id,
        packageId: pkg.id,
        eventType,
        createdAt: now,
        actorId,
        source,
      });
    }

    const usage = summarizeSkillUsage(
      pkg.id,
      await store.getSkillUseRows(pkg.id, 30),
      30
    );

    // The June downloads (u-2, u-3) are older than 30 days; the anonymous download
    // recorded earlier has no source, so it counts as a web download by nobody.
    expect(usage.recent).toEqual({
      uses: 4,
      people: 2,
      routes: [
        { source: "company-brain", uses: 2, people: 1 },
        { source: "mcp", uses: 1, people: 1 },
        { source: "web", uses: 1, people: 0 },
      ],
    });
    expect(usage.allTime.uses).toBe(7);
    expect(usage.allTime.people).toBe(3);
    expect(await store.findUserIdByEmail("ADA@example.com")).toBe("u-1");
    expect(await store.findUserIdByEmail("nobody@example.com")).toBeUndefined();
  });

  it("updates a user role and deletes the user (U6)", async () => {
    const updated = await store.updateUserRole("u-1", "maintainer");
    expect(updated?.role).toBe("maintainer");
    expect(await store.updateUserRole("missing", "user")).toBeUndefined();

    await store.deleteUser("u-1");
    expect(await store.countUsers()).toBe(0);
    await store.deleteUser("u-1"); // safe no-op on a missing id
  });
});
