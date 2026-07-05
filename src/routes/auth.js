import { Router } from 'express'
import { body, param } from 'express-validator'
import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import { loginLimiter, signupLimiter, forgotPasswordLimiter } from '../middleware/rateLimit.js'
import {
  signup,
  login,
  logout,
  checkUsername,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js'

const router = Router()

router.post('/signup',
  signupLimiter,
  [
    body('email')
      .isEmail().withMessage('Invalid email format')
      .normalizeEmail(),
    body('username')
      .trim()
      .isLength({ min: 3, max: 20 }).withMessage('Username must be 3-20 characters')
      .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores'),
    body('password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
      .matches(/[0-9]/).withMessage('Password must contain a number')
      .matches(/[^a-zA-Z0-9]/).withMessage('Password must contain a symbol'),
  ],
  handleValidation,
  signup,
)

router.post('/login',
  loginLimiter,
  [
    body('email').isEmail().withMessage('Invalid email format').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  handleValidation,
  login,
)

router.get('/check-username/:username',
  [
    param('username')
      .trim()
      .isLength({ min: 1 }).withMessage('Username is required'),
  ],
  handleValidation,
  checkUsername,
)

router.post('/logout', authenticate, logout)

router.post('/forgot-password',
  forgotPasswordLimiter,
  [
    body('email').isEmail().withMessage('Invalid email format').normalizeEmail(),
  ],
  handleValidation,
  forgotPassword,
)

router.post('/reset-password/:token',
  [
    param('token').notEmpty().withMessage('Reset token is required'),
    body('password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
      .matches(/[0-9]/).withMessage('Password must contain a number')
      .matches(/[^a-zA-Z0-9]/).withMessage('Password must contain a symbol'),
  ],
  handleValidation,
  resetPassword,
)

export default router
