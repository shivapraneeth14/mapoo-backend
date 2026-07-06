import mongoose from 'mongoose'
import Event from '../models/Event.js'
import User from '../models/User.js'

export async function createEvent(req, res) {
  const { title, description, interest, lat, lng, startTime, endTime, chatMode } = req.body

  if (!title?.trim()) {
    return res.status(400).json({ error: 'Title is required' })
  }
  if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'Valid location coordinates are required' })
  }
  if (!startTime) {
    return res.status(400).json({ error: 'Start time is required' })
  }

  const event = await Event.create({
    creator: req.userId,
    title: title.trim(),
    description: description?.trim() || '',
    interest: interest?.trim() || undefined,
    location: {
      type: 'Point',
      coordinates: [parseFloat(lng), parseFloat(lat)],
    },
    startTime: new Date(startTime),
    endTime: endTime ? new Date(endTime) : undefined,
    attendees: [{ user: req.userId }],
    ...(chatMode && { chatMode }),
  })

  await User.findByIdAndUpdate(req.userId, { $inc: { hostedEventsCount: 1 } })

  const populated = await Event.findById(event._id)
    .populate('creator', 'username avatarCategory')
    .populate('attendees.user', 'username avatarCategory')

  res.status(201).json({ event: toClient(populated) })
}

export async function getEvents(req, res) {
  let { lat, lng, maxDist, interest, attendedBy } = req.query

  lat = parseFloat(lat)
  lng = parseFloat(lng)
  maxDist = parseInt(maxDist) || 50000
  const hasValidGeo = !isNaN(lat) && !isNaN(lng)

  const user = await User.findById(req.userId)
  const blockedIds = (user?.blockedUsers || []).filter(Boolean)

  const matchFilter = {
    $or: [{ endTime: null }, { endTime: { $gt: new Date() } }],
  }

  if (interest?.trim()) {
    matchFilter.interest = { $regex: new RegExp(interest.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
  }

  if (attendedBy) {
    matchFilter['attendees.user'] = new mongoose.Types.ObjectId(attendedBy)
  }

  if (blockedIds.length > 0) {
    matchFilter.creator = { $nin: blockedIds }
  }

  let events

  if (attendedBy && !hasValidGeo) {
    // attendedBy-only mode — no geo filter needed
    events = await Event.find(matchFilter)
      .sort({ startTime: 1 })
      .limit(50)
      .populate('creator', 'username avatarCategory hostedEventsCount')
      .populate('attendees.user', 'username avatarCategory')
      .lean()
    events = events.map(e => ({ ...e, attendeeCount: e.attendees?.length || 0 }))
  } else if (hasValidGeo) {
    const pipeline = [
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [lng, lat] },
          distanceField: 'dist',
          spherical: true,
          maxDistance: maxDist,
          query: matchFilter,
        },
      },
      { $addFields: { attendeeCount: { $size: '$attendees' } } },
      { $sort: { startTime: 1 } },
      { $limit: 50 },
    ]

    events = await Event.aggregate(pipeline)

    events = await Event.populate(events, [
      { path: 'creator', select: 'username avatarCategory hostedEventsCount' },
      { path: 'attendees.user', select: 'username avatarCategory' },
    ])
  } else {
    return res.status(400).json({ error: 'lat and lng are required' })
  }

  const enriched = await Promise.all(events.map(async (e) => {
    const client = toClient(e)
    if (attendedBy) {
      const unreadCount = await mongoose.model('Message').countDocuments({
        roomId: `event:${e._id}`,
        sender: { $ne: req.userId },
        readBy: { $ne: req.userId },
      })
      client.unreadCount = unreadCount
    }
    return client
  }))

  res.json({ events: enriched })
}

export async function updateEvent(req, res) {
  const { id } = req.params
  const { title, description, interest, lat, lng, startTime, endTime, chatMode } = req.body

  const event = await Event.findById(id)
  if (!event) {
    return res.status(404).json({ error: 'Event not found' })
  }
  if (String(event.creator) !== req.userId) {
    return res.status(403).json({ error: 'Only the host can edit this event' })
  }

  if (title !== undefined) event.title = title.trim()
  if (description !== undefined) event.description = description.trim()
  if (interest !== undefined) event.interest = interest.trim() || undefined
  if (lat !== undefined && lng !== undefined) {
    event.location = {
      type: 'Point',
      coordinates: [parseFloat(lng), parseFloat(lat)],
    }
  }
  if (startTime !== undefined) event.startTime = new Date(startTime)
  if (endTime !== undefined) event.endTime = endTime ? new Date(endTime) : null
  if (chatMode !== undefined) event.chatMode = chatMode

  await event.save()

  const populated = await Event.findById(event._id)
    .populate('creator', 'username avatarCategory')
    .populate('attendees.user', 'username avatarCategory')

  res.json({ event: toClient(populated) })
}

export async function deleteEvent(req, res) {
  const { id } = req.params

  const event = await Event.findById(id)
  if (!event) {
    return res.status(404).json({ error: 'Event not found' })
  }
  if (String(event.creator) !== req.userId) {
    return res.status(403).json({ error: 'Only the host can delete this event' })
  }

  await Event.findByIdAndDelete(id)

  const io = req.app.get('io')
  if (io) {
    io.to(`event:${id}`).emit('event_deleted', { eventId: id })
  }

  res.json({ message: 'Event deleted' })
}

export async function joinEvent(req, res) {
  const { id } = req.params

  const event = await Event.findById(id)
  if (!event) {
    return res.status(404).json({ error: 'Event not found' })
  }

  const alreadyJoined = event.attendees.some(a => String(a.user) === req.userId)
  if (alreadyJoined) {
    return res.status(409).json({ error: 'Already joined', roomId: `event:${id}` })
  }

  event.attendees.push({ user: req.userId })
  await event.save()

  const populated = await Event.findById(event._id)
    .populate('creator', 'username avatarCategory')
    .populate('attendees.user', 'username avatarCategory')

  res.json({ event: toClient(populated), roomId: `event:${id}` })
}

export async function leaveEvent(req, res) {
  const { id } = req.params

  const event = await Event.findById(id)
  if (!event) {
    return res.status(404).json({ error: 'Event not found' })
  }

  if (String(event.creator) === req.userId) {
    return res.status(403).json({ error: 'Host cannot leave. Delete the event instead.' })
  }

  const wasAttendee = event.attendees.some(a => String(a.user) === req.userId)
  if (!wasAttendee) {
    return res.status(400).json({ error: 'Not an attendee' })
  }

  event.attendees = event.attendees.filter(a => String(a.user) !== req.userId)
  await event.save()

  res.json({ message: 'Left the event' })
}

export async function removeMember(req, res) {
  const { id } = req.params
  const { userId: targetId } = req.body

  if (!targetId) {
    return res.status(400).json({ error: 'userId is required' })
  }

  const event = await Event.findById(id)
  if (!event) {
    return res.status(404).json({ error: 'Event not found' })
  }
  if (String(event.creator) !== req.userId) {
    return res.status(403).json({ error: 'Only the host can remove members' })
  }
  if (String(event.creator) === targetId) {
    return res.status(400).json({ error: 'Host cannot be removed' })
  }

  const wasAttendee = event.attendees.some(a => String(a.user) === targetId)
  if (!wasAttendee) {
    return res.status(400).json({ error: 'User is not an attendee' })
  }

  event.attendees = event.attendees.filter(a => String(a.user) !== targetId)
  await event.save()

  const populated = await Event.findById(event._id)
    .populate('creator', 'username avatarCategory hostedEventsCount')
    .populate('attendees.user', 'username avatarCategory')

  const io = req.app.get('io')
  if (io) {
    io.to(`user:${targetId}`).emit('event_member_removed', { eventId: id })
    io.to(`event:${id}`).emit('event_member_removed', { eventId: id, removedUserId: targetId })
  }

  res.json({ event: toClient(populated) })
}

function toClient(event) {
  return {
    _id: event._id,
    title: event.title,
    description: event.description,
    interest: event.interest,
    chatMode: event.chatMode || 'open',
    startTime: event.startTime,
    endTime: event.endTime,
    creator: event.creator,
    attendees: event.attendees,
    attendeeCount: event.attendees?.length || 0,
    lat: event.location?.coordinates?.[1],
    lng: event.location?.coordinates?.[0],
    createdAt: event.createdAt,
  }
}
