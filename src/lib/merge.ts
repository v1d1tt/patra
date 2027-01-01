// Two Vaults of one Student become one. The order does not matter, and merging again changes
// nothing, so each device can merge when it likes.
import type { Vault } from './vault.ts'

/** One text for one value, whatever the order of its keys. */
const asText = (value: unknown) =>
  JSON.stringify(value, (_, part) =>
    part && typeof part === 'object' && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  )

export const sameVault = (a: Vault, b: Vault) => asText(a) === asText(b)

/** The newer one wins. At the same time both sides still choose the same one. */
function newer<T>(a: T, aAt: number, b: T, bAt: number): T {
  if (aAt !== bAt) return aAt > bAt ? a : b
  return asText(a) >= asText(b) ? a : b
}

function records<T extends { id: string; changedAt: number }>(
  all: T[],
  removed: Map<string, number>,
): T[] {
  const byId = new Map<string, T>()
  for (const record of all) {
    const seen = byId.get(record.id)
    byId.set(record.id, seen ? newer(seen, seen.changedAt, record, record.changedAt) : record)
  }
  return [...byId.values()]
    .filter(({ id, changedAt }) => changedAt > (removed.get(id) ?? -1))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
}

export function merge(a: Vault, b: Vault): Vault {
  const removed = new Map<string, number>()
  for (const [id, at] of [...Object.entries(a.removed), ...Object.entries(b.removed)]) {
    removed.set(id, Math.max(at, removed.get(id) ?? 0))
  }
  return {
    profile: newer(a.profile, a.profileChangedAt, b.profile, b.profileChangedAt),
    profileChangedAt: Math.max(a.profileChangedAt, b.profileChangedAt),
    applications: records([...a.applications, ...b.applications], removed),
    letters: records([...a.letters, ...b.letters], removed),
    removed: Object.fromEntries(removed),
  }
}
