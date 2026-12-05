import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createRegistryStore,
  type SqlRegistryStore,
} from "@skill-library/storage";
import { createHttpApp } from "./http.js";
import { defaultRegistryBrandingConfig } from "./registry-config.js";

const tmpDirs: string[] = [];
const stores: SqlRegistryStore[] = [];
const SERVICE = { authorization: "Bearer svc-token" };

beforeEach(() => {
  process.env.SKILL_LIBRARY_API_KEYS = "svc-token:user:company-brain";
});

afterEach(async () => {
  delete process.env.SKILL_LIBRARY_API_KEYS;
  await Promise.all(stores.map((store) => store.close()));
  stores.length = 0;
  await Promise.all(
    tmpDirs.map((dir) => rm(dir, { recursive: true, force: true }))
  );
  tmpDirs.length = 0;
});

// Dev header auth (non-production) stands in for signed-in users.
const as = (id: string, role = "user") => ({
  "x-skill-library-actor": id,
  "x-skill-library-role": role,
});

describe("skill usage routes", () => {
  it("counts loads and downloads from every route, with no names", async () => {
    const { app } = await createApp();

    await download(app, "bo", "popular");
    await download(app, "bo", "popular");
    expect((await reportLoad(app, "popular", "ada@example.com")).status).toBe(
      204
    );
    // Someone who never signed in to the library still counts as one person.
    await reportLoad(app, "popular", "Cy@Example.com");
    await reportLoad(app, "popular", "cy@example.com");

    const usage = await readUsage(app, "popular");

    expect(usage).toEqual({
      packageId: "popular",
      days: 30,
      recent: {
        uses: 5,
        people: 3,
        routes: [
          { source: "company-brain", uses: 3, people: 2 },
          { source: "web", uses: 2, people: 1 },
        ],
      },
      allTime: expect.objectContaining({ uses: 5, people: 3 }),
    });
    expect(JSON.stringify(usage)).not.toMatch(/bo|ada|cy@/);
  });

  it("counts a person once after they first sign in", async () => {
    const { app, store } = await createApp();
    // Loaded through a service before Bo ever signed in to the library…
    await reportLoad(app, "quiet", "bo@example.com");
    await store.kysely
      .insertInto("user")
      .values({ id: "bo", name: "Bo", email: "Bo@Example.com" })
      .execute();
    // …then again after, now resolved to Bo's user, and once more as Bo directly.
    await reportLoad(app, "quiet", "bo@example.com");
    await download(app, "bo", "quiet");

    const usage = await readUsage(app, "quiet");
    const response = await app.request("/api/workspaces/ws/ranking", {
      headers: as("bo"),
    });
    const { ranking } = await response.json();

    expect(usage.allTime).toMatchObject({ uses: 3, people: 1 });
    expect(
      ranking.skills.find((s: any) => s.packageId === "quiet").colleagues
    ).toBe(1);
  });

  it("does not count a service key's downloads as use", async () => {
    const { app } = await createApp();

    const response = await app.request(
      "/api/artifacts/sha256:popular/download?packageId=popular&versionId=popular-v1",
      { headers: SERVICE }
    );

    expect(response.status).toBe(200);
    expect((await readUsage(app, "popular")).allTime.uses).toBe(0);
  });

  it("leaves out downloads a service key made before they stopped counting", async () => {
    const { app, store } = await createApp();
    // As the library recorded a service's sync downloads before this change.
    await store.recordUsageEvent({
      id: "old-sync",
      workspaceId: "ws",
      packageId: "quiet",
      versionId: "quiet-v1",
      eventType: "download",
      createdAt: new Date().toISOString(),
      actorId: "company-brain",
    });

    const response = await app.request("/api/workspaces/ws/ranking", {
      headers: as("bo"),
    });
    const { ranking } = await response.json();

    expect((await readUsage(app, "quiet")).allTime.uses).toBe(0);
    expect(
      ranking.skills.find((s: any) => s.packageId === "quiet")?.colleagues ?? 0
    ).toBe(0);
  });

  it("only lets a service key report loads", async () => {
    const { app } = await createApp();

    const asPerson = await app.request("/api/packages/popular/loads", {
      method: "POST",
      headers: { ...as("bo"), "content-type": "application/json" },
      body: JSON.stringify({ user: "ada@example.com" }),
    });

    expect(asPerson.status).toBe(403);
    expect((await reportLoad(app, "nope", "ada@example.com")).status).toBe(404);
    expect((await reportLoad(app, "popular", "not an email")).status).toBe(400);
    expect((await readUsage(app, "popular")).allTime.uses).toBe(0);
  });

  it("ranks a skill colleagues load like one they install", async () => {
    const { app } = await createApp();
    await reportLoad(app, "quiet", "bo@example.com");
    await reportLoad(app, "quiet", "cy@example.com");
    await download(app, "bo", "popular");
    // The author's own loads never count.
    await reportLoad(app, "popular", "ada@example.com");

    const response = await app.request("/api/workspaces/ws/ranking", {
      headers: as("bo"),
    });
    const { ranking } = await response.json();

    expect(ranking.skills.map((s: any) => [s.packageId, s.colleagues])).toEqual(
      [
        ["quiet", 2],
        ["popular", 1],
      ]
    );
  });

  it("rejects a usage window it can't read", async () => {
    const { app } = await createApp();

    const response = await app.request("/api/packages/popular/usage?days=0", {
      headers: as("bo"),
    });

    expect(response.status).toBe(400);
  });
});

function reportLoad(app: App, packageId: string, user: string) {
  return app.request(`/api/packages/${packageId}/loads`, {
    method: "POST",
    headers: { ...SERVICE, "content-type": "application/json" },
    body: JSON.stringify({ versionId: `${packageId}-v1`, user }),
  });
}

async function readUsage(app: App, packageId: string) {
  const response = await app.request(`/api/packages/${packageId}/usage`, {
    headers: as("bo"),
  });
  expect(response.status).toBe(200);
  return (await response.json()).usage;
}

async function download(app: App, userId: string, packageId: string) {
  const response = await app.request(
    `/api/artifacts/sha256:${packageId}/download?packageId=${packageId}&versionId=${packageId}-v1`,
    { headers: as(userId) }
  );
  expect(response.status).toBe(200);
}

type App = ReturnType<typeof createHttpApp>;

async function createApp() {
  const dataDir = await mkdtemp(join(tmpdir(), "skill-library-usage-http-"));
  tmpDirs.push(dataDir);
  const store = (await createRegistryStore({ dataDir })) as SqlRegistryStore;
  stores.push(store);
  await store.migrate();

  await store.kysely
    .insertInto("user")
    .values({ id: "ada", name: "Ada", email: "ada@example.com" })
    .execute();
  await store.kysely
    .insertInto("account")
    .values({
      id: "acc-ada",
      accountId: "ada",
      providerId: "test",
      userId: "ada",
    })
    .execute();

  const now = new Date().toISOString();
  const packages = ["popular", "quiet", "draft"].map((id) => ({
    id,
    workspaceId: "ws",
    slug: id,
    name: id,
    description: `${id} skill`,
    categories: [],
    createdAt: now,
    updatedAt: now,
  }));
  const versions = packages.map((pkg) => ({
    id: `${pkg.id}-v1`,
    packageId: pkg.id,
    version: "1.0.0",
    lifecycleState:
      pkg.id === "draft" ? ("draft" as const) : ("approved" as const),
    artifactDigest: `sha256:${pkg.id}`,
    validation: { ok: true, files: [], issues: [] },
    provenance: { kind: "upload" as const, actorId: "ada", importedAt: now },
    createdAt: now,
  }));
  for (const pkg of packages) {
    await store.putArtifact({
      digest: `sha256:${pkg.id}`,
      content: new TextEncoder().encode(`# ${pkg.id}`),
    });
  }
  await store.seed(
    {
      id: "ws",
      slug: "ws",
      name: "WS",
      reportingPolicy: "opt-in",
      visibility: "private",
    },
    packages,
    versions
  );

  return { app: createHttpApp(store, defaultRegistryBrandingConfig()), store };
}
