import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { SkillUsage, WorkspaceCatalogEntry } from "@skill-library/domain";
import type { McpUser } from "./oauth.js";
import { versionFor } from "./skills.js";

/**
 * A successful tool result, as markdown text only. No structuredContent:
 * Claude Code hands the model the structured result instead of the text when
 * both are present, so anything only in the text (file contents, steps) would
 * be lost.
 */
export function ok(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

/** A tool error the model can act on (MCP `isError`, not a protocol error). */
export function fail(text: string): CallToolResult {
  return { content: [{ type: "text", text }], isError: true };
}

/** One skill as a markdown list item. */
export function skillLine(entry: WorkspaceCatalogEntry, user: McpUser): string {
  const version = versionFor(entry, user);
  const ranking = entry.ranking;
  const facts = [
    version ? `v${version.version}` : undefined,
    version && version.lifecycleState !== "approved"
      ? `${version.lifecycleState}, not approved yet`
      : undefined,
    version?.provenance.actorName
      ? `by ${version.provenance.actorName}`
      : undefined,
    ranking?.colleagues
      ? `used by ${ranking.colleagues} colleague(s)`
      : undefined,
    ranking?.upvotes ? `${ranking.upvotes} upvote(s)` : undefined,
    ranking?.votedByMe ? "you upvoted it" : undefined,
  ].filter(Boolean);

  return `- **${entry.package.name}** (\`${entry.package.slug}\`): ${entry.package.description}${facts.length ? ` [${facts.join(", ")}]` : ""}`;
}

/** How a skill is used, for agents: totals per route, never who. */
export function usageLine(usage: SkillUsage): string {
  const window = (label: string, w: SkillUsage["recent"]) =>
    w.uses === 0
      ? `${label}: not used`
      : `${label}: used ${w.uses} time(s) by ${w.people} person(s) (${w.routes
          .map((route) => `${usageRouteLabel(route.source)} ${route.uses}`)
          .join(", ")})`;
  return `Usage — ${window(`last ${usage.days} days`, usage.recent)}; ${window("all time", usage.allTime)}.`;
}

export function usageRouteLabel(source: string): string {
  if (source === "mcp") return "loaded or installed through this MCP";
  if (source === "web") return "downloaded";
  return `loaded through ${source}`;
}
