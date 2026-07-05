import { Router } from 'express'
import { body, param } from 'express-validator'
import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import {
  getMe,
  updateMe,
  updateLocation,
  deleteMe,
  getPublicProfile,
} from '../controllers/userController.js'

const router = Router()

router.get('/me', authenticate, getMe)
router.patch('/me', authenticate, updateMe)
router.delete('/me', authenticate, deleteMe)
router.patch('/location', authenticate, [
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
], handleValidation, updateLocation)

router.get('/:id', authenticate, [
  param('id').isMongoId().withMessage('Invalid user ID'),
], handleValidation, getPublicProfile)

export default router
