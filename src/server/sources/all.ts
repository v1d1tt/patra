import { ashby } from './ashby.ts'
import { greenhouse } from './greenhouse.ts'
import { himalayas } from './himalayas.ts'
import { lever } from './lever.ts'
import { lists } from './lists.ts'
import type { Source } from './source.ts'
import { workable } from './workable.ts'

/** Every Source that the tool reads. */
export const sources: Source[] = [himalayas, ashby, greenhouse, lever, workable, ...lists]
