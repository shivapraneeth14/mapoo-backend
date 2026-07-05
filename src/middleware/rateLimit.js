import rateLimit from 'express-rate-limit'

const skip = () => process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skip,
  message: { error: 'Too many login attempts, try again in 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  skip,
  message: { error: 'Too many signup attempts, try again in 1 hour' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1,
  skip,
  message: { error: 'Please wait before requesting another reset email' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const chatRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  skip,
  message: { error: 'Too many chat requests sent, try again in 1 hour' },
  standardHeaders: true,
  legacyHeaders: false,
})

export const eventLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  skip,
  message: { error: 'Too many events created, try again in 1 hour' },
  standardHeaders: true,
  legacyHeaders: false,
})
