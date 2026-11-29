import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import router from './resources/url/url.route'
import { prisma } from './lib/prisma'
import { errorHandler } from './middlewares/error-handler'

const app = express()
const port = process.env.PORT || 3000

app.use(
   cors({
      origin: 'http://localhost:5173',
   })
)

// Limit json payload size
app.use(express.json({ limit: '10kb' }))

app.use('/api', router)

app.get('/health', async (_req, res) => {
   try {
      await prisma.$queryRaw`SELECT 1`
      res.json({
         status: 'ok',
         timestamp: new Date().toISOString(),
         database: 'connected',
      })
   } catch {
      res.status(503).json({
         status: 'error',
         timestamp: new Date().toISOString(),
         database: 'disconnected',
      })
   }
})

// Error handler (must be after all routes)
app.use(errorHandler)

const server = app.listen(port, () => {
   console.log(`Server is running on port ${port}`)
})

// Graceful shutdown
async function shutdown(signal: string) {
   console.log(`${signal} received. Shutting down gracefully...`)
   server.close(async () => {
      await prisma.$disconnect()
      console.log('Server closed')
      process.exit(0)
   })
}

process.on('SIGTERM', () => {
   void shutdown('SIGTERM')
})

process.on('SIGINT', () => {
   void shutdown('SIGINT')
})

// https://augustatseattle.medium.com/building-a-url-shortener-a-complete-system-design-guide-d50e98a9d395
// https://chanhle.dev/en/blog/url-shortener-short-code-generation
// https://blog.algomaster.io/p/design-a-url-shortener
