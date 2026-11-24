// PostgreSQL local para desarrollo, sin instalación global. Ctrl+C lo detiene.
import EmbeddedPostgres from 'embedded-postgres'
import { existsSync } from 'node:fs'

const databaseDir = process.env.DEV_DB_DIR || new URL('../.pgdata', import.meta.url).pathname
const port = Number(process.env.DEV_DB_PORT || 55432)
const pg = new EmbeddedPostgres({ databaseDir, user: 'robokids', password: 'local-only', port, persistent: true, onLog() {} })
const fresh = !existsSync(databaseDir)
if (fresh) await pg.initialise()
await pg.start()
if (fresh) await pg.createDatabase('robokids')
console.log('PostgreSQL local en 127.0.0.1:' + port)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await pg.stop(); process.exit(0) })
setInterval(() => {}, 1 << 30)
