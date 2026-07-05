import mongoose from 'mongoose'
import User from '../models/User.js'
import { sanitizeUserForClient } from '../utils/geo.js'

export async function nearby(req, res) {
  let { lat, lng, maxDist, limit, offset } = req.query

  lat = parseFloat(lat)
  lng = parseFloat(lng)
  maxDist = parseInt(maxDist) || 50000
  limit = Math.min(parseInt(limit) || 20, 50)
  offset = parseInt(offset) || 0

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng are required' })
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates' })
  }

  const user = await User.findById(req.userId)
  const blockedIds = (user?.blockedUsers || []).filter(Boolean)
  const excludeIds = [user?._id].filter(Boolean)

  const matchFilter = { locationPrivacy: { $ne: 'hidden' } }
  if (excludeIds.length > 0 || blockedIds.length > 0) {
    matchFilter._id = { $nin: [...excludeIds, ...blockedIds] }
  }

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
    { $skip: offset },
    { $limit: limit + 1 },
    {
      $project: {
        password: 0,
        resetToken: 0,
        resetTokenExpiry: 0,
        email: 0,
        __v: 0,
        blockedUsers: 0,
        dist: 0,
      },
    },
  ]

  const results = await User.aggregate(pipeline)
  const hasMore = results.length > limit
  const users = results.slice(0, limit).map(u => sanitizeUserForClient(u, req.userId))

  res.json({ users, hasMore })
}

export async function search(req, res) {
  let { q, lat, lng, maxDist, limit, offset } = req.query

  if (!q || !q.trim()) {
    return res.status(400).json({ error: 'Search query is required' })
  }

  lat = parseFloat(lat)
  lng = parseFloat(lng)
  maxDist = parseInt(maxDist) || 50000
  limit = Math.min(parseInt(limit) || 20, 50)
  offset = parseInt(offset) || 0

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng are required' })
  }

  const user = await User.findById(req.userId)
  const blockedIds = (user?.blockedUsers || []).filter(Boolean)
  const excludeIds = [user?._id].filter(Boolean)

  const matchFilter = {
    locationPrivacy: { $ne: 'hidden' },
    interests: { $regex: new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
  }
  if (excludeIds.length > 0 || blockedIds.length > 0) {
    matchFilter._id = { $nin: [...excludeIds, ...blockedIds] }
  }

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
    { $skip: offset },
    { $limit: limit + 1 },
    {
      $project: {
        password: 0,
        resetToken: 0,
        resetTokenExpiry: 0,
        email: 0,
        __v: 0,
        blockedUsers: 0,
        dist: 0,
      },
    },
  ]

  const results = await User.aggregate(pipeline)
  const hasMore = results.length > limit
  const users = results.slice(0, limit).map(u => sanitizeUserForClient(u, req.userId))

  res.json({ users, hasMore })
}

export async function searchInterests(req, res) {
  const { q } = req.query
  if (!q || !q.trim()) return res.json({ interests: [] })

  const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const results = await User.aggregate([
    { $unwind: '$interests' },
    { $group: { _id: { $toLower: '$interests' }, original: { $first: '$interests' } } },
    { $match: { _id: { $regex: `^${escaped.toLowerCase()}` } } },
    { $limit: 10 },
    { $project: { _id: 0, interest: '$original' } },
  ])

  res.json({ interests: results.map(r => r.interest) })
}
