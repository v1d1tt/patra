import { type NewApplication, track, tracked } from './vault.ts'

/** Put an Opening, a Program or a company in Track, or show that it is there. */
export function TrackButton({ thing }: { thing: NewApplication }) {
  if (tracked(thing.url)) return <a href="/track">In your list</a>
  return (
    <button type="button" class="act" onClick={() => track(thing)}>
      Track it
    </button>
  )
}
