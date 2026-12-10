import 'dotenv/config'
const { createApp } = await import('./app.js')

const app = await createApp()
const port = Number(process.env.PORT || 3101)
await app.listen(port, process.env.HOST || '127.0.0.1')
console.log('API en el puerto ' + port)
