import mongoose from 'mongoose'

export async function connectDB() {
  const uri = process.env.MONGODB_URI
  const dbName = 'mapoo'

  try {
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 5000,
    })
    console.log(`MongoDB connected: ${mongoose.connection.host}/${dbName}`)
  } catch (err) {
    console.error('MongoDB connection error:', err.message)
    process.exit(1)
  }

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB runtime error:', err.message)
  })

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected')
  })
}

export function isDBConnected() {
  return mongoose.connection.readyState === 1
}
