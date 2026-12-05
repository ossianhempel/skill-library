import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { packPackageZip } from "@skill-library/validation";
import {
  BASE,
  cleanup,
  connect,
  setup,
  signIn,
  text,
} from "./mcp-test-helpers.js";
import { createUploadToken, skillFolderEntries } from "./upload-link.js";
import { createRegistryApi } from "../index.js";

beforeAll(() => {
  process.env.BETTER_AUTH_URL = BASE;
});

afterEach(cleanup);

const SKILL_MD =
  "---\nname: big-skill\ndescription: A skill too big to pass through a tool call.\n---\n\nRead references/guide.md.\n";
const GUIDE = "# Guide\n\n" + "A line of guidance that repeats.\n".repeat(5000); // ~165 KB
const LOGO = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255]);

async function uploadLink(
  client: Awaited<ReturnType<typeof connect>>,
  args = {}
) {
  const result = await client.callTool({
    name: "skills_upload_link",
    arguments: args,
  });
  const url = text(result).match(
    /https?:\/\/\S+\/api\/mcp\/skill-upload\/[\w.-]+/
  )?.[0];
  expect(url).toBeDefined();
  return url!;
}

function post(
  app: Awaited<ReturnType<typeof setup>>["app"],
  url: string,
  body: Buffer
) {
  return app.request(url, {
    method: "POST",
    headers: { "content-type": "application/zip" },
    body: new Uint8Array(body),
  });
}

describe("skills_upload_link", () => {
  it("publishes a zipped skill folder of any size as the signed-in person, once", async () => {
    const { app, store } = await setup();
    const token = await signIn(app, store, "ada", "user");
    const client = await connect(app, token);

    const url = await uploadLink(client, {
      version: "2.0.0",
      display_name: "Big skill",
    });
    // Zipped as the folder itself, with macOS junk, as `zip -r big-skill.zip big-skill` makes it.
    const zip = await packPackageZip([
      { path: "big-skill/SKILL.md", content: SKILL_MD },
      { path: "big-skill/references/guide.md", content: GUIDE },
      { path: "big-skill/assets/logo.png", content: LOGO },
      { path: "big-skill/.DS_Store", content: "junk" },
      { path: "__MACOSX/big-skill/._SKILL.md", content: "junk" },
    ]);

    const response = await post(app, url, zip);
    expect(await response.text()).toContain(
      "Submitted big-skill 2.0.0 as a draft"
    );
    expect(response.status).toBe(201);

    const read = await client.callTool({
      name: "skills_read_file",
      arguments: {
        skill: "big-skill",
        version: "2.0.0",
        path: "references/guide.md",
      },
    });
    expect(text(read)).toBe(GUIDE);
    const got = await client.callTool({
      name: "skills_get",
      arguments: { skill: "big-skill", version: "2.0.0" },
    });
    expect(text(got)).toContain("assets/logo.png");
    expect(text(got)).not.toContain("DS_Store");

    const [saved] =
      await createRegistryApi(store).packageVersions("main-big-skill");
    expect(saved?.provenance).toMatchObject({
      actorId: "ada",
      actorName: "Ada",
    });
    expect(saved?.validation.ok).toBe(true);

    const again = await post(app, url, zip);
    expect(again.status).toBe(401);
    expect(await again.text()).toContain("already used");
  });

  it("refuses a tampered or expired link and a body that is not a zip", async () => {
    const { app, store } = await setup();
    const token = await signIn(app, store, "ada", "user");
    const client = await connect(app, token);
    const zip = await packPackageZip([{ path: "SKILL.md", content: SKILL_MD }]);

    const url = await uploadLink(client);
    const [payload, signature] = url.split("/").pop()!.split(".");
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload!, "base64url").toString()),
        sub: "author",
      })
    ).toString("base64url");
    expect((await post(app, url.replace(payload!, forged), zip)).status).toBe(
      401
    );

    const expired = createUploadToken(
      { sub: "ada" },
      Date.now() - 16 * 60 * 1000
    );
    expect(
      (await post(app, `${BASE}/api/mcp/skill-upload/${expired}`, zip)).status
    ).toBe(401);

    // A zip bomb: small upload, 64 MB once unpacked. Refused before it is unpacked.
    const bomb = await packPackageZip([
      { path: "SKILL.md", content: SKILL_MD },
      { path: "big.bin", content: Buffer.alloc(64 * 1024 * 1024) },
    ]);
    expect(bomb.length).toBeLessThan(1024 * 1024);
    const tooBig = await post(app, url, bomb);
    expect(tooBig.status).toBe(413);
    expect(await tooBig.text()).toContain("unpacks to more than 50 MB");

    const notZip = await post(
      app,
      await uploadLink(client),
      Buffer.from("SKILL.md as text")
    );
    expect(notZip.status).toBe(400);
    expect(signature).toBeTruthy();
  });

  it("reports validation problems like skills_publish does", async () => {
    const { app, store } = await setup();
    const token = await signIn(app, store, "ada", "user");
    const client = await connect(app, token);
    const url = await uploadLink(client);

    const response = await post(
      app,
      url,
      await packPackageZip([{ path: "SKILL.md", content: "No frontmatter." }])
    );
    expect(response.status).toBe(422);
    expect(await response.text()).toContain("must start with frontmatter");
  });
});

describe("skillFolderEntries", () => {
  it("keeps paths of a zip made from inside the folder", () => {
    const entries = skillFolderEntries([
      { path: "SKILL.md", content: "x", kind: "file" },
      { path: "references", kind: "directory" },
      { path: "references/a.md", content: "y", kind: "file" },
    ]);
    expect(entries.map((entry) => entry.path)).toEqual([
      "SKILL.md",
      "references/a.md",
    ]);
  });
});
