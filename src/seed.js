import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
dotenv.config()

import User from './models/User.js'

const NYC_LAT = 40.7128
const NYC_LNG = -74.006

const fakeUsers = [
  { email: 'plumber1@test.com', username: 'pipeking', interests: ['plumber'], lat: 40.7130, lng: -74.005 },
  { email: 'plumber2@test.com', username: 'drainpro', interests: ['plumber', 'handyman'], lat: 40.7140, lng: -74.007 },
  { email: 'cricket1@test.com', username: 'batmaster', interests: ['cricket', 'sports'], lat: 40.7110, lng: -74.004 },
  { email: 'cricket2@test.com', username: 'bowlking', interests: ['cricket'], lat: 40.7150, lng: -74.008 },
  { email: 'gardener1@test.com', username: 'greenthumb', interests: ['gardening', 'landscaping'], lat: 40.7100, lng: -74.010 },
  { email: 'cook1@test.com', username: 'chefmaster', interests: ['cooking', 'baking'], lat: 40.7160, lng: -74.003 },
  { email: 'hidden1@test.com', username: 'ghost', interests: ['plumber'], lat: 40.7135, lng: -74.0065, locationPrivacy: 'hidden' },
  { email: 'visible1@test.com', username: 'onthemap', interests: ['photography', 'art'], lat: 40.7125, lng: -74.006, locationPrivacy: 'visible' },
]

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: 'mapoo' })
  console.log('Connected to MongoDB')

  const hashedPassword = await bcrypt.hash('Pass1234!', 12)

  for (const f of fakeUsers) {
    try {
      await User.create({
        email: f.email,
        username: f.username,
        password: 'Pass1234!',
        interests: f.interests,
        location: { type: 'Point', coordinates: [f.lng, f.lat] },
        locationPrivacy: f.locationPrivacy || 'fuzzed',
        messagePermission: 'everyone',
      })
      console.log(`Created: ${f.username}`)
    } catch (err) {
      if (err.code === 11000) {
        console.log(`Skipped (exists): ${f.username}`)
      } else {
        console.error(`Error creating ${f.username}:`, err.message)
      }
    }
  }

  const count = await User.countDocuments({ location: { $exists: true } })
  console.log(`\nTotal users with location: ${count}`)

  await mongoose.disconnect()
}

seed().catch(err => { console.error(err); process.exit(1) })
