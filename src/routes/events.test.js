import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'

process.env.JWT_SECRET = 'test-events-secret'
process.env.NODE_ENV = 'test'

let app
let tokenA, tokenB, tokenC
let userA, userB, userC
let eventId

beforeAll(async () => {
  const mod = await import('../app.js')
  app = mod.default
  const { default: User } = await import('../models/User.js')

  await User.create([
    { email: 'host@test.com', username: 'hostuser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
    { email: 'joiner@test.com', username: 'joiner', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
    { email: 'other@test.com', username: 'otheruser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
  ])

  const loginA = await request(app).post('/api/auth/login').send({ email: 'host@test.com', password: 'Pass1234!' })
  tokenA = loginA.body.token
  userA = loginA.body.user

  const loginB = await request(app).post('/api/auth/login').send({ email: 'joiner@test.com', password: 'Pass1234!' })
  tokenB = loginB.body.token
  userB = loginB.body.user

  const loginC = await request(app).post('/api/auth/login').send({ email: 'other@test.com', password: 'Pass1234!' })
  tokenC = loginC.body.token
  userC = loginC.body.user
})

describe('POST /api/events — create event', () => {
  it('creates an event with valid data', async () => {
    const res = await request(app).post('/api/events')
      .send({
        title: 'Coffee meetup',
        description: 'Let us grab coffee',
        interest: 'coffee',
        lat: 40.7128,
        lng: -74.006,
        startTime: new Date(Date.now() + 86400000).toISOString(),
        endTime: new Date(Date.now() + 172800000).toISOString(),
        chatMode: 'admin_only',
      })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(201)
    expect(res.body.event).toBeDefined()
    expect(res.body.event.title).toBe('Coffee meetup')
    expect(res.body.event.creator._id).toBe(userA.id)
    expect(res.body.event.attendees).toHaveLength(1)
    expect(res.body.event.chatMode).toBe('admin_only')
    eventId = res.body.event._id
  })

  it('rejects event without title', async () => {
    const res = await request(app).post('/api/events')
      .send({ lat: 40.7128, lng: -74.006, startTime: new Date().toISOString() })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(400)
  })

  it('rejects event without lat/lng', async () => {
    const res = await request(app).post('/api/events')
      .send({ title: 'Test', startTime: new Date().toISOString() })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(400)
  })
})

describe('GET /api/events — list events', () => {
  it('returns events near coordinates', async () => {
    const res = await request(app).get('/api/events')
      .query({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
    expect(res.body.events.length).toBeGreaterThanOrEqual(1)
  })

  it('returns events attended by user', async () => {
    const res = await request(app).get('/api/events')
      .query({ attendedBy: userA.id })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
    expect(res.body.events.length).toBeGreaterThanOrEqual(1)
  })
})

describe('POST /api/events/:id/join — join event', () => {
  it('allows a user to join', async () => {
    const res = await request(app).post(`/api/events/${eventId}/join`)
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(200)
    expect(res.body.event.attendees).toHaveLength(2)
  })

  it('prevents duplicate join', async () => {
    const res = await request(app).post(`/api/events/${eventId}/join`)
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(409)
  })

  it('prevents non-logged-in user from joining', async () => {
    const res = await request(app).post(`/api/events/${eventId}/join`)
    expect(res.status).toBe(401)
  })
})

describe('PATCH /api/events/:id — update event', () => {
  it('allows host to update', async () => {
    const res = await request(app).patch(`/api/events/${eventId}`)
      .send({ title: 'Updated coffee meetup', chatMode: 'open' })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
    expect(res.body.event.title).toBe('Updated coffee meetup')
    expect(res.body.event.chatMode).toBe('open')
  })

  it('rejects update from non-host', async () => {
    const res = await request(app).patch(`/api/events/${eventId}`)
      .send({ title: 'Hacked title' })
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(403)
  })
})

describe('POST /api/events/:id/leave — leave event', () => {
  it('allows attendee to leave', async () => {
    const res = await request(app).post(`/api/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(200)
    expect(res.body.message).toBeDefined()
  })

  it('prevents host from leaving', async () => {
    const res = await request(app).post(`/api/events/${eventId}/leave`)
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(403)
  })
})

describe('POST /api/events/:id/removeMember — remove member', () => {
  let tempToken

  beforeAll(async () => {
    await request(app).post(`/api/events/${eventId}/join`)
      .set('Authorization', `Bearer ${tokenB}`)
    const loginC = await request(app).post('/api/auth/login').send({ email: 'other@test.com', password: 'Pass1234!' })
    tempToken = loginC.body.token
  })

  it('allows host to remove member', async () => {
    const res = await request(app).post(`/api/events/${eventId}/removeMember`)
      .send({ userId: userB.id })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
  })

  it('prevents non-host from removing member', async () => {
    const res = await request(app).post(`/api/events/${eventId}/removeMember`)
      .send({ userId: userC.id })
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(403)
  })

  it('prevents host from removing themselves', async () => {
    const res = await request(app).post(`/api/events/${eventId}/removeMember`)
      .send({ userId: userA.id })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(400)
  })
})

describe('DELETE /api/events/:id — delete event', () => {
  it('allows host to delete', async () => {
    const res = await request(app).delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
  })

  it('rejects delete from non-host', async () => {
    const res = await request(app).delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(404)
  })
})
