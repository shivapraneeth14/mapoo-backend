import { describe, it, expect, beforeAll } from 'vitest'
import jwt from 'jsonwebtoken'
import { generateToken, verifyToken } from './token.js'

process.env.JWT_SECRET = 'test-secret-key-for-unit-tests'
process.env.JWT_EXPIRY = '1h'

describe('generateToken', () => {
  it('returns a valid JWT string', () => {
    const token = generateToken('user123')
    expect(typeof token).toBe('string')
    expect(token.split('.')).toHaveLength(3)
  })

  it('contains the user ID in the payload', () => {
    const token = generateToken('user123')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    expect(decoded.id).toBe('user123')
  })

  it('has an expiry claim', () => {
    const token = generateToken('user123')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    expect(decoded.exp).toBeDefined()
    expect(decoded.iat).toBeDefined()
  })

  it('generates different tokens for different users', () => {
    const a = generateToken('user1')
    const b = generateToken('user2')
    expect(a).not.toBe(b)
  })
})

describe('verifyToken', () => {
  it('decodes a valid token', () => {
    const token = generateToken('user123')
    const decoded = verifyToken(token)
    expect(decoded.id).toBe('user123')
  })

  it('rejects an expired token', () => {
    const expired = jwt.sign({ id: 'user1' }, process.env.JWT_SECRET, { expiresIn: '0s' })
    expect(() => verifyToken(expired)).toThrow()
  })

  it('rejects a tampered token', () => {
    const token = generateToken('user123')
    const tampered = token.slice(0, -5) + 'AAAAA'
    expect(() => verifyToken(tampered)).toThrow()
  })

  it('rejects a token signed with a different secret', () => {
    const token = jwt.sign({ id: 'user1' }, 'wrong-secret')
    expect(() => verifyToken(token)).toThrow()
  })

  it('rejects garbage input', () => {
    expect(() => verifyToken('not-a-token')).toThrow()
    expect(() => verifyToken('')).toThrow()
  })
})

describe('token expiry respects JWT_EXPIRY env', () => {
  it('respects custom expiry', async () => {
    const oldExpiry = process.env.JWT_EXPIRY
    process.env.JWT_EXPIRY = '2s'
    const token = generateToken('user1')
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const ttl = decoded.exp - decoded.iat
    expect(ttl).toBe(2)
    process.env.JWT_EXPIRY = oldExpiry
  })
})
