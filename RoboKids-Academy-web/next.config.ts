import type { NextConfig } from 'next'

const api = process.env.API_URL || 'http://127.0.0.1:3101'

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // El navegador usa un solo origen; la API decide todos los permisos.
  rewrites: async () => [{ source: '/v1/:path*', destination: api + '/v1/:path*' }],
}
export default config
