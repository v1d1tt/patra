const WAIT = 20_000
const AGAIN_AFTER = 2_000

/** Read JSON from a Source. One more try when the Source is busy, then an error. */
export async function getJson<T>(url: string, signal: AbortSignal, tries = 2): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'internship-reader/1.0' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(WAIT)]),
  })
  if (response.ok) return (await response.json()) as T
  await response.body?.cancel()
  if (tries > 1 && (response.status === 429 || response.status >= 500)) {
    await new Promise(done => setTimeout(done, AGAIN_AFTER))
    return getJson(url, signal, tries - 1)
  }
  throw new Error(`${new URL(url).host} answered ${response.status}`)
}
