import express from 'express'
import cors from 'cors'
import router from './resources/url/url.route'
import { dbPool } from './configs/db'
import { errorHandler } from './middlewares/error-handler'

const app = express()
const port = process.env.PORT || 3000

// Db connection
async function connectDB() {
   try {
      await dbPool.connect()
      console.log('db ok')
   } catch (err) {
      console.log(err)
   }
}

connectDB()

app.use(
   cors({
      origin: 'http://localhost:5173',
   })
)

// Limit json payload size
app.use(express.json({ limit: '10kb' }))

app.use('/', router)

app.get('/health', (req, res) => {
   res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Error handler (must be after all routes)
app.use(errorHandler)

const server = app.listen(port, () => {
   console.log(`Server is running on port ${port}`)
})

// Graceful shutdown
process.on('SIGTERM', () => {
   console.log('SIGTERM received. Shutting down gracefully...')
   server.close(() => {
      console.log('Server closed')
      process.exit(0)
   })
})

// https://augustatseattle.medium.com/building-a-url-shortener-a-complete-system-design-guide-d50e98a9d395
// https://chanhle.dev/en/blog/url-shortener-short-code-generation
// https://blog.algomaster.io/p/design-a-url-shortener
