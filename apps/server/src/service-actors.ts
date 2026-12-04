import { configuredApiKeys } from "./auth.js";

/**
 * Ids of the static API keys. Those are services (one mirroring the library's
 * skills, say), not people: downloads they made before the library stopped
 * recording them are not use, so ranking and usage leave them out.
 */
export function serviceActorIds(): Set<string> {
  return new Set([...configuredApiKeys().values()].map((actor) => actor.id));
}
