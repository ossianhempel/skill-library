import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Hono } from "hono";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { RegistryBrandingConfig } from "@skill-library/domain";
import type { RegistryStore } from "@skill-library/storage";
import {
  readPackageZipBuffer,
  ZipTooLargeError,
  type PackageTreeEntry,
} from "@skill-library/validation";
import type { RegistryApi } from "../index.js";
import { parseRole } from "../auth.js";
import { resolveBetterAuthSecret } from "../better-auth.js";
import { fail, ok } from "./format.js";
import { publishSkill } from "./publish-tools.js";
import type { McpToolContext } from "./skills.js";

/**
 * Publishing a skill without passing its files through the model: the agent
 * asks skills_upload_link for a one-time URL and posts the skill folder to it
 * as a zip with curl. A tool call has to carry every byte as text the model
 * writes out, which fails for big skills; an upload doesn't.
 *
 * The URL holds a signed token (the person's id, the options they passed and an
 * expiry), so it works without a session. It can be used once, for 15 minutes.
 */

export const UPLOAD_PATH = "/api/mcp/skill-upload";
const TTL_MS = 15 * 60 * 1000;
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
// Junk that zip tools on macOS and in editors add to a folder.
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/;

interface UploadClaims {
  /** The person's user id; name, email and role are read at upload time. */
  sub: string;
  exp: number;
  nonce: string;
  version?: string;
  displayName?: string;
  categories?: string[];
}

const usedNonces = new Map<string, number>();

export function createUploadToken(
  claims: Omit<UploadClaims, "exp" | "nonce">,
  now = Date.now()
): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...claims,
      exp: now + TTL_MS,
      nonce: randomBytes(12).toString("base64url"),
    })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** The claims of a valid, unexpired, unused token; it is spent by this call. */
export function redeemUploadToken(
  token: string,
  now = Date.now()
): UploadClaims | undefined {
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length) return undefined;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return undefined;

  let claims: UploadClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return undefined;
  }
  if (typeof claims.sub !== "string" || !(claims.exp > now)) return undefined;

  for (const [nonce, exp] of usedNonces)
    if (exp <= now) usedNonces.delete(nonce);
  if (usedNonces.has(claims.nonce)) return undefined;
  usedNonces.set(claims.nonce, claims.exp);
  return claims;
}

function sign(payload: string): string {
  return createHmac("sha256", resolveBetterAuthSecret())
    .update(`skill-upload:${payload}`)
    .digest("base64url");
}

export function registerUploadLinkTool(server: McpServer, ctx: McpToolContext) {
  server.registerTool(
    "skills_upload_link",
    {
      title: "Get a link to upload a skill",
      description: [
        "Share a skill by uploading its folder as a zip instead of passing every file in a tool call. Use it for a skill over about 30 KB or with many or binary files, whenever you can run a shell command (Claude Code, Codex, a terminal). Without a shell, use skills_publish.",
        "Returns a one-time URL, valid for 15 minutes, and the curl command that posts the zip to it. The reply to that command says what was saved, just as skills_publish does: a draft, or a proposed change to someone else's skill.",
        "Before calling, show the person what will be shared and get their OK.",
      ].join("\n"),
      inputSchema: {
        version: z
          .string()
          .optional()
          .describe(
            "Defaults to 1.0.0 for a new skill, else the next patch version."
          ),
        display_name: z
          .string()
          .optional()
          .describe(
            "Name shown in the library. Defaults to the SKILL.md name."
          ),
        categories: z.array(z.string()).optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ version, display_name, categories }) => {
      const token = createUploadToken({
        sub: ctx.user.id,
        version,
        displayName: display_name,
        categories,
      });
      const url = `${ctx.baseUrl}${UPLOAD_PATH}/${token}`;
      return ok(
        [
          "Upload link (one use, valid for 15 minutes):",
          url,
          "",
          "From inside the skill folder (SKILL.md at the top), zip only the skill's own files and post them. In a git repo:",
          "",
          "```sh",
          `git ls-files . | zip -q - -@ | curl -sS --fail-with-body -X POST -H 'content-type: application/zip' --data-binary @- '${url}'`,
          "```",
          "",
          "Outside git: `zip -qr - . -x '.*' '*/.*' | curl ...` with the same curl part. Leave out virtual environments, node_modules and build output.",
          "The command prints what was saved. A link that failed or expired: call skills_upload_link again.",
        ].join("\n")
      );
    }
  );
}

/** POST <UPLOAD_PATH>/:token with a zip body. Answers in plain text for the agent. */
export function registerUploadRoute(
  app: Hono,
  deps: {
    api: RegistryApi;
    store: RegistryStore;
    branding: RegistryBrandingConfig;
    baseUrl: (request: Request) => string;
  }
) {
  app.post(`${UPLOAD_PATH}/:token`, async (context) => {
    const reply = (text: string, status: number) =>
      new Response(`${text}\n`, {
        status,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });

    const declared = Number(context.req.header("content-length") ?? 0);
    if (declared > MAX_BYTES)
      return reply(
        "The zip is over 20 MB. Leave out build output and dependencies.",
        413
      );

    const claims = redeemUploadToken(context.req.param("token"));
    if (!claims)
      return reply(
        "This upload link is invalid, expired or already used. Ask for a new one with skills_upload_link.",
        401
      );

    const user = await deps.store.kysely
      ?.selectFrom("user")
      .select(["id", "name", "email", "role"])
      .where("id", "=", claims.sub)
      .executeTakeFirst();
    if (!user)
      return reply("The account this link was made for no longer exists.", 401);

    const body = Buffer.from(await context.req.arrayBuffer());
    if (body.length > MAX_BYTES)
      return reply(
        "The zip is over 20 MB. Leave out build output and dependencies.",
        413
      );

    let entries: PackageTreeEntry[];
    try {
      entries = skillFolderEntries(
        await readPackageZipBuffer(body, {
          maxUnpackedBytes: MAX_UNPACKED_BYTES,
        })
      );
    } catch (error) {
      if (error instanceof ZipTooLargeError)
        return reply(
          "The skill unpacks to more than 50 MB. Leave out build output and dependencies.",
          413
        );
      return reply(
        "The body is not a zip file. Post the skill folder zipped, with content-type application/zip.",
        400
      );
    }

    const result = await publishSkill(
      {
        api: deps.api,
        workspaceId: deps.branding.defaultWorkspaceId,
        baseUrl: deps.baseUrl(context.req.raw),
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: parseRole(user.role ?? null) ?? "user",
          clientName: "upload link",
        },
      },
      {
        entries,
        version: claims.version,
        displayName: claims.displayName,
        categories: claims.categories,
      }
    );
    const text = result.content
      .map((part) => ("text" in part ? part.text : ""))
      .join("\n");
    return reply(text, result.isError ? 422 : 201);
  });
}

/**
 * The files of a zipped skill folder, paths relative to the folder: macOS junk
 * dropped, and one top-level folder taken off when the zip holds the folder
 * itself rather than its contents.
 */
export function skillFolderEntries(
  entries: PackageTreeEntry[]
): PackageTreeEntry[] {
  const files = entries.filter(
    (entry) => entry.kind !== "directory" && !JUNK.test(entry.path)
  );
  const tops = new Set(files.map((entry) => entry.path.split("/")[0]));
  const [top] = tops;
  const nested =
    tops.size === 1 &&
    top !== "SKILL.md" &&
    files.every((entry) => entry.path.startsWith(`${top}/`));
  return files.map((entry) => ({
    ...entry,
    path: nested ? entry.path.slice(top!.length + 1) : entry.path,
  }));
}
