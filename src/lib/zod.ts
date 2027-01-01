/*
  Zod for the code that also runs in the browser. Zod tries `new Function` to be faster. The
  security policy of the pages forbids it and reports each try, so Zod must not try.
*/
import { z } from 'zod'

z.config({ jitless: true })

export { z }
