import mongoose from 'mongoose'
import ChatRequest from '../models/ChatRequest.js'
import Message from '../models/Message.js'
import User from '../models/User.js'

function getRoomId(a, b) {
  return [String(a), String(b)].sort().join(':')
}

export async function sendRequest(req, res) {
  const { toUserId } = req.body
  const fromUserId = req.userId

  if (fromUserId === toUserId) {
    return res.status(400).json({ error: 'Cannot send request to yourself' })
  }

  const toUser = await User.findById(toUserId)
  if (!toUser) {
    return res.status(404).json({ error: 'User not found' })
  }

  const blockedByTarget = toUser.blockedUsers?.some(id => String(id) === fromUserId)
  if (blockedByTarget) {
    return res.status(403).json({ error: 'Cannot send request to this user' })
  }

  const requester = await User.findById(fromUserId)
  const blockedByRequester = requester.blockedUsers?.some(id => String(id) === toUserId)
  if (blockedByRequester) {
    return res.status(403).json({ error: 'Cannot send request to this user' })
  }

  if (toUser.messagePermission === 'nobody') {
    return res.status(403).json({ error: 'This user is not accepting requests' })
  }

  if (toUser.messagePermission === 'matches') {
    const sharedInterests = requester.interests.filter(i =>
      toUser.interests.some(ti => ti.toLowerCase() === i.toLowerCase())
    )
    if (sharedInterests.length === 0) {
      return res.status(403).json({ error: 'This user only accepts requests from shared interests' })
    }
  }

  const existing = await ChatRequest.findOne({
    $or: [
      { fromUser: fromUserId, toUser: toUserId, status: { $in: ['pending', 'accepted'] } },
      { fromUser: toUserId, toUser: fromUserId, status: { $in: ['pending', 'accepted'] } },
    ],
  })

  if (existing) {
    if (existing.status === 'accepted') {
      return res.status(409).json({ error: 'Already connected with this user', roomId: getRoomId(fromUserId, toUserId) })
    }
    return res.status(409).json({ error: 'Request already sent' })
  }

  const reverse = await ChatRequest.findOne({
    fromUser: toUserId,
    toUser: fromUserId,
    status: 'pending',
  })

  if (reverse) {
    reverse.status = 'accepted'
    await reverse.save()
    return res.json({ message: 'Chat connected!', roomId: getRoomId(fromUserId, toUserId) })
  }

  await ChatRequest.create({ fromUser: fromUserId, toUser: toUserId })

  const io = req.app.get('io')
  if (io) {
    io.to(`user:${toUserId}`).emit('new_request', { fromUser: requester.toPublicJSON() })
  }

  res.status(201).json({ message: 'Chat request sent' })
}

export async function getChatStatus(req, res) {
  const { userId: targetId } = req.params
  const myId = req.userId

  const existing = await ChatRequest.findOne({
    $or: [
      { fromUser: myId, toUser: targetId, status: { $in: ['pending', 'accepted', 'removed'] } },
      { fromUser: targetId, toUser: myId, status: { $in: ['pending', 'accepted', 'removed'] } },
    ],
  }).sort({ createdAt: -1 })

  if (!existing) return res.json({ status: 'none' })

  if (existing.status === 'removed') {
    return res.json({ status: 'none' })
  }

  if (existing.status === 'accepted') {
    return res.json({
      status: 'accepted',
      roomId: getRoomId(myId, targetId),
      requestId: existing._id,
    })
  }

  const direction = String(existing.fromUser) === myId ? 'sent' : 'received'
  return res.json({
    status: 'pending',
    direction,
    requestId: existing._id,
  })
}

export async function cancelRequest(req, res) {
  const { id } = req.params

  const request = await ChatRequest.findOneAndDelete({
    _id: id,
    fromUser: req.userId,
    status: 'pending',
  })

  if (!request) {
    return res.status(404).json({ error: 'Request not found or already processed' })
  }

  res.json({ message: 'Request cancelled' })
}

export async function removeConnection(req, res) {
  const { id } = req.params

  const request = await ChatRequest.findOneAndUpdate(
    { _id: id, status: 'accepted', $or: [{ fromUser: req.userId }, { toUser: req.userId }] },
    { status: 'removed', removedBy: req.userId, removedAt: new Date() },
    { new: true }
  )

  if (!request) {
    return res.status(404).json({ error: 'Connection not found' })
  }

  const roomId = getRoomId(request.fromUser, request.toUser)
  const io = req.app.get('io')
  if (io) {
    io.to(roomId).emit('connection_removed')
  }

  res.json({ message: 'Connection removed' })
}

export async function getRequests(req, res) {
  const userId = req.userId

  const [pending, accepted] = await Promise.all([
    ChatRequest.find({ toUser: userId, status: 'pending' })
      .populate('fromUser', 'username interests avatarCategory bio'),
    ChatRequest.find({
      $or: [{ fromUser: userId }, { toUser: userId }],
      status: 'accepted',
    }).populate('fromUser', 'username interests avatarCategory bio')
      .populate('toUser', 'username interests avatarCategory bio'),
  ])

  const sent = await ChatRequest.find({ fromUser: userId, status: 'pending' })
    .populate('toUser', 'username interests avatarCategory bio')

  const acceptedWithUnread = await Promise.all(accepted.map(async (req) => {
    const roomId = getRoomId(req.fromUser._id, req.toUser._id)
    const unreadCount = await Message.countDocuments({
      roomId,
      sender: { $ne: userId },
      readBy: { $ne: userId },
    })
    return { ...req.toObject(), unreadCount, roomId }
  }))

  res.json({ pending, accepted: acceptedWithUnread, sent })
}

export async function acceptRequest(req, res) {
  const { id } = req.params

  const request = await ChatRequest.findOneAndUpdate(
    { _id: id, toUser: req.userId, status: 'pending' },
    { status: 'accepted' },
    { new: true }
  )

  if (!request) {
    return res.status(404).json({ error: 'Request not found or already processed' })
  }

  const roomId = getRoomId(request.fromUser, request.toUser)

  const io = req.app.get('io')
  if (io) {
    io.to(`user:${request.fromUser}`).emit('request_accepted', { roomId })
  }

  res.json({ message: 'Request accepted', roomId })
}

export async function declineRequest(req, res) {
  const { id } = req.params

  const request = await ChatRequest.findOneAndUpdate(
    { _id: id, toUser: req.userId, status: 'pending' },
    { status: 'declined' },
    { new: true }
  )

  if (!request) {
    return res.status(404).json({ error: 'Request not found or already processed' })
  }

  res.json({ message: 'Request declined' })
}

export async function sendMessage(req, res) {
  const { roomId, content } = req.body
  if (!content?.trim()) {
    return res.status(400).json({ error: 'Message content is required' })
  }

  if (roomId.startsWith('event:')) {
    const eventId = roomId.replace('event:', '')
    const Event = mongoose.model('Event')
    const event = await Event.findById(eventId)
    if (!event) {
      return res.status(404).json({ error: 'Event not found' })
    }
    const isAttendee = event.attendees.some(a => String(a.user) === req.userId)
    if (!isAttendee) {
      return res.status(403).json({ error: 'You are not an attendee of this event' })
    }
    if (event.chatMode === 'admin_only' && String(event.creator) !== req.userId) {
      return res.status(403).json({ error: 'Only the host can send messages in this event' })
    }
  } else {
    const [userA, userB] = roomId.split(':')
    const request = await ChatRequest.findOne({
      $or: [
        { fromUser: userA, toUser: userB, status: 'accepted' },
        { fromUser: userB, toUser: userA, status: 'accepted' },
      ],
    })
    if (!request) {
      return res.status(403).json({ error: 'This chat has been disconnected' })
    }
  }

  const msg = await Message.create({ roomId, sender: req.userId, content: content.trim() })
  const populated = await msg.populate('sender', 'username')

  const io = req.app.get('io')
  if (io) {
    io.to(roomId).emit('receive_message', populated)
    if (!roomId.startsWith('event:')) {
      const [userA, userB] = roomId.split(':')
      const recipientId = String(req.userId) === userA ? userB : userA
      io.to(`user:${recipientId}`).emit('receive_message', populated)
    }
  }

  res.status(201).json({ message: populated })
}

export async function getMessages(req, res) {
  const { roomId } = req.query

  const userId = req.userId

  if (roomId.startsWith('event:')) {
    const eventId = roomId.replace('event:', '')
    const Event = mongoose.model('Event')
    const event = await Event.findById(eventId)
    if (!event) {
      return res.status(404).json({ error: 'Event not found' })
    }
    const isAttendee = event.attendees.some(a => String(a.user) === userId)
    if (!isAttendee) {
      return res.status(403).json({ error: 'Not an attendee of this event' })
    }
  } else {
    const [userA, userB] = roomId.split(':')
    if (userId !== userA && userId !== userB) {
      return res.status(403).json({ error: 'Not a participant in this chat' })
    }
  }

  await Message.updateMany(
    { roomId, sender: { $ne: userId }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } }
  )

  const messages = await Message.find({ roomId, deletedFor: { $nin: [userId] } })
    .sort({ createdAt: 1 })
    .populate('sender', 'username')
    .limit(100)

  res.json({ messages })
}

export async function markAsRead(req, res) {
  const { roomId } = req.body
  if (!roomId) return res.status(400).json({ error: 'roomId is required' })

  await Message.updateMany(
    { roomId, sender: { $ne: req.userId }, readBy: { $ne: req.userId } },
    { $addToSet: { readBy: req.userId } }
  )

  res.json({ message: 'Marked as read' })
}

export async function unsendMessage(req, res) {
  const { id } = req.params

  const msg = await Message.findOneAndDelete({ _id: id, sender: req.userId })
  if (!msg) {
    return res.status(404).json({ error: 'Message not found or not yours' })
  }

  const io = req.app.get('io')
  if (io) {
    io.to(msg.roomId).emit('message_unsent', { messageId: id })
  }

  res.json({ message: 'Message unsent for everyone' })
}

export async function hideMessage(req, res) {
  const { id } = req.params

  const msg = await Message.findByIdAndUpdate(
    id,
    { $addToSet: { deletedFor: req.userId } },
    { new: true }
  )
  if (!msg) {
    return res.status(404).json({ error: 'Message not found' })
  }

  res.json({ message: 'Message hidden' })
}
