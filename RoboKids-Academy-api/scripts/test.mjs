// Crea un PostgreSQL desechable, aplica las migraciones y ejecuta las pruebas.
import EmbeddedPostgres from 'embedded-postgres'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = mkdtempSync(join(tmpdir(), 'robokids-'))
const port = 55433
const pg = new EmbeddedPostgres({ databaseDir: join(root, 'db'), user: 'test', password: 'test', port, persistent: false, onLog() {} })
let code = 1
try {
  await pg.initialise()
  await pg.start()
  const common = { ...process.env, TRUST_PROXY: '', NODE_ENV: 'test', CREDENTIALS_KEY: randomBytes(32).toString('base64'),
    LOGIN_WINDOW_MINUTES: '15', LOGIN_MAX_PER_ACCOUNT_AND_IP: '5', LOGIN_MAX_PER_ACCOUNT: '25', LOGIN_MAX_PER_IP: '100' }
  code = 0
  // Cada archivo usa su propia base: los datos de uno no alteran a otro.
  for (const name of ['identity', 'learning', 'rewards', 'classroom', 'administration', 'academic', 'messages', 'school', 'import', 'kits']) {
    await pg.createDatabase('test_' + name)
    const env = { ...common, DATABASE_URL: `postgresql://test:test@127.0.0.1:${port}/test_${name}` }
    const run = (...args) => spawnSync(args[0], args.slice(1), { stdio: 'inherit', env }).status ?? 1
    code ||= run('npx', '--no-install', 'prisma', 'migrate', 'deploy') || run(process.execPath, '--test', `dist/tests/${name}.test.js`)
  }
} finally {
  await pg.stop()
  rmSync(root, { recursive: true, force: true })
}
process.exit(code)
