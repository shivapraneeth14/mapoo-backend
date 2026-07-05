import { Router } from 'express'
import { body } from 'express-validator'
import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import {
  blockUser,
  unblockUser,
  reportUser,
  getBlockedUsers,
} from '../controllers/adminController.js'

const router = Router()

router.post('/block',
  authenticate,
  [body('userId').isMongoId().withMessage('Invalid user ID')],
  handleValidation,
  blockUser,
)

router.post('/unblock',
  authenticate,
  [body('userId').isMongoId().withMessage('Invalid user ID')],
  handleValidation,
  unblockUser,
)

router.post('/report',
  authenticate,
  [
    body('userId').isMongoId().withMessage('Invalid user ID'),
    body('reason').trim().isLength({ min: 1, max: 500 }).withMessage('Reason is required (max 500 chars)'),
  ],
  handleValidation,
  reportUser,
)

router.get('/blocked',
  authenticate,
  getBlockedUsers,
)

export default router
