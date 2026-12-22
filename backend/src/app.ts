import express, { Express } from 'express'
import cors from 'cors'
import urlRouter from './resources/url/url.route'
import analyticRouter from './resources/analytic/analytic.route'
import { prisma } from './lib/prisma'
import { errorHandler } from './middlewares/error-handler'
import { analyzeRoutes, trackExpressMountPaths } from './utils/route-analyzer'

export function createApp(): Express {
   trackExpressMountPaths()

   const app = express()

   // Extracting Client IP Behind Proxies
   // Trust first proxy (Nginx/load balancer)
   // This makes req.ip return the real client IP
   /* With trust proxy set, Express parses X-Forwarded-For and req.ip returns the correct client IP.
      The number 1 means "trust one level of proxy."
      If you're behind CloudFlare → Nginx (two proxies), use 2.
   */
   app.set('trust proxy', process.env.TRUST_PROXY_LEVEL ?? 1)

   app.use(
      cors({
         origin: 'http://localhost:5173',
      })
   )

   // Limit json payload size
   app.use(express.json({ limit: '10kb' }))

   // Dev-only live route introspection endpoints (registered before /api/:short_code)
   if (process.env.NODE_ENV !== 'production') {
      app.get('/api/__routes', (_req, res) => {
         res.json(analyzeRoutes(app))
      })

      app.get('/api/__routes/stream', (req, res) => {
         res.setHeader('Content-Type', 'text/event-stream')
         res.setHeader('Cache-Control', 'no-cache')
         res.setHeader('Connection', 'keep-alive')
         res.flushHeaders()

         const payload = JSON.stringify(analyzeRoutes(app))
         res.write(`data: ${payload}\n\n`)

         const heartbeat = setInterval(() => {
            res.write(': ping\n\n')
         }, 25000)

         req.on('close', () => {
            clearInterval(heartbeat)
         })
      })
   }

   app.use('/api', analyticRouter)
   app.use('/api', urlRouter)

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

   return app
}

export const app = createApp()
