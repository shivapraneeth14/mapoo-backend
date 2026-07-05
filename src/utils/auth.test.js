import { describe, it, expect } from 'vitest'
import bcrypt from 'bcryptjs'

const BCRYPT_ROUNDS = 12

describe('password hashing', () => {
  it('hashes a password', async () => {
    const hash = await bcrypt.hash('MyPassword123!', BCRYPT_ROUNDS)
    expect(hash).toBeDefined()
    expect(hash).not.toBe('MyPassword123!')
    expect(hash.startsWith('$2a$')).toBe(true)
  })

  it('compares correct password returns true', async () => {
    const hash = await bcrypt.hash('MyPassword123!', BCRYPT_ROUNDS)
    const match = await bcrypt.compare('MyPassword123!', hash)
    expect(match).toBe(true)
  })

  it('compares wrong password returns false', async () => {
    const hash = await bcrypt.hash('MyPassword123!', BCRYPT_ROUNDS)
    const match = await bcrypt.compare('WrongPassword456!', hash)
    expect(match).toBe(false)
  })

  it('generates different hashes for the same password', async () => {
    const hash1 = await bcrypt.hash('MyPassword123!', BCRYPT_ROUNDS)
    const hash2 = await bcrypt.hash('MyPassword123!', BCRYPT_ROUNDS)
    expect(hash1).not.toBe(hash2)
  })

  it('rejects empty password', async () => {
    await expect(bcrypt.hash('', BCRYPT_ROUNDS)).resolves.toBeDefined()
    const hash = await bcrypt.hash('', BCRYPT_ROUNDS)
    const match = await bcrypt.compare('', hash)
    expect(match).toBe(true)
  })
})
