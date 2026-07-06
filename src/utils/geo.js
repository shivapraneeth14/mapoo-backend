function hashCode(str) {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash |= 0
  }
  return Math.abs(hash)
}

export function fuzzCoordinates(lat, lng, userId, precision) {
  const seed = hashCode(String(userId))
  const latOffset = ((seed % 1000) / 1000 - 0.5) * precision
  const lngOffset = (((seed * 31) % 1000) / 1000 - 0.5) * precision
  return {
    lat: lat + latOffset,
    lng: lng + lngOffset,
  }
}

export function applyPrivacyFuzz(user, viewerId) {
  const isSelf = String(user._id) === String(viewerId)

  if (isSelf && user.locationPrivacy === 'visible') {
    return { lat: user.location.coordinates[1], lng: user.location.coordinates[0] }
  }

  const precision = user.locationPrivacy === 'fuzzed' ? 0.003 : 0.001
  return fuzzCoordinates(
    user.location.coordinates[1],
    user.location.coordinates[0],
    user._id,
    precision
  )
}

export function sanitizeUserForClient(user, viewerId) {
  const fuzzed = applyPrivacyFuzz(user, viewerId)
  return {
    id: user._id,
    username: user.username,
    bio: user.bio,
    interests: user.interests,
    avatarCategory: user.avatarCategory,
    lat: fuzzed.lat,
    lng: fuzzed.lng,
    locationPrivacy: user.locationPrivacy,
  }
}
