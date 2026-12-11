import 'dotenv/config'
import { app } from './app'
import { prisma } from './lib/prisma'

const port = process.env.PORT || 3000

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
