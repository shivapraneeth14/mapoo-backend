import User from '../models/User.js'
import Report from '../models/Report.js'
import ChatRequest from '../models/ChatRequest.js'

export async function blockUser(req, res) {
  const { userId } = req.body
  const blockerId = req.userId

  if (blockerId === userId) {
    return res.status(400).json({ error: 'Cannot block yourself' })
  }

  const target = await User.findById(userId)
  if (!target) {
    return res.status(404).json({ error: 'User not found' })
  }

  const blocker = await User.findById(blockerId)
  if (blocker.blockedUsers?.some(id => String(id) === userId)) {
    return res.status(409).json({ error: 'User already blocked' })
  }

  await User.findByIdAndUpdate(blockerId, {
    $addToSet: { blockedUsers: userId },
  })

  await ChatRequest.updateMany(
    {
      $or: [
        { fromUser: blockerId, toUser: userId },
        { fromUser: userId, toUser: blockerId },
      ],
      status: 'pending',
    },
    { status: 'declined' }
  )

  res.json({ message: 'User blocked' })
}

export async function unblockUser(req, res) {
  const { userId } = req.body

  await User.findByIdAndUpdate(req.userId, {
    $pull: { blockedUsers: userId },
  })

  res.json({ message: 'User unblocked' })
}

export async function reportUser(req, res) {
  const { userId, reason } = req.body

  if (req.userId === userId) {
    return res.status(400).json({ error: 'Cannot report yourself' })
  }

  const target = await User.findById(userId)
  if (!target) {
    return res.status(404).json({ error: 'User not found' })
  }

  const existing = await Report.findOne({ reporter: req.userId, reported: userId })
  if (existing) {
    return res.status(409).json({ error: 'Already reported this user' })
  }

  await Report.create({ reporter: req.userId, reported: userId, reason })

  res.status(201).json({ message: 'User reported' })
}

export async function getBlockedUsers(req, res) {
  const user = await User.findById(req.userId).populate('blockedUsers', 'username avatarCategory interests')
  res.json({ blocked: user?.blockedUsers || [] })
}
