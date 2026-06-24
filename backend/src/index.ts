import express from 'express'
import cors from 'cors'
import router from './resources/url/url.route'
import { dbPool } from './configs/db'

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
app.use(express.json())

app.use('/', router)

app.get('/', (req, res) => {
   res.json({ message: 'Hello World!' })
})

app.listen(port, () => {
   console.log(`Server is running on port ${port}`)
})

// https://augustatseattle.medium.com/building-a-url-shortener-a-complete-system-design-guide-d50e98a9d395
// https://chanhle.dev/en/blog/url-shortener-short-code-generation
// https://blog.algomaster.io/p/design-a-url-shortener
