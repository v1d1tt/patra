export interface Slide {
  title: string
  lines: string[]
}

/** The slides of a deck. An empty line starts a new slide, and its first line is the title. */
export function slidesOf(text: string): Slide[] {
  return text
    .split(/\n\s*\n/)
    .map(block =>
      block
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean),
    )
    .flatMap(([title, ...lines]) => (title ? [{ title, lines }] : []))
}
