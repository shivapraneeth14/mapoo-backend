import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'
import mongoSanitize from 'express-mongo-sanitize'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import geoRoutes from './routes/geo.js'
import chatRoutes from './routes/chat.js'
import eventRoutes from './routes/events.js'
import adminRoutes from './routes/admin.js'
import { isDBConnected } from './config/db.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

app.use(helmet())
app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true,
}))
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(express.json({ limit: '16kb' }))
app.use(cookieParser())
app.use(mongoSanitize())

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: isDBConnected() ? 'connected' : 'disconnected',
    uptime: process.uptime(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/geo', geoRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/events', eventRoutes)
app.use('/api', adminRoutes)

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '../../client/dist')
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist))
    app.get('*', (req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'))
    })
  }
}

app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err)
  res.status(500).json({ error: 'Internal server error' })
})

export default app
