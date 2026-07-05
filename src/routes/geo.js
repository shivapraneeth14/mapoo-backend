import { Router } from 'express'
import { query } from 'express-validator'
import { handleValidation } from '../middleware/validate.js'
import { authenticate } from '../middleware/auth.js'
import { nearby, search, searchInterests } from '../controllers/geoController.js'

const router = Router()

router.get('/nearby', authenticate, [
  query('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
], handleValidation, nearby)

router.get('/search', authenticate, [
  query('q').trim().isLength({ min: 1 }).withMessage('Search query is required'),
  query('lat').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('lng').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
], handleValidation, search)

router.get('/interests', authenticate, [
  query('q').trim().isLength({ min: 1 }).withMessage('Query is required'),
], handleValidation, searchInterests)

export default router
