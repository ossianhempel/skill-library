import type { Hono } from "hono";
import { SKILL_USAGE_DAYS, type Actor } from "@skill-library/domain";
import type { RegistryApi } from "./index.js";
import { actorFromBearerToken, hasRole } from "./auth.js";
import { parseUsageEventType } from "./request-parsers.js";

const MAX_USAGE_DAYS = 365;
const EMAIL = /^[^\s@]+@[^\s@]+$/;

/**
 * Usage counts: how much each skill is used, from every route: the library's own MCP, the
 * site, and services that serve the library's skills (an MCP server, say) and
 * report the loads they serve. Reads give counts only; who used a skill stays in
 * the database for distinct-people counts and ranking, never in an answer.
 */
export function registerUsageRoutes(
  app: Hono,
  deps: {
    api: RegistryApi;
    resolveActor: (headers: Headers) => Promise<Actor | undefined>;
    canAccessPackage: (headers: Headers, packageId: string) => Promise<boolean>;
  }
) {
  const { api, resolveActor, canAccessPackage } = deps;

  app.get("/api/workspaces/:workspaceId/usage-counts", async (context) => {
    const actor = await resolveActor(context.req.raw.headers);

    if (!hasRole(actor, "maintainer")) {
      return context.json({ error: "Maintainer role required" }, 403);
    }

    const count = await api.usageCount({
      workspaceId: context.req.param("workspaceId"),
      eventType: parseUsageEventType(context.req.query("eventType")),
      packageId: context.req.query("packageId"),
      versionId: context.req.query("versionId"),
    });

    return context.json({ count });
  });

  app.get("/api/packages/:packageId/usage", async (context) => {
    const packageId = context.req.param("packageId");

    if (!(await api.packageDetail(packageId))) {
      return context.json({ error: "Package not found" }, 404);
    }

    if (!(await canAccessPackage(context.req.raw.headers, packageId))) {
      return context.json({ error: "User role required" }, 403);
    }

    const days = parseDays(context.req.query("days"));

    if (days === undefined) {
      return context.json(
        { error: `days must be a whole number from 1 to ${MAX_USAGE_DAYS}.` },
        400
      );
    }

    return context.json({ usage: await api.skillUsage(packageId, days) });
  });

  /**
   * A service tells the library it served a skill to someone's agent. Only
   * static API keys (services the operator configured) may report, and the
   * key's id names the route, so a person can't inflate a skill's numbers or
   * speak for someone else.
   */
  app.post("/api/packages/:packageId/loads", async (context) => {
    const service = actorFromBearerToken(
      context.req.header("authorization") ?? null
    );

    if (!service) {
      return context.json(
        { error: "Only a service API key can report skill loads" },
        403
      );
    }

    const packageId = context.req.param("packageId");

    if (!(await api.packageDetail(packageId))) {
      return context.json({ error: "Package not found" }, 404);
    }

    const body = (await context.req.json().catch(() => ({}))) as {
      versionId?: unknown;
      user?: unknown;
    };

    if (body.versionId !== undefined && typeof body.versionId !== "string") {
      return context.json({ error: "versionId must be a string" }, 400);
    }

    if (
      body.user !== undefined &&
      (typeof body.user !== "string" || !EMAIL.test(body.user))
    ) {
      return context.json({ error: "user must be an email address" }, 400);
    }

    if (body.versionId) {
      const version = await api.versionDetail(body.versionId);
      if (!version || version.packageId !== packageId) {
        return context.json({ error: "Version not found" }, 404);
      }
    }

    await api.recordSkillLoad({
      packageId,
      versionId: body.versionId,
      actorId: body.user ? await personId(api, body.user) : undefined,
      source: service.id,
    });

    return context.body(null, 204);
  });
}

/**
 * The library user with this email, or the email itself when they have never
 * signed in to the library: it still tells people apart for distinct counts.
 */
async function personId(api: RegistryApi, email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  return (await api.findUserIdByEmail(normalized)) ?? normalized;
}

function parseDays(value: string | undefined): number | undefined {
  if (value === undefined || value === "") return SKILL_USAGE_DAYS;
  const days = Number(value);
  return Number.isInteger(days) && days >= 1 && days <= MAX_USAGE_DAYS
    ? days
    : undefined;
}
