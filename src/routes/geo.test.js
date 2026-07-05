import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'

process.env.JWT_SECRET = 'test-geo-secret'
process.env.NODE_ENV = 'test'

let app
let tokenA

beforeAll(async () => {
  const mod = await import('../app.js')
  app = mod.default

  const { default: User } = await import('../models/User.js')
  await User.create([
    { email: 'visible@test.com', username: 'visibleuser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] }, locationPrivacy: 'visible' },
    { email: 'fuzzed@test.com', username: 'fuzzeduser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] }, locationPrivacy: 'fuzzed' },
    { email: 'hidden@test.com', username: 'hiddenuser', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] }, locationPrivacy: 'hidden' },
    { email: 'searcher@test.com', username: 'searcher', password: 'Pass1234!', location: { type: 'Point', coordinates: [-74.006, 40.7128] }, locationPrivacy: 'visible' },
  ])

  const loginRes = await request(app).post('/api/auth/login').send({
    email: 'searcher@test.com', password: 'Pass1234!',
  })
  tokenA = loginRes.body.token
})

describe('GET /api/geo/nearby respects location privacy', () => {
  function authed(query) {
    return request(app).get('/api/geo/nearby')
      .query(query)
      .set('Authorization', `Bearer ${tokenA}`)
  }

  it('returns visible users with minimal offset', async () => {
    const res = await authed({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
    expect(res.status).toBe(200)
    const visible = res.body.users.find(u => u.username === 'visibleuser')
    expect(visible).toBeDefined()
    const latDiff = Math.abs(visible.lat - 40.7128)
    expect(latDiff).toBeGreaterThan(0)
    expect(latDiff).toBeLessThanOrEqual(0.001 / 2)
  })

  it('fuzzes fuzzed users for other viewers', async () => {
    const res = await authed({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
    const fuzzed = res.body.users.find(u => u.username === 'fuzzeduser')
    expect(fuzzed).toBeDefined()
    const latDiff = Math.abs(fuzzed.lat - 40.7128)
    expect(latDiff).toBeGreaterThan(0)
    expect(latDiff).toBeLessThanOrEqual(0.005 / 2)
  })

  it('excludes hidden users from results', async () => {
    const res = await authed({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
    const hidden = res.body.users.find(u => u.username === 'hiddenuser')
    expect(hidden).toBeUndefined()
  })

  it('excludes the requesting user from results', async () => {
    const res = await authed({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
    const me = res.body.users.find(u => u.username === 'searcher')
    expect(me).toBeUndefined()
  })

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/geo/nearby')
      .query({ lat: 40.7128, lng: -74.006, maxDist: 50000 })
    expect(res.status).toBe(401)
  })
})
