import dotenv from 'dotenv'
dotenv.config()

import { validateEnv } from './config/validateEnv.js'
import { connectDB } from './config/db.js'
import { createTransporter } from './utils/email.js'
import app from './app.js'

async function start() {
  validateEnv()
  await connectDB()
  createTransporter()

  const PORT = process.env.PORT || 5000

  const server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
  })

  const { setupSocket } = await import('./socket/index.js')
  setupSocket(server, app)
}

start().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
