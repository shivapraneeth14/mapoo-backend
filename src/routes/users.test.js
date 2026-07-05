import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'

process.env.JWT_SECRET = 'test-users-secret'
process.env.NODE_ENV = 'test'

let app
let tokenA, tokenB, tokenOpen
let userA, userB, userOpen, userNobody

beforeAll(async () => {
  const mod = await import('../app.js')
  app = mod.default
  const { default: User } = await import('../models/User.js')

  await User.create([
    { email: 'blocker@test.com', username: 'blocker', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
    { email: 'target@test.com', username: 'target', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
    { email: 'open@test.com', username: 'openuser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] }, messagePermission: 'everyone' },
    { email: 'nobody@test.com', username: 'nobodyuser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-73.0, 41.0] }, messagePermission: 'nobody' },
    { email: 'other@test.com', username: 'otheruser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] } },
  ])

  const loginA = await request(app).post('/api/auth/login').send({ email: 'blocker@test.com', password: 'Pass1234!' })
  tokenA = loginA.body.token
  userA = loginA.body.user

  const loginB = await request(app).post('/api/auth/login').send({ email: 'target@test.com', password: 'Pass1234!' })
  tokenB = loginB.body.token
  userB = loginB.body.user

  const loginOpen = await request(app).post('/api/auth/login').send({ email: 'open@test.com', password: 'Pass1234!' })
  tokenOpen = loginOpen.body.token
  userOpen = loginOpen.body.user

  const loginNobody = await request(app).post('/api/auth/login').send({ email: 'nobody@test.com', password: 'Pass1234!' })
  userNobody = loginNobody.body.user
})

describe('POST /api/block blocks and hides user from geo', () => {
  it('blocks a user', async () => {
    const res = await request(app).post('/api/block')
      .send({ userId: userB.id })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(200)
    expect(res.body.message).toBeDefined()
  })

  it('blocked user does not appear in geo results', async () => {
    const res = await request(app).get('/api/geo/nearby')
      .query({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
      .set('Authorization', `Bearer ${tokenA}`)
    const blocked = res.body.users.find(u => u.id === userB.id)
    expect(blocked).toBeUndefined()
  })

  it('blocked user still visible to others', async () => {
    const res = await request(app).get('/api/geo/nearby')
      .query({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
      .set('Authorization', `Bearer ${tokenOpen}`)
    const visible = res.body.users.find(u => u.id === userB.id)
    expect(visible).toBeDefined()
  })
})

describe('messagePermission blocks chat requests', () => {
  it('blocks request when target has messagePermission=nobody', async () => {
    const res = await request(app).post('/api/chat/request')
      .send({ toUserId: userNobody?.id })
      .set('Authorization', `Bearer ${tokenOpen}`)
    expect(res.status).toBe(403)
    expect(res.body.error).toMatch(/not accepting/i)
  })

  it('allows request when target has messagePermission=everyone', async () => {
    const res = await request(app).post('/api/chat/request')
      .send({ toUserId: userOpen.id })
      .set('Authorization', `Bearer ${tokenA}`)
    expect(res.status).toBe(201)
  })

  it('blocked by target returns 403', async () => {
    const res = await request(app).post('/api/chat/request')
      .send({ toUserId: userA.id })
      .set('Authorization', `Bearer ${tokenB}`)
    expect(res.status).toBe(403)
    expect(res.body.error).toMatch(/cannot send request/i)
  })
})

describe('DELETE /api/users/me — account deletion', () => {
  let delToken

  beforeAll(async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'other@test.com', password: 'Pass1234!' })
    delToken = login.body.token
  })

  it('deletes own account', async () => {
    expect(delToken).toBeTruthy()
    const res = await request(app).delete('/api/users/me')
      .set('Authorization', `Bearer ${delToken}`)
    expect(res.status).toBe(200)
  })

  it('prevents accessing deleted user profile', async () => {
    const loginOther = await request(app).post('/api/auth/login').send({ email: 'other@test.com', password: 'Pass1234!' })
    expect(loginOther.status).toBe(401)
  })
})
