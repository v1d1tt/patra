import { spawn } from 'node:child_process'

// All checks of CI on this computer. Parts that do not need each other run at the same time.
const groups = [['lint', 'types', 'test'], ['build'], ['e2e']]

function run(part: string): Promise<boolean> {
  const start = Date.now()
  return new Promise(done => {
    const child = spawn('npm', ['run', '--silent', part], { env: { ...process.env, CI: '1' } })
    let text = ''
    child.stdout.on('data', data => {
      text += data
    })
    child.stderr.on('data', data => {
      text += data
    })
    child.on('close', code => {
      const seconds = ((Date.now() - start) / 1000).toFixed(1)
      console.log(`${code === 0 ? 'ok    ' : 'FAILED'} ${part} (${seconds} s)`)
      if (code !== 0) console.log(text.split('\n').slice(-60).join('\n'))
      done(code === 0)
    })
  })
}

for (const group of groups) {
  const results = await Promise.all(group.map(run))
  if (results.includes(false)) process.exit(1)
}
