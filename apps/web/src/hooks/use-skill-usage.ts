import { useEffect, useState } from "react";
import type { SkillUsage } from "@skill-library/domain";
import type { WebApiClient } from "../types.js";

/**
 * Usage numbers for the open skill, loaded when it opens. Undefined while
 * loading, and when the registry can't say (an older server, no access).
 */
export function useSkillUsage(
  apiClient: WebApiClient,
  packageId: string | undefined
): SkillUsage | undefined {
  const [usage, setUsage] = useState<SkillUsage>();

  useEffect(() => {
    setUsage(undefined);
    if (!packageId || !apiClient.skillUsage) return;
    let current = true;
    apiClient
      .skillUsage(packageId)
      .then((result) => current && setUsage(result))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [apiClient, packageId]);

  return usage;
}
