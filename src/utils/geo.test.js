import { describe, it, expect } from 'vitest'
import { fuzzCoordinates, applyPrivacyFuzz } from './geo.js'

describe('fuzzCoordinates', () => {
  const lat = 40.7128
  const lng = -74.006
  const userId = 'abc123'
  const precision = 0.01

  it('returns different coordinates from input', () => {
    const result = fuzzCoordinates(lat, lng, userId, precision)
    expect(result.lat).not.toBe(lat)
    expect(result.lng).not.toBe(lng)
  })

  it('is deterministic for the same user', () => {
    const a = fuzzCoordinates(lat, lng, userId, precision)
    const b = fuzzCoordinates(lat, lng, userId, precision)
    expect(a).toEqual(b)
  })

  it('returns different offsets for different users', () => {
    const a = fuzzCoordinates(lat, lng, 'user1', precision)
    const b = fuzzCoordinates(lat, lng, 'user2', precision)
    expect(a).not.toEqual(b)
  })

  it('returns offsets within precision range', () => {
    const results = Array.from({ length: 100 }, (_, i) =>
      fuzzCoordinates(lat, lng, `user${i}`, precision)
    )
    for (const r of results) {
      expect(Math.abs(r.lat - lat)).toBeLessThanOrEqual(precision / 2)
      expect(Math.abs(r.lng - lng)).toBeLessThanOrEqual(precision / 2)
    }
  })

  it('handles zero precision by returning exact coordinates', () => {
    const result = fuzzCoordinates(lat, lng, userId, 0)
    expect(result.lat).toBe(lat)
    expect(result.lng).toBe(lng)
  })

  it('never returns the exact coordinates for non-zero precision', () => {
    for (let i = 0; i < 1000; i++) {
      const r = fuzzCoordinates(lat, lng, `user${i}`, 0.001)
      if (r.lat === lat && r.lng === lng) {
        throw new Error(`Exact match found for user${i}`)
      }
    }
  })
})

describe('applyPrivacyFuzz', () => {
  const viewerId = 'viewer1'
  const otherId = 'other1'

  function makeUser(id, privacy, coords) {
    return {
      _id: id,
      locationPrivacy: privacy,
      location: {
        coordinates: [coords.lng, coords.lat],
      },
    }
  }

  it('returns exact coordinates when viewing own profile with visible privacy', () => {
    const user = makeUser(viewerId, 'visible', { lat: 10, lng: 20 })
    const result = applyPrivacyFuzz(user, viewerId)
    expect(result.lat).toBe(10)
    expect(result.lng).toBe(20)
  })

  it('applies fuzzing when viewing own profile with fuzzed privacy', () => {
    const user = makeUser(viewerId, 'fuzzed', { lat: 10, lng: 20 })
    const result = applyPrivacyFuzz(user, viewerId)
    expect(result.lat).not.toBe(10)
    expect(result.lng).not.toBe(20)
  })

  it('applies fuzzing for other users with fuzzed privacy', () => {
    const user = makeUser(otherId, 'fuzzed', { lat: 10, lng: 20 })
    const result = applyPrivacyFuzz(user, viewerId)
    expect(result.lat).not.toBe(10)
    expect(result.lng).not.toBe(20)
  })

  it('applies fuzzing within precision range for fuzzed privacy', () => {
    const user = makeUser(otherId, 'fuzzed', { lat: 10, lng: 20 })
    const result = applyPrivacyFuzz(user, viewerId)
    expect(Math.abs(result.lat - 10)).toBeLessThanOrEqual(0.003 / 2)
    expect(Math.abs(result.lng - 20)).toBeLessThanOrEqual(0.003 / 2)
  })

  it('applies minimal fuzzing for visible privacy', () => {
    const user = makeUser(otherId, 'visible', { lat: 10, lng: 20 })
    const result = applyPrivacyFuzz(user, viewerId)
    expect(Math.abs(result.lat - 10)).toBeLessThanOrEqual(0.001 / 2)
    expect(Math.abs(result.lng - 20)).toBeLessThanOrEqual(0.001 / 2)
  })

  it('is deterministic for the same viewer and target', () => {
    const user = makeUser(otherId, 'fuzzed', { lat: 10, lng: 20 })
    const a = applyPrivacyFuzz(user, viewerId)
    const b = applyPrivacyFuzz(user, viewerId)
    expect(a).toEqual(b)
  })
})
