import { describe, it, expect, beforeAll } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'

process.env.JWT_SECRET = 'test-secret'
process.env.JWT_EXPIRY = '1h'
process.env.NODE_ENV = 'test'

let app

beforeAll(async () => {
  const mod = await import('../app.js')
  app = mod.default
})

describe('POST /api/auth/signup', () => {
  const valid = { email: 'test@example.com', username: 'testuser', password: 'StrongPass1!' }

  it('creates a user and returns token + user', async () => {
    const res = await request(app).post('/api/auth/signup').send(valid)
    expect(res.status).toBe(201)
    expect(res.body.token).toBeDefined()
    expect(res.body.user.username).toBe('testuser')
    expect(res.body.user.id).toBeDefined()
  })

  it('rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/signup').send(valid)
    expect(res.status).toBe(409)
    expect(res.body.error).toMatch(/email/i)
    expect(res.body.field).toBe('email')
  })

  it('rejects duplicate username', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'other@example.com',
      username: 'testuser',
      password: 'StrongPass1!',
    })
    expect(res.status).toBe(409)
    expect(res.body.error).toMatch(/username/i)
    expect(res.body.field).toBe('username')
  })

  it('rejects weak password (no uppercase)', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'weak@example.com', username: 'weakuser', password: 'weakpass1!',
    })
    expect(res.status).toBe(400)
  })

  it('rejects weak password (no number)', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'weak2@example.com', username: 'weakuser2', password: 'WeakPass!',
    })
    expect(res.status).toBe(400)
  })

  it('rejects weak password (no symbol)', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'weak3@example.com', username: 'weakuser3', password: 'WeakPass1',
    })
    expect(res.status).toBe(400)
  })

  it('rejects too-short password', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'weak4@example.com', username: 'weakuser4', password: 'Sh0rt!',
    })
    expect(res.status).toBe(400)
  })

  it('rejects invalid email', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      email: 'notanemail', username: 'validuser', password: 'StrongPass1!',
    })
    expect(res.status).toBe(400)
  })
})

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com', password: 'StrongPass1!',
    })
    expect(res.status).toBe(200)
    expect(res.body.token).toBeDefined()
    expect(res.body.user.username).toBe('testuser')
  })

  it('rejects wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com', password: 'WrongPass1!',
    })
    expect(res.status).toBe(401)
    expect(res.body.error).toBeDefined()
  })

  it('rejects non-existent email', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com', password: 'StrongPass1!',
    })
    expect(res.status).toBe(401)
    expect(res.body.error).toBeDefined()
  })
})

describe('GET /api/auth/check-username/:username', () => {
  it('returns false for taken username', async () => {
    const res = await request(app).get('/api/auth/check-username/testuser')
    expect(res.status).toBe(200)
    expect(res.body.available).toBe(false)
  })

  it('returns true for free username', async () => {
    const res = await request(app).get('/api/auth/check-username/freeuser999')
    expect(res.status).toBe(200)
    expect(res.body.available).toBe(true)
  })
})

describe('POST /api/auth/forgot-password', () => {
  it('returns success message (always, even if email not found)', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({
      email: 'nonexistent@example.com',
    })
    expect(res.status).toBe(200)
    expect(res.body.message).toMatch(/reset/i)
  })

  it('sets reset token on existing user', async () => {
    const userBefore = await User.findOne({ email: 'test@example.com' })
    const crypto = await import('crypto')
    const rawToken = crypto.randomBytes(32).toString('hex')
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex')
    userBefore.resetToken = hashed
    userBefore.resetTokenExpiry = new Date(Date.now() + 30 * 60 * 1000)
    await userBefore.save()

    const res = await request(app).post('/api/auth/forgot-password').send({
      email: 'test@example.com',
    })
    expect(res.status).toBe(200)
    const user = await User.findOne({ email: 'test@example.com' })
    expect(user.resetToken).toBeDefined()
    expect(user.resetTokenExpiry).toBeDefined()
    expect(user.resetTokenExpiry.getTime()).toBeGreaterThan(Date.now())
    expect(user.resetToken).not.toBe(hashed)
  })
})

describe('POST /api/auth/reset-password/:token', () => {
  it('resets password with valid token', async () => {
    const user = await User.findOne({ email: 'test@example.com' })
    const rawToken = 'valid-reset-token-12345'
    const crypto = await import('crypto')
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex')
    user.resetToken = hashed
    user.resetTokenExpiry = new Date(Date.now() + 30 * 60 * 1000)
    await user.save()

    const res = await request(app).post(`/api/auth/reset-password/${rawToken}`).send({
      password: 'NewStrongPass1!',
    })
    expect(res.status).toBe(200)
    expect(res.body.message).toMatch(/reset/i)

    const updated = await User.findOne({ email: 'test@example.com' })
    expect(updated.resetToken).toBeUndefined()
    expect(updated.resetTokenExpiry).toBeUndefined()
  })

  it('rejects expired token', async () => {
    const rawToken = 'expired-token-test'
    const crypto = await import('crypto')
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex')
    const user = await User.findOne({ email: 'test@example.com' })
    user.resetToken = hashed
    user.resetTokenExpiry = new Date(Date.now() - 1000)
    await user.save()

    const res = await request(app).post(`/api/auth/reset-password/${rawToken}`).send({
      password: 'NewStrongPass1!',
    })
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/invalid|expired/i)
  })

  it('rejects invalid token', async () => {
    const res = await request(app).post('/api/auth/reset-password/invalid-token').send({
      password: 'NewStrongPass1!',
    })
    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/invalid|expired/i)
  })
})

describe('POST /api/auth/logout', () => {
  it('clears cookie on logout', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'test@example.com', password: 'NewStrongPass1!',
    })
    const token = loginRes.body.token

    const res = await request(app).post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.message).toMatch(/logged out/i)
  })

  it('rejects unauthenticated logout', async () => {
    const res = await request(app).post('/api/auth/logout')
    expect(res.status).toBe(401)
  })
})

describe('GET /api/users/me returns token', () => {
  it('returns token for socket auth', async () => {
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'test@example.com', password: 'NewStrongPass1!',
    })
    const token = loginRes.body.token

    const res = await request(app).get('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.user).toBeDefined()
    expect(res.body.token).toBeDefined()
  })
})
