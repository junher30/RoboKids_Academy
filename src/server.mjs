import { profile, groupActivities, changeClassroom, publishKit } from './access.mjs'
import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'

const email = process.env.RK_EMAIL?.trim().toLowerCase()
const digest = value => createHash('sha256').update(value).digest()
const password = process.env.RK_PASSWORD ? digest(process.env.RK_PASSWORD) : null
delete process.env.RK_PASSWORD
const sessions = new Map()
const cookie = 'rk_session'
const attributes = '; HttpOnly; SameSite=Strict; Path=/v1'
const port = Number(process.env.PORT ?? 3001)

createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  const token = req.headers.cookie?.match(/(?:^|;\s*)rk_session=([a-f0-9]{64})(?:;|$)/)?.[1]
  const route = req.method + ' ' + req.url
  if (route === 'GET /v1/health') return reply(200, { status: 'ok' })
  if (route === 'GET /v1/me') {
    return sessions.get(token) > Date.now() ? reply(200, profile(email)) : reply(401, {})
  }
  const groupRoute = /^\/v1\/groups\/([a-zA-Z0-9_-]+)\/activities$/.exec(req.url)
  if (req.method === 'GET' && groupRoute) {
    if (!(sessions.get(token) > Date.now())) return reply(401, {})
    const activities = groupActivities(email, groupRoute[1])
    return activities === null ? reply(403, {}) : reply(200, { activities })
  }
  if (req.method === 'POST' && req.headers['content-type'] !== 'application/json') return reply(415, {})
  const publication = /^POST \/v1\/kits\/([\w-]+)\/publish$/.exec(route)
  if (publication) {
    if (!(sessions.get(token) > Date.now())) return reply(401, {})
    try {
      const [status, result] = publishKit(publication[1])
      return reply(status, result)
    } catch { return reply(500, {error:'No se pudo guardar la publicación.'}) }
  }
  if (route === 'POST /v1/auth/logout') {
    sessions.delete(token)
    res.setHeader('Set-Cookie', cookie + '=; Max-Age=0' + attributes)
    return reply(200, {})
  }
  const classroom = ['POST /v1/groups', 'POST /v1/assignments','POST /v1/activities','POST /v1/submissions','POST /v1/reviews','POST /v1/goals'].includes(route)
  if (classroom && !(sessions.get(token) > Date.now())) return reply(401, {})
  if (!classroom && route !== 'POST /v1/auth/login') return reply(404, { error: 'Ruta desconocida' })
  if (!email || !password) return reply(503, {})
  try {
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > (route === 'POST /v1/submissions' ? 1500000 : 8192)) return reply(413, {})
      chunks.push(chunk)
    }
    const data = JSON.parse(Buffer.concat(chunks).toString())
    if (classroom) {
      if (!(sessions.get(token) > Date.now())) return reply(401, {})
      const [status, result] = changeClassroom(email, req.url.slice(4), data)
      return reply(status, status === 200 ? result : {error:result})
    }
    if (typeof data?.password !== 'string' || typeof data.email !== 'string') return reply(400, {})
    if (!timingSafeEqual(password, digest(data.password)) || data.email.trim().toLowerCase() !== email || process.env.RK_DISABLED === 'true') return reply(401, {})
    const next = randomBytes(32).toString('hex')
    const seconds = data.remember === true ? 604800 : 28800
    sessions.delete(token)
    for (const [id, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(id)
    sessions.set(next, Date.now() + seconds * 1000)
    res.setHeader('Set-Cookie', cookie + '=' + next + attributes + (data.remember === true ? '; Max-Age=' + seconds : ''))
    return reply(200, profile(email))
  } catch {
    return reply(400, {})
  }
}).listen(port, '127.0.0.1', () => console.log('API local en puerto', port))
