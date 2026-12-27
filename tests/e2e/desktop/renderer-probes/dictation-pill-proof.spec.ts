import { execFileSync, spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, test } from '@stablyai/playwright-test'

// Temporary proof for one pull request; never merged. Mock data, stubbed speech engine, loopback only.
const REQUIRED = 107
const PORT = '5391'
const PROOF = 'tests/e2e/desktop/renderer-probes/dictation-pill-proof.mjs'

test('dictation pill proof', async () => {
  test.setTimeout(20 * 60_000)
  execFileSync(
    process.execPath,
    ['config/scripts/workspace-package-build/build-workspace-packages.mjs'],
    { stdio: 'inherit' }
  )
  const server = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', '--config', 'config/vite.fixtures.config.ts', '--port', PORT, '--strictPort'],
    { stdio: 'ignore' }
  )
  try {
    const deadline = Date.now() + 120_000
    while (!(await fetch(`http://127.0.0.1:${PORT}/fixtures.html`).then((r) => r.ok, () => false))) {
      expect(server.exitCode, 'fixture server exited').toBeNull()
      expect(Date.now(), 'fixture server did not start').toBeLessThan(deadline)
      await delay(500)
    }
    let output = ''
    const proof = spawn(process.execPath, [PROOF], {
      env: { ...process.env, PORT, ONLY: undefined, LIST: undefined },
      stdio: ['ignore', 'pipe', 'inherit']
    })
    proof.stdout.on('data', (chunk) => {
      output += chunk
      process.stdout.write(chunk)
    })
    const code = await new Promise((resolve) => proof.on('close', resolve))
    expect(output).toContain(`REQUIRED ${REQUIRED} PASS ${REQUIRED} FAIL 0 MISSING 0`)
    expect(code).toBe(0)
  } finally {
    server.kill()
  }
})
