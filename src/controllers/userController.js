import mongoose from 'mongoose'
import User from '../models/User.js'
import { sanitizeUserForClient } from '../utils/geo.js'

import { generateToken } from '../utils/token.js'

export async function getMe(req, res) {
  const user = await User.findById(req.userId)
  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }
  const token = req.cookies?.token || generateToken(user._id)
  res.json({ user: user.toPublicJSON(), token })
}

export async function updateMe(req, res) {
  const allowed = ['bio', 'interests', 'avatarCategory', 'locationPrivacy', 'messagePermission']
  const updates = {}
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key]
    }
  }

  const user = await User.findByIdAndUpdate(req.userId, updates, { new: true, runValidators: true })
  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }
  res.json({ user: user.toPublicJSON() })
}

export async function updateLocation(req, res) {
  const { lat, lng } = req.body

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat and lng must be numbers' })
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates' })
  }

  const user = await User.findByIdAndUpdate(req.userId, {
    location: {
      type: 'Point',
      coordinates: [lng, lat],
    },
  }, { new: true })

  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }

  res.json({ message: 'Location updated' })
}

export async function deleteMe(req, res) {
  const userId = req.userId
  const Event = mongoose.model('Event')
  const Message = mongoose.model('Message')
  const ChatRequest = mongoose.model('ChatRequest')

  await Event.deleteMany({ creator: userId })
  await Message.deleteMany({ sender: userId })
  await ChatRequest.deleteMany({
    $or: [{ fromUser: userId }, { toUser: userId }],
  })
  await User.findByIdAndDelete(userId)

  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  })
  res.json({ message: 'Account deleted' })
}

export async function getPublicProfile(req, res) {
  const user = await User.findById(req.params.id).select('-password -resetToken -resetTokenExpiry -email -__v')
  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }

  if (user.locationPrivacy === 'hidden') {
    return res.json({
      id: user._id,
      username: user.username,
      interests: user.interests,
      avatarCategory: user.avatarCategory,
      locationPrivacy: 'hidden',
    })
  }

  const sanitized = sanitizeUserForClient(user, req.userId)
  res.json({
    id: sanitized.id,
    username: sanitized.username,
    interests: sanitized.interests,
    avatarCategory: sanitized.avatarCategory,
    lat: sanitized.lat,
    lng: sanitized.lng,
    locationPrivacy: sanitized.locationPrivacy,
  })
}
