import crypto from 'crypto'
import User from '../models/User.js'
import { generateToken } from '../utils/token.js'
import { sendResetEmail } from '../utils/email.js'

export async function signup(req, res) {
  const { email, username, password } = req.body

  const existing = await User.findOne({
    $or: [{ email }, { usernameLower: username.toLowerCase() }],
  })

  if (existing) {
    const field = existing.email === email ? 'email' : 'username'
    return res.status(409).json({
      error: `${field.charAt(0).toUpperCase() + field.slice(1)} already taken`,
      field,
    })
  }

  const user = await User.create({ email, username, password })
  const token = generateToken(user._id)

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })

  res.status(201).json({
    user: user.toPublicJSON(),
    token,
  })
}

export async function login(req, res) {
  const { email, password } = req.body

  const user = await User.findOne({ email })
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password', field: 'email' })
  }

  const match = await user.comparePassword(password)
  if (!match) {
    return res.status(401).json({ error: 'Invalid email or password', field: 'password' })
  }

  const token = generateToken(user._id)

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })

  res.json({
    user: user.toPublicJSON(),
    token,
  })
}

export async function logout(req, res) {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  })
  res.json({ message: 'Logged out' })
}

export async function checkUsername(req, res) {
  const { username } = req.params
  const user = await User.findOne({ usernameLower: username.toLowerCase() })
  res.json({ available: !user })
}

export async function forgotPassword(req, res) {
  const { email } = req.body

  const user = await User.findOne({ email })
  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex')
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex')

    user.resetToken = hashedToken
    user.resetTokenExpiry = new Date(Date.now() + 30 * 60 * 1000)
    await user.save()

    const resetLink = `${process.env.CLIENT_URL}/reset-password/${rawToken}`

    try {
      await sendResetEmail(email, resetLink)
    } catch (err) {
      console.error('Failed to send reset email:', err.message)
    }
  }

  res.json({ message: 'If that email exists, a reset link was sent' })
}

export async function resetPassword(req, res) {
  const { token } = req.params
  const { password } = req.body

  const hashedToken = crypto.createHash('sha256').update(token).digest('hex')

  const user = await User.findOne({
    resetToken: hashedToken,
    resetTokenExpiry: { $gt: new Date() },
  })

  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired reset token' })
  }

  user.password = password
  user.resetToken = undefined
  user.resetTokenExpiry = undefined
  await user.save()

  res.json({ message: 'Password reset successfully' })
}

export async function getMe(req, res) {
  const user = await User.findById(req.userId)
  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }
  res.json({ user: user.toPublicJSON() })
}

export async function updateMe(req, res) {
  const allowed = ['interests', 'avatarCategory', 'locationPrivacy', 'messagePermission']
  const updates = {}
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key]
    }
  }

  const user = await User.findByIdAndUpdate(req.userId, updates, { new: true })
  if (!user) {
    return res.status(404).json({ error: 'User not found' })
  }
  res.json({ user: user.toPublicJSON() })
}
