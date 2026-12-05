import { BarChart3 } from "lucide-react";
import type { SkillUsage } from "@skill-library/domain";
import { useI18n } from "../i18n/locale.js";
import { titleize } from "../lib/format.js";
import { InfoTip } from "./chrome.js";

/**
 * How much a skill is used, from every route: loads by an agent through the
 * library's MCP or a service that serves its skills, and downloads or installs.
 * Totals and distinct people only, never who.
 */
export function SkillUsagePanel({ usage }: { usage?: SkillUsage }) {
  const { t } = useI18n();

  if (!usage) return null;

  const { recent, allTime, days } = usage;
  const busiest = Math.max(1, ...recent.routes.map((route) => route.uses));

  return (
    <div className="usage-section" aria-label={t.usage.title}>
      <div className="panel-title">
        <BarChart3 size={17} aria-hidden="true" />
        {t.usage.title}
        <InfoTip text={t.usage.explain} />
      </div>
      <p className="usage-summary">
        {recent.uses === 0
          ? t.usage.noneRecent(days)
          : t.usage.recent(recent.uses, recent.people, days)}
      </p>
      {recent.routes.length > 0 && (
        <ul className="usage-routes">
          {recent.routes.map((route) => (
            <li key={route.source}>
              <span>{routeLabel(route.source, t.usage)}</span>
              <span className="usage-bar" aria-hidden="true">
                <span style={{ width: `${(route.uses / busiest) * 100}%` }} />
              </span>
              <strong>{route.uses}</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="usage-all-time">
        {allTime.uses === 0
          ? t.usage.noneEver
          : t.usage.allTime(allTime.uses, allTime.people)}
      </p>
    </div>
  );
}

function routeLabel(
  source: string,
  labels: {
    routeMcp: string;
    routeWeb: string;
    routeService(name: string): string;
  }
): string {
  if (source === "mcp") return labels.routeMcp;
  if (source === "web") return labels.routeWeb;
  return labels.routeService(titleize(source));
}
